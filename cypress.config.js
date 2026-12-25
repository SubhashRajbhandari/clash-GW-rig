const fs = require('fs');
const path = require('path');
const { defineConfig } = require('cypress');
const {
  getEnabledAccounts,
  loadAuthStateFromDb,
  saveAuthStateToDb,
  clearAuthStateInDb,
  slimAuthPayload,
} = require('./cypress/support/supabase');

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
      DB_ACCOUNTS: null,
    },
    viewportWidth: 1440,
    viewportHeight: 900,
    defaultCommandTimeout: 15000,
    pageLoadTimeout: 120000,
    chromeWebSecurity: false,
    video: true,
    screenshotOnRunFailure: true,
    async setupNodeEvents(on, config) {
      // Load enabled accounts from Supabase when SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY are set
      const dbAccounts = await getEnabledAccounts();
      if (dbAccounts !== null) {
        config.expose.DB_ACCOUNTS = dbAccounts;
      }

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
        async saveAuthState({ accountKey, cookies, localStorage }) {
          const dbResult = await saveAuthStateToDb(accountKey, { cookies, localStorage });
          if (dbResult !== undefined) {
            return dbResult;
          }

          if (!fs.existsSync(AUTH_DIR)) {
            fs.mkdirSync(AUTH_DIR, { recursive: true });
          }
          const filePath = getAuthFilePath(accountKey);
          const slim = slimAuthPayload(cookies, localStorage);
          fs.writeFileSync(
            filePath,
            JSON.stringify(
              { savedAt: new Date().toISOString(), cookies: slim.cookies, localStorage: slim.localStorage },
              null,
              2
            ),
            'utf8'
          );
          return filePath;
        },

        async loadAuthState(accountKey) {
          const dbResult = await loadAuthStateFromDb(accountKey);
          if (dbResult !== undefined) {
            return dbResult;
          }

          const filePath = getAuthFilePath(accountKey);
          if (!fs.existsSync(filePath)) {
            return null;
          }
          return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        },

        async clearAuthState(accountKey) {
          const dbResult = await clearAuthStateInDb(accountKey);
          if (dbResult !== undefined) {
            return dbResult;
          }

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
