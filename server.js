const express = require('express');
const initSqlJs = require('sql.js');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} = require('@simplewebauthn/server');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

const DB_PATH = path.join(__dirname, 'auth.db');
let db = null;

// Temporary storage for challenges
const challenges = new Map();

// ========== Initialize SQLite ==========
async function initDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
    console.log('Loaded existing database from auth.db');
  } else {
    db = new SQL.Database();
    console.log('Created new database');
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      userId TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      passwordHash TEXT NOT NULL,
      totpEnabled INTEGER DEFAULT 0,
      totpSecret TEXT,
      passkeyEnabled INTEGER DEFAULT 0,
      passkeyId TEXT,
      passkeyPublicKey TEXT,
      passkeyCounter INTEGER DEFAULT 0
    )
  `);

  saveDatabase();
}

function saveDatabase() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function getUser(userId) {
  const result = db.exec('SELECT * FROM users WHERE userId = ?', [userId]);
  if (result.length === 0) return null;

  const row = result[0].values[0];
  const columns = result[0].columns;
  const user = {};
  columns.forEach((col, i) => (user[col] = row[i]));
  return user;
}

// ========== SIGN UP ==========
app.post('/api/signup', (req, res) => {
  const { userId, name, password } = req.body;

  if (!userId || !name || !password) {
    return res.status(400).json({ error: 'Please fill all fields' });
  }

  try {
    const check = db.exec('SELECT userId FROM users WHERE userId = ?', [userId]);
    if (check.length > 0) {
      return res.status(400).json({ error: 'UserID already taken' });
    }

    const passwordHash = hashPassword(password);
    db.run(
      'INSERT INTO users (userId, name, passwordHash) VALUES (?, ?, ?)',
      [userId, name, passwordHash]
    );
    saveDatabase();

    res.json({ success: true, message: 'Account created successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== LOGIN (Password) ==========
app.post('/api/login', (req, res) => {
  const { userId, password } = req.body;

  const user = getUser(userId);
  if (!user) {
    return res.status(401).json({ error: 'Invalid UserID or password' });
  }

  const passwordHash = hashPassword(password);
  if (passwordHash !== user.passwordHash) {
    return res.status(401).json({ error: 'Invalid UserID or password' });
  }

  if (user.totpEnabled === 1) {
    return res.json({
      success: true,
      requiresTotp: true,
      userId: user.userId,
      name: user.name,
      totpEnabled: true,
      passkeyEnabled: user.passkeyEnabled === 1
    });
  }

  res.json({
    success: true,
    requiresTotp: false,
    name: user.name,
    userId: user.userId,
    totpEnabled: false,
    passkeyEnabled: user.passkeyEnabled === 1
  });
});

// ========== LOGIN - Verify TOTP ==========
app.post('/api/login/totp', (req, res) => {
  const { userId, token } = req.body;

  const user = getUser(userId);
  if (!user || !user.totpSecret) {
    return res.status(401).json({ error: 'Invalid request' });
  }

  const verified = speakeasy.totp.verify({
    secret: user.totpSecret,
    encoding: 'base32',
    token: token,
    window: 1
  });

  if (!verified) {
    return res.status(401).json({ error: 'Invalid authenticator code' });
  }

  res.json({
    success: true,
    name: user.name,
    userId: user.userId,
    totpEnabled: true,
    passkeyEnabled: user.passkeyEnabled === 1
  });
});

// ========== TOTP SETUP ==========
app.post('/api/totp/setup', async (req, res) => {
  const { userId } = req.body;
  const user = getUser(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const secret = speakeasy.generateSecret({
    name: `Auth System (${userId})`,
    length: 20
  });

  const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);

  db.run('UPDATE users SET totpSecret = ? WHERE userId = ?', [secret.base32, userId]);
  saveDatabase();

  res.json({
    success: true,
    secret: secret.base32,
    qrCode: qrCodeDataUrl
  });
});

// ========== ENABLE TOTP ==========
app.post('/api/totp/enable', (req, res) => {
  const { userId, token } = req.body;
  const user = getUser(userId);

  if (!user || !user.totpSecret) {
    return res.status(400).json({ error: 'Setup not started' });
  }

  const verified = speakeasy.totp.verify({
    secret: user.totpSecret,
    encoding: 'base32',
    token: token,
    window: 1
  });

  if (!verified) {
    return res.status(400).json({ error: 'Invalid code. Please try again.' });
  }

  db.run('UPDATE users SET totpEnabled = 1 WHERE userId = ?', [userId]);
  saveDatabase();

  res.json({ success: true, message: 'Authenticator app enabled successfully!' });
});

// ========== DISABLE TOTP ==========
app.post('/api/totp/disable', (req, res) => {
  try {
    const { userId, token } = req.body;
    const user = getUser(userId);

    if (!user || !user.totpSecret) {
      return res.status(400).json({ error: 'Authenticator is not enabled' });
    }

    const verified = speakeasy.totp.verify({
      secret: user.totpSecret,
      encoding: 'base32',
      token: token.toString().trim(),
      window: 2
    });

    if (!verified) {
      return res.status(401).json({ error: 'Invalid authenticator code' });
    }

    db.run(
      'UPDATE users SET totpEnabled = 0, totpSecret = NULL WHERE userId = ?',
      [userId]
    );
    saveDatabase();

    res.json({ success: true, message: 'Authenticator app disabled' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ====================== PASSKEY ROUTES ======================

// Generate Registration Options
app.post('/api/passkey/register-options', async (req, res) => {
  try {
    const { userId } = req.body;
    const user = getUser(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const options = await generateRegistrationOptions({
      rpName: 'Auth System',
      rpID: 'localhost',
      userID: new TextEncoder().encode(userId),
      userName: userId,
      userDisplayName: user.name,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred'
      }
    });

    challenges.set(userId, options.challenge);
    res.json(options);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Verify Registration
app.post('/api/passkey/register-verify', async (req, res) => {
  try {
    const { userId, credential } = req.body;
    const user = getUser(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const expectedChallenge = challenges.get(userId);
    if (!expectedChallenge) {
      return res.status(400).json({ error: 'Challenge expired' });
    }

    const verification = await verifyRegistrationResponse({
      response: credential,
      expectedChallenge,
      expectedOrigin: 'http://localhost:3000',
      expectedRPID: 'localhost'
    });

    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ error: 'Registration failed' });
    }

    const { credential: cred } = verification.registrationInfo;

    db.run(
      `UPDATE users SET 
         passkeyEnabled = 1,
         passkeyId = ?,
         passkeyPublicKey = ?,
         passkeyCounter = ?
       WHERE userId = ?`,
      [
        cred.id,
        Buffer.from(cred.publicKey).toString('base64'),
        cred.counter || 0,
        userId
      ]
    );
    saveDatabase();
    challenges.delete(userId);

    res.json({ success: true, message: 'Passkey registered successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Generate Authentication Options
app.post('/api/passkey/login-options', async (req, res) => {
  try {
    const { userId } = req.body;
    const user = getUser(userId);

    if (!user || user.passkeyEnabled !== 1) {
      return res.status(400).json({ error: 'Passkey not enabled' });
    }

    const options = await generateAuthenticationOptions({
      rpID: 'localhost',
      allowCredentials: [{
        id: user.passkeyId,
        type: 'public-key'
      }],
      userVerification: 'preferred'
    });

    challenges.set(userId, options.challenge);
    res.json(options);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Verify Authentication
app.post('/api/passkey/login-verify', async (req, res) => {
  try {
    const { userId, credential } = req.body;
    const user = getUser(userId);

    if (!user || user.passkeyEnabled !== 1) {
      return res.status(400).json({ error: 'Passkey not enabled' });
    }

    const expectedChallenge = challenges.get(userId);
    if (!expectedChallenge) {
      return res.status(400).json({ error: 'Challenge expired' });
    }

    const verification = await verifyAuthenticationResponse({
      response: credential,
      expectedChallenge,
      expectedOrigin: 'http://localhost:3000',
      expectedRPID: 'localhost',
      credential: {
        id: user.passkeyId,
        publicKey: Buffer.from(user.passkeyPublicKey, 'base64'),
        counter: user.passkeyCounter || 0
      }
    });

    if (!verification.verified) {
      return res.status(401).json({ error: 'Passkey verification failed' });
    }

    // Update counter
    if (verification.authenticationInfo) {
      db.run(
        'UPDATE users SET passkeyCounter = ? WHERE userId = ?',
        [verification.authenticationInfo.newCounter, userId]
      );
      saveDatabase();
    }

    challenges.delete(userId);

    res.json({
      success: true,
      name: user.name,
      userId: user.userId,
      totpEnabled: user.totpEnabled === 1,
      passkeyEnabled: true
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Disable Passkey
app.post('/api/passkey/disable', (req, res) => {
  const { userId } = req.body;
  const user = getUser(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  db.run(
    `UPDATE users SET 
       passkeyEnabled = 0, 
       passkeyId = NULL, 
       passkeyPublicKey = NULL,
       passkeyCounter = 0
     WHERE userId = ?`,
    [userId]
  );
  saveDatabase();

  res.json({ success: true, message: 'Passkey disabled' });
});

// ========== START SERVER ==========
const PORT = 3000;

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`SQLite database file: ${DB_PATH}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
  });