const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, fakeChrome } = require('./helpers');

const THREAD = { token: 'all/FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd', email: 'me@example.com', accountIndex: '0' };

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

test('other menu items are ignored', async () => {
  const { click } = worker(() => THREAD);
  const { sent } = await click({ menuItemId: 'something-else' });
  assert.deepEqual(sent, []);
});
