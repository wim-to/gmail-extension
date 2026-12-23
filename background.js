importScripts('defaults.js');

const MENU_ID = 'gmail-copy-permalink';
// Copy thread is shown only while a thread is open.
const COPY_THREAD_MENU_ID = 'gmail-copy-thread';
// Whether the Gmail tab used last has a thread open. Kept in session storage
// because the worker is stopped when idle and the menu is rebuilt without the
// tab saying it again.
const THREAD_OPEN_KEY = 'thread_open';
const MENU_KEYS = [GX_STORAGE_KEYS.enablePermalink, GX_STORAGE_KEYS.enableCopyThread];

// onInstalled and a storage change can race, so a second create may hit
// "duplicate id". Reading lastError keeps it from surfacing as an unchecked
// error; the menu item exists either way.
function createMenuItem(properties) {
  chrome.contextMenus.create(
    { contexts: ['all'], documentUrlPatterns: ['https://mail.google.com/*'], ...properties },
    () => void chrome.runtime.lastError
  );
}

// What the Gmail tab used last said, while this worker has been running. It
// is newer than the copy in session storage, which is written asynchronously.
let threadOpen = null;

// Rebuild the context menu from the current toggles.
async function rebuildContextMenu() {
  const settings = await chrome.storage.sync.get({
    [GX_STORAGE_KEYS.enablePermalink]: GX_DEFAULT_ENABLED[GX_STORAGE_KEYS.enablePermalink],
    [GX_STORAGE_KEYS.enableCopyThread]: GX_DEFAULT_ENABLED[GX_STORAGE_KEYS.enableCopyThread],
  });
  await chrome.contextMenus.removeAll();
  const session = await chrome.storage.session.get({ [THREAD_OPEN_KEY]: false });
  if (settings[GX_STORAGE_KEYS.enablePermalink]) {
    createMenuItem({ id: MENU_ID, title: chrome.i18n.getMessage('contextMenuTitle') || 'Copy permalink' });
  }
  if (settings[GX_STORAGE_KEYS.enableCopyThread]) {
    createMenuItem({
      id: COPY_THREAD_MENU_ID,
      title: chrome.i18n.getMessage('copyThreadMenuTitle') || 'Copy thread',
      visible: Boolean(threadOpen ?? session[THREAD_OPEN_KEY]),
    });
  }
}

// One rebuild at a time: two that overlap would each remove the items and then
// each add them again.
let menuQueue = Promise.resolve();
function refreshContextMenu() {
  menuQueue = menuQueue.then(rebuildContextMenu, rebuildContextMenu);
  return menuQueue;
}

chrome.runtime.onInstalled.addListener(refreshContextMenu);
chrome.runtime.onStartup.addListener(refreshContextMenu);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && MENU_KEYS.some((key) => changes[key])) {
    refreshContextMenu();
  }
});

// Gmail tabs say whether a thread is open whenever that changes or the tab gets
// focus, so Copy thread shows only on an open thread.
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'THREAD_STATE') return;
  // Only content.js sends this, from Gmail's own page. The dark mode scripts
  // run on other Google sites too and have no say in the menu.
  if (sender?.id !== chrome.runtime.id || sender.frameId !== 0) return;
  if (!sender.url?.startsWith('https://mail.google.com/')) return;
  threadOpen = Boolean(message.open);
  chrome.storage.session.set({ [THREAD_OPEN_KEY]: threadOpen });
  chrome.contextMenus.update(COPY_THREAD_MENU_ID, { visible: threadOpen }, () => void chrome.runtime.lastError);
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  if (info.menuItemId === COPY_THREAD_MENU_ID) {
    await copyThread(tab);
    return;
  }
  if (info.menuItemId !== MENU_ID) return;

  let data;
  try {
    data = await chrome.tabs.sendMessage(tab.id, { type: 'GET_LAST_MESSAGE_DATA' });
  } catch {
    // No content script in the tab: Gmail was open before the extension was
    // installed, updated or reloaded. Nothing can be copied until the tab
    // reloads, and the page can't be told, so say it on the toolbar icon.
    showReloadHint(tab.id);
    return;
  }
  clearReloadHint(tab.id);

  try {
    // The page script only sees right-clicks in Gmail's own page. After one in a
    // frame Gmail embeds (Chat, a side panel) it still holds the email that was
    // right-clicked before, so that answer is not about this click.
    if (info.frameId || !data?.token) {
      await chrome.tabs.sendMessage(tab.id, { type: 'NO_PERMALINK' });
      return;
    }
    const url = buildPermalink(data.email, data.accountIndex, data.token);
    await chrome.tabs.sendMessage(tab.id, { type: 'COPY_TO_CLIPBOARD', url });
  } catch {
    // The tab can navigate or close between collecting the message data and
    // sending the copy request. There is nothing useful to retry in that case.
  }
});

// The tab reads, copies and confirms the open thread itself: the worker has no
// clipboard. Only a tab without the content script needs the worker.
async function copyThread(tab) {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'COPY_THREAD' });
  } catch {
    showReloadHint(tab.id);
    return;
  }
  clearReloadHint(tab.id);
}

// A "!" on the toolbar icon of that tab, with the reason as its tooltip. It
// goes away when the tab reloads (Chrome resets per-tab badges) or when a copy
// works again.
function showReloadHint(tabId) {
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#b3261e' });
  chrome.action.setBadgeText({ tabId, text: '!' });
  chrome.action.setTitle({
    tabId,
    title: chrome.i18n.getMessage('reloadTabHint') || 'Reload this Gmail tab to use its right-click menu',
  });
}

function clearReloadHint(tabId) {
  chrome.action.setBadgeText({ tabId, text: '' });
  chrome.action.setTitle({ tabId, title: chrome.i18n.getMessage('extensionName') || 'Gmail Extension' });
}

function buildPermalink(email, accountIndex, token) {
  // authuser accepts the account email directly, which routes to the right
  // account by identity rather than by sign-in order. This keeps the link
  // portable across browsers/devices where the /u/<index>/ would differ.
  // Without an email, fall back to the index so it still opens this account.
  let authParam = '';
  if (email) authParam = `?authuser=${encodeURIComponent(email)}`;
  else if (accountIndex) authParam = `?authuser=${encodeURIComponent(accountIndex)}`;
  return `https://mail.google.com/mail/${authParam}#${token}`;
}
