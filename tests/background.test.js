const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, fakeChrome } = require('./helpers');

const THREAD = { token: 'all/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd', email: 'me@example.com', accountIndex: '0' };

const GMAIL_TAB = { id: 'gx-test', frameId: 0, url: 'https://mail.google.com/mail/u/0/#inbox' };

// Loads the service worker and returns a function that plays one click on
// "Copy permalink" and lists the messages sent to the tab.
function worker(tabReply) {
  const chrome = fakeChrome();
  const sent = [];
  const badges = [];
  chrome.tabs.sendMessage = async (tabId, message) => {
    sent.push(message);
    if (message.type === 'GET_LAST_MESSAGE_DATA') return tabReply();
    return { ok: true };
  };
  chrome.action.setBadgeText = (details) => badges.push(details.text);
  const { evaluate } = load(['background.js'], { chrome });
  const click = async (info) => {
    sent.length = 0;
    badges.length = 0;
    const [onClicked] = chrome.contextMenus.onClicked.listeners;
    await onClicked({ menuItemId: 'gmail-copy-permalink', frameId: 0, ...info }, { id: 7 });
    return { sent: sent.map((m) => ({ ...m })), badges: [...badges] };
  };
  return { click, evaluate };
}

test('builds a link that names the account by address', () => {
  const { evaluate } = worker(() => null);
  assert.equal(
    evaluate(`buildPermalink('me+work@example.com', '2', 'all/abc')`),
    'https://mail.google.com/mail/?authuser=me%2Bwork%40example.com#all/abc'
  );
  assert.equal(evaluate(`buildPermalink(null, '2', 'all/abc')`), 'https://mail.google.com/mail/?authuser=2#all/abc');
  assert.equal(evaluate(`buildPermalink(null, null, 'all/abc')`), 'https://mail.google.com/mail/#all/abc');
});

test('a right-click in an open email copies its link', async () => {
  const { click } = worker(() => THREAD);
  const { sent } = await click({ frameId: 0 });
  assert.deepEqual(sent.map((m) => m.type), ['GET_LAST_MESSAGE_DATA', 'COPY_TO_CLIPBOARD']);
  assert.equal(sent[1].url, 'https://mail.google.com/mail/?authuser=me%40example.com#all/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd');
});

test('a right-click outside an email says so instead of copying', async () => {
  const { click } = worker(() => null);
  const { sent } = await click({ frameId: 0 });
  assert.deepEqual(sent.map((m) => m.type), ['GET_LAST_MESSAGE_DATA', 'NO_PERMALINK']);
});

// The page script only sees right-clicks in Gmail's own page. A right-click in a
// frame inside Gmail (Chat, a side panel) leaves the previous email's data in
// place, and the menu click used to copy that email's link.
test('a right-click in a frame inside Gmail never copies the previous email', async () => {
  const { click } = worker(() => THREAD);
  const { sent } = await click({ frameId: 12 });
  assert.deepEqual(sent.map((m) => m.type), ['GET_LAST_MESSAGE_DATA', 'NO_PERMALINK']);
});

test('a tab without the page script gets the reload hint, a working tab loses it', async () => {
  const broken = worker(() => {
    throw new Error('Could not establish connection. Receiving end does not exist.');
  });
  assert.deepEqual((await broken.click({})).badges, ['!']);
  const fine = worker(() => THREAD);
  assert.deepEqual((await fine.click({})).badges, ['']);
});

// --- Copy thread ---

async function menusFor(stored, session = {}) {
  const chrome = fakeChrome(stored, session);
  const { evaluate } = load(['background.js'], { chrome });
  await evaluate('refreshContextMenu()');
  return chrome.contextMenus.menus.map(({ id, title, visible }) => ({ id, title, visible }));
}

