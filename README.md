# Comparing Password, Multi-Factor, and Passkey Authentication (CIS 4365)

A loocal web application buitl to compare three authentication approaches on the same user account:
1. **Single-Factor Password Authentication** - Passwords are hashed in the SQLite database using SHA-256
2. **Multi-Factor Authentication** Time-Based One-Time Passwords for authenticator apps.
3. **Passwordless Passkeys** WebAuthn public-key cryptography

- **Backend:** Node.js and Express
- **Database:** SQLite through sql.js and auth.db
- **TOTP MFA:** speakeasy, qrcode
- **Passkeys (WEbAutn):** @simplewebautn/server and @simplewebautn/browser

# Project Structure
- 'server.js' - Backend server, SQLite initialization ('auth.db'), TOTP verification, and WebAuthn endpoints.
- 'index.html' - Frontend UI for sign-up, login, TOTP setup/verification, and passkey registration/login.
- 'screenshots/' - Screenshots of the application interface and testing flows.
