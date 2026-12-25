const fallbackCredentials = require('../fixtures/credentials.json');

/**
 * Run this spec once in headed mode (`npm run cy:auth`) so you can manually
 * complete any Discord CAPTCHA / 2FA per account. Once logged in, the session
 * (cookies + localStorage) is saved to Supabase (when configured) or
 * `cypress/.auth/<account>.json` and reused automatically by `discord-giveaway.cy.js`.
 */
describe('Discord One-Time Auth Bootstrap', () => {
  beforeEach(() => {
    cy.clearAllCookies();
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
  });

  const dbAccounts = Cypress.expose('DB_ACCOUNTS');
  const allAccounts = (Array.isArray(dbAccounts) ? dbAccounts : fallbackCredentials).filter(
    (acc) => acc.enabled !== false
  );

  allAccounts.forEach((account, index) => {
    const accountKey = account.username || `account-${index + 1}`;
    const accountLabel = account.label || accountKey;

    it(`authenticates ${accountLabel} (solve CAPTCHA manually if prompted) and saves session`, () => {
      expect(account.username, 'username must be provided').to.be.a('string').and.not.be.empty;
      expect(account.password, 'password must be provided').to.be.a('string').and.not.be.empty;

      cy.bootstrapDiscordAuth(accountKey, account.username, account.password);
    });
  });
});
