/**
 * Custom Cypress commands for Discord login, persistent session bootstrap/restore,
 * server/channel search, and clicking + asserting the Party Popper (🎉) giveaway button/reaction.
 */

Cypress.Commands.add('captureAndSaveAuthState', (accountKey) => {
  cy.getAllCookies().then((cookies) => {
    cy.getAllLocalStorage().then((storageByOrigin) => {
      const localStorageData =
        storageByOrigin['https://discord.com'] ||
        Object.values(storageByOrigin)[0] ||
        {};

      cy.task('saveAuthState', {
        accountKey,
        cookies,
        localStorage: localStorageData,
      }).then((savedPath) => {
        cy.log(
          `Saved auth (${cookies.length} cookies, ${Object.keys(localStorageData).length} localStorage keys) -> ${savedPath}`
        );
      });
    });
  });
});

Cypress.Commands.add('dismissPopups', (times = 5, intervalMs = 1000) => {
  for (let i = 0; i < times; i += 1) {
    cy.get('body').type('{esc}', { force: true });
    cy.wait(intervalMs);
  }
});

const clickContinueInBrowserIfPrompted = () => {
  cy.get('body').then(($body) => {
    const $continueBtn = $body
      .find('button, a, [role="button"]')
      .filter((_, el) => /continue in browser/i.test(el.innerText || ''));
    if ($continueBtn.length > 0) {
      cy.wrap($continueBtn.first()).click({ force: true });
    }
  });
};

const waitForDiscordOutcome = () => {
  // Retry until Discord either loads the app, shows "Continue in Browser", or redirects to /login
  cy.get('body', { timeout: 60000 }).should(($body) => {
    const onLogin =
      window.location.pathname.includes('/login') ||
      $body.find('input[name="email"]').length > 0;
    const hasGuilds = $body.find('[data-list-id="guildsnav"]').length > 0;
    const hasAppPrompt = /continue in browser/i.test($body.text() || '');
    expect(
      onLogin || hasGuilds || hasAppPrompt,
      'Discord app, Continue in Browser prompt, or /login redirect'
    ).to.be.true;
  });
};

const waitForDiscordAppReady = () => {
  waitForDiscordOutcome();
  clickContinueInBrowserIfPrompted();
  cy.get('[data-list-id="guildsnav"]', { timeout: 60000 }).should('be.visible');
};

Cypress.Commands.add('loginToDiscord', (username, password, waitTimeout = 180000) => {
  cy.visit('/login');

  cy.get('input[name="email"]', { timeout: 20000 })
    .should('be.visible')
    .clear()
    .type(username, { log: false });

  cy.get('input[name="password"]')
    .should('be.visible')
    .clear()
    .type(password, { log: false });

  cy.get('button[type="submit"]').click();

  // Wait for navigation to /app or /channels (extended timeout when user is solving CAPTCHA/2FA manually)
  cy.url({ timeout: waitTimeout }).should('match', /\/channels|\/app/);
  waitForDiscordAppReady();
  cy.dismissPopups(5, 1000);
});

Cypress.Commands.add('bootstrapDiscordAuth', (accountKey, username, password) => {
  // Give the user up to 3 minutes to complete any CAPTCHA or 2FA in headed mode
  cy.loginToDiscord(username, password, 180000);
  cy.captureAndSaveAuthState(accountKey);
});

const ensureTargetChannel = (targetPath) => {
  if (!targetPath || targetPath === '/channels/@me') {
    return;
  }
  cy.url().then((url) => {
    if (!url.includes(targetPath)) {
      cy.visit(targetPath);
    }
  });
  cy.url({ timeout: 30000 }).should('include', targetPath);
};

const loginSaveAndNavigate = (accountKey, username, password, targetPath) => {
  cy.loginToDiscord(username, password);
  cy.captureAndSaveAuthState(accountKey);
  if (targetPath && targetPath !== '/channels/@me') {
    cy.visit(targetPath);
    waitForDiscordAppReady();
    ensureTargetChannel(targetPath);
  }
};

