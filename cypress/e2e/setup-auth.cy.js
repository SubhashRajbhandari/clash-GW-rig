const credentials = require('../fixtures/credentials.json');

/**
 * Run this spec once in headed mode (`npm run cy:auth`) so you can manually
 * complete any Discord CAPTCHA / 2FA per account. Once logged in, the session
 * (cookies + localStorage) is saved to `cypress/.auth/<account>.json` and reused
 * automatically by `discord-giveaway.cy.js` for future regression runs.
 */
describe('Discord One-Time Auth Bootstrap', () => {
  beforeEach(() => {
    cy.clearAllCookies();
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
  });

  credentials.forEach((account, index) => {
    const accountKey = account.username || `account-${index + 1}`;
    const accountLabel = account.label || accountKey;

    it(`authenticates ${accountLabel} (solve CAPTCHA manually if prompted) and saves session`, () => {
      expect(account.username, 'username must be provided').to.be.a('string').and.not.be.empty;
      expect(account.password, 'password must be provided').to.be.a('string').and.not.be.empty;

      cy.bootstrapDiscordAuth(accountKey, account.username, account.password);
    });
  });
});

