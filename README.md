# Comparing Password, Multi-Factor, and Passkey Authentication (CIS 4365)

A local web application built to compare three authentication approaches on the same user account:
1. **Single-Factor Password Authentication** - Passwords are hashed in the SQLite database using SHA-256.
2. **Multi-Factor Authentication** - Time-Based One-Time Passwords for authenticator apps.
3. **Passwordless Passkeys** - WebAuthn public-key cryptography.

- **Backend:** Node.js and Express
- **Database:** SQLite through `sql.js` and `auth.db`
- **TOTP MFA:** `speakeasy`, `qrcode`
- **Passkeys (WebAuthn):** `@simplewebauthn/server` and `@simplewebauthn/browser`

## Project Structure
- `server.js` - Backend server, SQLite initialization (`auth.db`), TOTP verification, and WebAuthn endpoints.
- `public/index.html` - Frontend UI for sign-up, login, TOTP setup/verification, and passkey registration/login.
- `package.json` - Node.js project configuration and required npm dependencies.
- `screenshots/` - Screenshots of the application interface and testing flows.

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
