# Discord Clash.GG Giveaway Cypress Suite

Automated Cypress test suite that logs into Discord for one or more accounts, searches for the `clashgg` server and `#tag-giveaways` channel, clicks the Party Popper (`🎉`) giveaway button/reaction, and asserts that its state changes.

## Setup

1. Install dependencies (ensure at least ~1.5 GB of free disk space for the Cypress binary cache):
   ```bash
   npm install --save-dev cypress
   ```

2. Add your Discord login details to `cypress/fixtures/credentials.json`. Multiple accounts are supported in the JSON array:
   ```json
   [
     {
       "label": "Account 1",
       "username": "user1@example.com",
       "password": "password1"
     },
     {
       "label": "Account 2",
       "username": "user2@example.com",
       "password": "password2"
     }
   ]
   ```

## One-Time Login & CAPTCHA Setup (Saved Session)

Run the bootstrap spec once in headed mode so you can solve any Discord CAPTCHA or 2FA manually:
```bash
npm run cy:auth
```
- It fills your email/password for each account and waits up to **3 minutes** for you to complete CAPTCHA/2FA in the browser.
- Once logged in, it saves each account's cookies and `localStorage` to `cypress/.auth/<account>.json` (gitignored).

## Smooth Regression Runs (No Login / No CAPTCHA)

Once `cypress/.auth/` has your saved sessions, run the giveaway suite anytime without re-logging in:
```bash
npm run cy:run
```
Or run it in headed/interactive mode:
```bash
npm run cy:run:headed
# or
npm run cy:open
```
If a saved session ever expires, the suite automatically clears it and falls back to logging in.
