const fallbackCredentials = require('../fixtures/credentials.json');

describe('Discord Clash.GG Giveaway Reaction Suite', () => {
  const FIRST_CHANNEL_URL = '/channels/878524647237357589/1401674416340861029';
  const SECOND_CHANNEL_NAME = 'giveaways';
  const THIRD_CHANNEL_URL = '/channels/1150938715770851358/1272610282736324617';

  beforeEach(() => {
    // Ensure each account starts with a clean browser session before restoring its saved auth
    cy.clearAllCookies();
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
  });

  const dbAccounts = Cypress.expose('DB_ACCOUNTS');
  const allAccounts = (Array.isArray(dbAccounts) ? dbAccounts : fallbackCredentials).filter(
    (acc) => acc.enabled !== false
  );

  const accountFilter = (Cypress.expose('ACCOUNTS') || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const targetAccounts =
    accountFilter.length > 0
      ? allAccounts.filter((acc) =>
          accountFilter.includes(String(acc.username || '').toLowerCase())
        )
      : allAccounts;

  targetAccounts.forEach((account, index) => {
    const accountKey = account.username || `account-${index + 1}`;
    const accountLabel = account.label || accountKey;

    it(`restores session for ${accountLabel} and confirms giveaway entries in all target channels`, () => {
      expect(account.username, 'username must be provided').to.be.a('string').and.not.be.empty;
      expect(account.password, 'password must be provided').to.be.a('string').and.not.be.empty;

      // 1. Open #tag-giveaways directly, click latest Party Popper, assert confirmation
      cy.restoreOrLoginDiscord(accountKey, account.username, account.password, FIRST_CHANNEL_URL);
      cy.clickPartyPopperAndAssertConfirmed();

      // 2. Click # 🎉giveaways in the sidebar (no full reload), click latest Party Popper, assert confirmation
      cy.searchAndSelectChannel(SECOND_CHANNEL_NAME);
      cy.clickPartyPopperAndAssertConfirmed();

      // 3. Open the third channel (different server), click latest Party Popper, assert confirmation
      cy.visit(THIRD_CHANNEL_URL);
      cy.url({ timeout: 30000 }).should('include', THIRD_CHANNEL_URL);
      cy.clickPartyPopperAndAssertConfirmed();
    });
  });
});