Cypress.Commands.add(
  'restoreOrLoginDiscord',
  (accountKey, username, password, targetPath = '/channels/@me') => {
    cy.task('loadAuthState', accountKey).then((authState) => {
      const hasSavedSession =
        authState &&
        ((authState.cookies || []).length > 0 ||
          Object.keys(authState.localStorage || {}).length > 0);

      if (!hasSavedSession) {
        cy.log(`No saved cookies/session for "${accountKey}". Redirecting to login...`);
        loginSaveAndNavigate(accountKey, username, password, targetPath);
        return;
      }

      // Restore saved discord.com cookies before visiting Discord
      (authState.cookies || [])
        .filter((cookie) => (cookie.domain || '').includes('discord.com'))
        .forEach((cookie) => {
          cy.setCookie(cookie.name, cookie.value, {
            domain: cookie.domain,
            path: cookie.path || '/',
            secure: Boolean(cookie.secure),
            httpOnly: Boolean(cookie.httpOnly),
            sameSite: cookie.sameSite || undefined,
          });
        });

      // Inject essential auth localStorage keys on https://discord.com and go straight to targetPath
      const authKeys = ['token', 'tokens', 'user_id_cache'];
      cy.visit(targetPath, {
        onBeforeLoad(win) {
          const storage = authState.localStorage || {};
          const keysToInject = authKeys.filter((k) => storage[k] !== undefined);
          const finalKeys = keysToInject.length > 0 ? keysToInject : Object.keys(storage);
          finalKeys.forEach((key) => {
            win.localStorage.setItem(key, storage[key]);
          });
        },
      });

      // Wait for Discord to either boot, show "Continue in Browser", or redirect to /login
      waitForDiscordOutcome();
      clickContinueInBrowserIfPrompted();
      waitForDiscordOutcome();

      cy.url().then((currentUrl) => {
        if (currentUrl.includes('/login')) {
          cy.log(`Saved session expired for "${accountKey}". Redirecting to login...`);
          cy.task('clearAuthState', accountKey);
          loginSaveAndNavigate(accountKey, username, password, targetPath);
        } else {
          cy.get('[data-list-id="guildsnav"]', { timeout: 60000 }).should('be.visible');
          cy.dismissPopups(5, 1000);
          ensureTargetChannel(targetPath);
        }
      });
    });
  }
);

const normalizeName = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

Cypress.Commands.add('searchAndSelectServer', (serverName) => {
  const target = normalizeName(serverName);

  // Match the server treeitem in the guilds sidebar by its visually-hidden label text
  // (e.g. "1,110 mentions, Clash.GG, Voice call active")
  cy.get('[data-list-id="guildsnav"] [role="treeitem"][data-list-item-id^="guildsnav___"]', {
    timeout: 20000,
  })
    .filter((_, el) => normalizeName(el.textContent).includes(target))
    .first()
    .scrollIntoView()
    .click({ force: true });

  // Wait for the server's channel sidebar to render
  cy.get('li[data-dnd-name]', { timeout: 20000 }).should('have.length.greaterThan', 0);
});

Cypress.Commands.add('searchAndSelectChannel', (channelName) => {
  const target = channelName.toLowerCase();

  // Match channel <li> that actually contains an <a> link (skips category headers like "GIVEAWAYS"),
  // stripping leading emoji/symbols so "🎉giveaways" matches "giveaways" without matching "tag-giveaways"
  cy.get('li[data-dnd-name]:has(a)', { timeout: 20000 })
    .filter((_, el) => {
      const raw = el.getAttribute('data-dnd-name') || '';
      const cleaned = raw.replace(/^[^a-z0-9]+/i, '').trim().toLowerCase();
      return cleaned === target;
    })
    .first()
    .scrollIntoView()
    .find('a')
    .first()
    .click({ force: true });

  // Confirm we landed in the target channel
  cy.get('h1, [class*="titleWrapper"]', { timeout: 15000 })
    .invoke('text')
    .should('match', new RegExp(channelName, 'i'));
});

Cypress.Commands.add('clickPartyPopperAndAssertConfirmed', () => {
  // Wait for the chat message list and ensure we are scrolled to the latest (bottom) messages
  cy.get('[data-list-id="chat-messages"]', { timeout: 25000 }).should('be.visible');

  // If Discord shows a "Jump To Present" bar (e.g. unread/scrolled-up state), click it
  cy.get('body').then(($body) => {
    const $jumpBtn = $body
      .find('[class*="jumpToPresentBar"] button, button')
      .filter((_, el) => /jump to present/i.test(el.innerText || ''));
    if ($jumpBtn.length > 0) {
      cy.wrap($jumpBtn.first()).click({ force: true });
    }
  });

  // Scroll the message list's scrollable container to the bottom so virtualized latest messages mount
  cy.get('[data-list-id="chat-messages"]')
    .parent()
    .scrollTo('bottom', { ensureScrollable: false });
  cy.wait(1000);

  // Selector matches both Discord Button components (e.g. 🎉 173) and standard emoji reactions
  const partyPopperSelector = [
    'button:has(img[alt="🎉"])',
    'button:has(img[src*="1f389"])',
    '[class*="reaction"]:has(img[alt="🎉"])',
    '[class*="reaction"]:has(img[src*="1f389"])',
    '[role="button"][aria-label*="🎉"]',
    '[role="button"][aria-label*="tada"]',
  ].join(', ');

  // Find the latest giveaway Party Popper button/reaction in the channel and click it once
  cy.get(partyPopperSelector, { timeout: 25000 })
    .last()
    .scrollIntoView()
    .should('be.visible')
    .click();

  // Assert the bot's confirmation or already-entered message appears
  cy.contains(/Entry Confirmed!|You've already entered this giveaway!/, { timeout: 20000 }).should(
    'be.visible'
  );
});
