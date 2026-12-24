const fs = require('fs');
const path = require('path');
const { defineConfig } = require('cypress');

const AUTH_DIR = path.join(__dirname, 'cypress', '.auth');

function getAuthFilePath(accountKey) {
  const safeKey = String(accountKey).replace(/[^a-zA-Z0-9._-]/g, '_');
  return path.join(AUTH_DIR, `${safeKey}.json`);
}

module.exports = defineConfig({
  e2e: {
    baseUrl: 'https://discord.com',
    expose: {
      ACCOUNTS: process.env.CYPRESS_ACCOUNTS || '',
    },
    viewportWidth: 1440,
    viewportHeight: 900,
    defaultCommandTimeout: 15000,
    pageLoadTimeout: 120000,
    chromeWebSecurity: false,
    video: true,
    screenshotOnRunFailure: true,
    setupNodeEvents(on, config) {
      on('after:run', (results) => {
        const reportsDir = path.join(__dirname, 'cypress', 'reports');
        if (!fs.existsSync(reportsDir)) {
          fs.mkdirSync(reportsDir, { recursive: true });
        }
        fs.writeFileSync(
          path.join(reportsDir, 'last-run.json'),
          JSON.stringify(results, null, 2),
          'utf8'
        );
      });
      on('task', {
        saveAuthState({ accountKey, cookies, localStorage }) {
          if (!fs.existsSync(AUTH_DIR)) {
            fs.mkdirSync(AUTH_DIR, { recursive: true });
          }
          const filePath = getAuthFilePath(accountKey);
          fs.writeFileSync(
            filePath,
            JSON.stringify({ savedAt: new Date().toISOString(), cookies, localStorage }, null, 2),
            'utf8'
          );
          return filePath;
        },

        loadAuthState(accountKey) {
          const filePath = getAuthFilePath(accountKey);
          if (!fs.existsSync(filePath)) {
            return null;
          }
          return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        },

        clearAuthState(accountKey) {
          const filePath = getAuthFilePath(accountKey);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
          return null;
        },
      });

      return config;
    },
  },
});
