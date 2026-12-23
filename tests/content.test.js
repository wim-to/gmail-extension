const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, fakeChrome } = require('./helpers');

// content.js with a stand-in page: the address, the title and, for Copy thread,
// the subject headings of open threads ({ id, text, visible }).
function page({ hash = '', pathname = '/mail/u/0/', title = 'Inbox - me@example.com - Gmail', headings = [], chrome = fakeChrome(), visibilityState = 'visible' } = {}) {
  const listeners = {};
  const document = {
    title,
    visibilityState,
    listeners,
    addEventListener: (type, fn) => { listeners[type] = fn; },
    querySelector: () => null,
    querySelectorAll: (selector) =>
      selector === 'h2[data-legacy-thread-id]'
        ? headings.map((h) => ({
            textContent: h.text,
            getAttribute: () => h.id,
            getClientRects: () => (h.visible === false ? [] : [{}]),
          }))
        : [],
  };
  const location = { hash, pathname, href: `https://mail.google.com${pathname}${hash}` };
  const window = { listeners: {}, addEventListener: (type, fn) => { window.listeners[type] = fn; } };
  return load(['thread-text.js', 'content.js'], { chrome, document, location, window, navigator: {}, Element: class {} });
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

test('a subject that ends with an address does not replace the signed-in address', () => {
  assert.equal(
    page({ title: 'Invoice - billing@supplier.com - me@example.com - Gmail' }).evaluate('getAccountEmail()'),
    'me@example.com'
  );
  assert.equal(
    page({ title: 'Invoice - billing@supplier.com -  me@example.com - Gmail' }).evaluate('getAccountEmail()'),
    'me@example.com'
  );
});

test('the open thread for Copy thread: its id and subject from the visible heading only', () => {
  const thread = page({
    hash: '#inbox/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd',
    headings: [
      { id: '18c2a5f0b1d2e3f4', text: 'An earlier thread', visible: false },
      { id: '18c2a5f0b1d2e3f5', text: 'Re: Quote for March' },
    ],
  }).evaluate('getOpenThread()');
  assert.equal(thread.threadId, '18c2a5f0b1d2e3f5');
  assert.equal(thread.subject, 'Re: Quote for March');
});

test('a thread shown without its address in the URL still counts, a bare folder does not', () => {
  const beside = page({ hash: '#inbox', headings: [{ id: '18c2a5f0b1d2e3f5', text: 'Quote' }] }).evaluate('getOpenThread()');
  assert.equal(beside.threadId, '18c2a5f0b1d2e3f5');
  assert.equal(page({ hash: '#inbox' }).evaluate('getOpenThread()'), null);
  assert.equal(page({ hash: '#inbox', headings: [{ id: 'not-an-id', text: 'x' }] }).evaluate('getOpenThread()'), null);
});

// Without dsqt=1 the print view replaces quoted text with "[Quoted text hidden]".
test('the print view is asked for with quoted text shown, in this tab\'s own mailbox', () => {
  const url = page({ pathname: '/mail/u/1/' }).evaluate(`printViewUrl('18c2a5f0b1d2e3f5', 'ab12cd34')`);
  assert.equal(url, 'https://mail.google.com/mail/u/1/?ik=ab12cd34&view=pt&search=all&th=18c2a5f0b1d2e3f5&dsqt=1');
});

test('the tab tells the worker whether a thread is open, and again when it changes', () => {
  const sent = [];
  const chrome = fakeChrome();
  chrome.runtime.sendMessage = async (message) => sent.push({ ...message });
  const tab = page({ hash: '#inbox/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd', chrome });
  assert.deepEqual(sent, [{ type: 'THREAD_STATE', open: true }]);
  tab.evaluate('reportThreadState(false)');
  assert.equal(sent.length, 1, 'no repeat while nothing changed');
  tab.evaluate('location.hash = "#inbox"; reportThreadState(false)');
  assert.deepEqual(sent[1], { type: 'THREAD_STATE', open: false });
});

test('a tab in the background leaves the shared menu alone, a right-click sets it right', () => {
  const sent = [];
  const chrome = fakeChrome();
  chrome.runtime.sendMessage = async (message) => sent.push({ ...message });
  const tab = page({ hash: '#inbox', chrome, visibilityState: 'hidden' });
  assert.deepEqual(sent, [], 'restored in the background');
  tab.evaluate('location.hash = "#sent"; window.listeners.hashchange()');
  assert.deepEqual(sent, [], 'Gmail changed the address in the background');
  tab.evaluate('document.visibilityState = "visible"; document.listeners.visibilitychange()');
  assert.equal(sent.length, 1);
  tab.evaluate('document.listeners.contextmenu({ target: null })');
  assert.equal(sent.length, 2, 'another tab may have changed the menu since');
});

test('reads the account number from the address', () => {
  assert.equal(page({ pathname: '/mail/u/3/' }).evaluate('getAccountIndex()'), '3');
  assert.equal(page({ pathname: '/mail/' }).evaluate('getAccountIndex()'), null);
});
