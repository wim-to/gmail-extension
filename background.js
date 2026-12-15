importScripts('defaults.js');

const MENU_ID = 'gmail-copy-permalink';

// Rebuild the context menu from the current toggle: present it only while the
// permalink feature is enabled.
function refreshContextMenu() {
  chrome.storage.sync.get(
    {
      [GX_STORAGE_KEYS.enablePermalink]:
        GX_DEFAULT_ENABLED[GX_STORAGE_KEYS.enablePermalink],
    },
    (settings) => {
      chrome.contextMenus.removeAll(() => {
        if (!settings[GX_STORAGE_KEYS.enablePermalink]) return;
        chrome.contextMenus.create(
          {
            id: MENU_ID,
            title: chrome.i18n.getMessage('contextMenuTitle') || 'Copy permalink',
            contexts: ['all'],
            documentUrlPatterns: ['https://mail.google.com/*'],
          },
          // onInstalled and a storage change can race, so the second create
          // may hit "duplicate id". Reading lastError keeps it from surfacing
          // as an unchecked error; the menu item exists either way.
          () => void chrome.runtime.lastError
        );
      });
    }
  );
}

chrome.runtime.onInstalled.addListener(refreshContextMenu);
chrome.runtime.onStartup.addListener(refreshContextMenu);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes[GX_STORAGE_KEYS.enablePermalink]) {
    refreshContextMenu();
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;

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

// A "!" on the toolbar icon of that tab, with the reason as its tooltip. It
// goes away when the tab reloads (Chrome resets per-tab badges) or when a copy
// works again.
function showReloadHint(tabId) {
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#b3261e' });
  chrome.action.setBadgeText({ tabId, text: '!' });
  chrome.action.setTitle({
    tabId,
    title: chrome.i18n.getMessage('reloadTabHint') || 'Reload this Gmail tab to copy permalinks',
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
