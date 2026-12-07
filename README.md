# Comparing Password, Multi-Factor, and Passkey Authentication (CIS 4365)

A local web application built to compare three authentication approaches on the same user account:

1. **Single-Factor Password Authentication** — Passwords are hashed in the SQLite database using SHA-256.
2. **Multi-Factor Authentication** — Time-Based One-Time Passwords for authenticator apps.
3. **Passwordless Passkeys** — WebAuthn public-key cryptography.

- **Backend:** Node.js and Express
- **Database:** SQLite through `sql.js` and `auth.db`
- **TOTP MFA:** `speakeasy`, `qrcode`
- **Passkeys (WebAuthn):** `@simplewebauthn/server` and `@simplewebauthn/browser`

## Project Structure

- `server.js` — Backend server, SQLite initialization (`auth.db`), TOTP verification, and WebAuthn endpoints.
- `public/index.html` — Frontend UI for sign-up, login, TOTP setup/verification, and passkey registration/login.
- `package.json` — Project configuration and required npm dependencies.
- `Screenshots/` — Screenshots of the application interface and testing flows.

## How to Install & Run

### Prerequisites
- [Node.js](https://nodejs.org/) (includes `npm`)
- Git (optional if downloading the ZIP archive directly from GitHub)
- A WebAuthn-compatible browser (such as Google Chrome, Microsoft Edge, or Firefox) for passkey testing

### Step-by-Step Setup & Execution

1. **Clone the repository:**
   ```bash
   git clone https://github.com/kyle-andrade/Login-and-Authentication.git
   cd Login-and-Authentication
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   node server.js
   ```
   When started, the server automatically initializes `auth.db` and listens on port `3000`.

4. **Open the application:**
   Navigate to `http://localhost:3000` in your browser.

5. **Stop the server:**
   Press `Ctrl + C` in the terminal window running `node server.js`.

## Demo Walkthrough & Testing Notes

- **Database Setup:** Running `node server.js` automatically creates `auth.db` with a `users` table if it does not already exist.
- **1. Sign Up & Password Login:** Open the **Sign Up** tab, create a test account (`UserID`, full name, and password), and test logging in with valid and invalid passwords.
- **2. Enable & Test TOTP MFA:** Sign in, toggle **Authenticator App** on the dashboard, scan the QR code (or copy the manual Base32 secret) into an authenticator app, and submit the 6-digit code. Subsequent password logins will require the 6-digit authenticator code.
- **3. Register & Test a Passkey:** Sign in, toggle **Passkey** on the dashboard and complete your device biometric or PIN prompt. Log out, enter your `UserID` on the **Log In** tab, and click **Log In with Passkey**.

## Screenshots

### Sign-Up Screen
![Sign-Up Page](Screenshots/Signup_Page.png)

### Login Screen
![Login Page](Screenshots/Login_Page.png)

### Account Dashboard (MFA & Passkey Toggles)
![Dashboard](Screenshots/Dashboard.png)

### TOTP Authenticator QR Setup
![TOTP Setup](Screenshots/TOTP_Setup.png)

## Scope & Limitations

- Designed for local testing on `http://localhost:3000`.
- Uses unsalted SHA-256 for password hashing to demonstrate database hashing versus compromised-password risks.
- Stores active WebAuthn challenges in an in-memory `Map`, supports a single passkey per user record, and does not include backup recovery codes.
