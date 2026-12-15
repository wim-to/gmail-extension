const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, fakeChrome } = require('./helpers');

// content.js with a stand-in page: only the address and the title matter here.
function page({ hash = '', pathname = '/mail/u/0/', title = 'Inbox - me@example.com - Gmail' } = {}) {
  const document = { title, addEventListener: () => {}, querySelector: () => null };
  const location = { hash, pathname };
  return load(['content.js'], { chrome: fakeChrome(), document, location, navigator: {}, Element: class {} });
}

const token = (hash) => page({ hash }).evaluate('getTokenFromUrl()');

test('an open thread gives a link that does not depend on the folder', () => {
  assert.equal(token('#inbox/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd'), 'all/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd');
  assert.equal(token('#label/Customers/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd'), 'all/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd');
  assert.equal(token('#search/invoice/18c2a5f0b1d2e3f4'), 'all/18c2a5f0b1d2e3f4');
  assert.equal(token('#inbox/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd?compose=new'), 'all/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd');
});

test('a folder, a label, a search or a settings page is not a thread', () => {
  for (const hash of ['', '#inbox', '#inbox/p2', '#label/Customers-Belgium', '#label/QuarterlyReportsFromTheFinanceTeam',
    '#search/quarterly-report-2026', '#search/QuarterlyReportsFromTheFinanceTeam', '#settings/general', '#settings/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd']) {
    assert.equal(token(hash), null, hash);
  }
});

test('reads the signed-in address from the end of the title', () => {
  assert.equal(page().evaluate('getAccountEmail()'), 'me@example.com');
  assert.equal(
    page({ title: 'Re: mail from - other@sender.com - today - me@example.com - Gmail' }).evaluate('getAccountEmail()'),
    'me@example.com'
  );
  assert.equal(page({ title: 'Gmail' }).evaluate('getAccountEmail()'), null);
});

test('reads the account number from the address', () => {
  assert.equal(page({ pathname: '/mail/u/3/' }).evaluate('getAccountIndex()'), '3');
  assert.equal(page({ pathname: '/mail/' }).evaluate('getAccountIndex()'), null);
});