test('Copy thread sits next to Copy permalink, hidden until a thread is open', async () => {
  assert.deepEqual(await menusFor({}), [
    { id: 'gmail-copy-permalink', title: 'Copy permalink', visible: undefined },
    { id: 'gmail-copy-thread', title: 'Copy thread', visible: false },
  ]);
  const open = await menusFor({}, { thread_open: true });
  assert.equal(open[1].visible, true);
  assert.deepEqual(await menusFor({ enable_copy_thread: false }), [
    { id: 'gmail-copy-permalink', title: 'Copy permalink', visible: undefined },
  ]);
});

test('the menu follows the thread state the tab reports', async () => {
  const chrome = fakeChrome();
  const { evaluate } = load(['background.js'], { chrome });
  await evaluate('refreshContextMenu()');
  const [onMessage] = chrome.runtime.onMessage.listeners;
  const item = () => chrome.contextMenus.menus.find((m) => m.id === 'gmail-copy-thread');
  onMessage({ type: 'THREAD_STATE', open: true }, GMAIL_TAB);
  assert.equal(item().visible, true);
  onMessage({ type: 'THREAD_STATE', open: false }, GMAIL_TAB);
  assert.equal(item().visible, false);
});

test('Copy thread asks the tab to copy, and a tab without the page script gets the reload hint', async () => {
  const fine = worker(() => THREAD);
  const { sent } = await fine.click({ menuItemId: 'gmail-copy-thread' });
  assert.deepEqual(sent.map((m) => m.type), ['COPY_THREAD']);
  const chrome = fakeChrome();
  const badges = [];
  chrome.tabs.sendMessage = async () => {
    throw new Error('Receiving end does not exist.');
  };
  chrome.action.setBadgeText = (details) => badges.push(details.text);
  load(['background.js'], { chrome });
  await chrome.contextMenus.onClicked.listeners[0]({ menuItemId: 'gmail-copy-thread', frameId: 0 }, { id: 7 });
  assert.deepEqual(badges, ['!']);
});

test('other menu items are ignored', async () => {
  const { click } = worker(() => THREAD);
  const { sent } = await click({ menuItemId: 'something-else' });
  assert.deepEqual(sent, []);
});

test('only the Gmail page itself can say that a thread is open', async () => {
  const chrome = fakeChrome({}, { thread_open: false });
  const { evaluate } = load(['background.js'], { chrome });
  await evaluate('refreshContextMenu()');
  const [onMessage] = chrome.runtime.onMessage.listeners;
  const item = () => chrome.contextMenus.menus.find((m) => m.id === 'gmail-copy-thread');
  onMessage({ type: 'THREAD_STATE', open: true }, { ...GMAIL_TAB, url: 'https://docs.google.com/document/d/1' });
  onMessage({ type: 'THREAD_STATE', open: true }, { ...GMAIL_TAB, frameId: 3 });
  onMessage({ type: 'THREAD_STATE', open: true }, { ...GMAIL_TAB, id: 'another-extension' });
  onMessage({ type: 'THREAD_STATE', open: true }, undefined);
  assert.equal(item().visible, false);
});

test('a thread opened while the menu is being rebuilt still shows Copy thread', async () => {
  const chrome = fakeChrome({}, { thread_open: false });
  const { evaluate } = load(['background.js'], { chrome });
  const [onMessage] = chrome.runtime.onMessage.listeners;
  const rebuilt = evaluate('refreshContextMenu()');
  onMessage({ type: 'THREAD_STATE', open: true }, GMAIL_TAB);
  await rebuilt;
  await evaluate('refreshContextMenu()');
  const items = chrome.contextMenus.menus.filter((m) => m.id === 'gmail-copy-thread');
  assert.equal(items.length, 1);
  assert.equal(items[0].visible, true);
});

test('two rebuilds at once leave one of each menu item', async () => {
  const chrome = fakeChrome();
  const { evaluate } = load(['background.js'], { chrome });
  await Promise.all([evaluate('refreshContextMenu()'), evaluate('refreshContextMenu()')]);
  assert.deepEqual(chrome.contextMenus.menus.map((m) => m.id).sort(), ['gmail-copy-permalink', 'gmail-copy-thread']);
});
