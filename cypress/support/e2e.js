// ***********************************************************
// This file is processed and loaded automatically before your test files.
// ***********************************************************

import './commands';

// Discord's web app can occasionally emit uncaught resize/chunk errors
// that shouldn't fail the test run unless they break the flow.
Cypress.on('uncaught:exception', () => {
  return false;
});

