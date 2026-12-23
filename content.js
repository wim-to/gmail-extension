let lastRightClickedMessage = null;

const EMAIL_RE = /[^\s()<>@]+@[^\s()<>@]+\.[^\s()<>@]+/;
const TOAST_ID = 'gx-toast';

function getAccountEmail() {
  // Gmail's document title ends with the signed-in address, e.g.
  // "Inbox (3) - name@example.com - Gmail", independent of UI language.
  // Take the last match: an open thread's subject comes first in the title and
  // could itself contain an address. The closing " - " is only looked at, not
  // consumed, so a subject ending in " - billing@acme.com" doesn't hide the
  // account that follows it.
  const titleMatches = [
    ...document.title.matchAll(/\s-\s+([^\s()<>@]+@[^\s()<>@]+\.[^\s()<>@]+)(?=\s+-\s)/g),
  ];
  if (titleMatches.length) return titleMatches[titleMatches.length - 1][1];

  // Fallback: the Google account switcher exposes the address in its
  // aria-label, e.g. "Google Account: Name (name@example.com)". Scope the
  // search to the page banner so a sender's hovercard or chip in the open
  // conversation can never be mistaken for the account.
  const banner = document.querySelector('header, [role="banner"]');
  if (!banner) return null;
  for (const el of banner.querySelectorAll('[aria-label]')) {
    const match = el.getAttribute('aria-label').match(/\(([^()\s]+@[^()\s]+)\)/);
    if (match && EMAIL_RE.test(match[1])) return match[1];
  }
  return null;
}

// The /mail/u/<n>/ index of the account in this tab, used as a fallback when
// the account email can't be read so the link still targets the right account.
function getAccountIndex() {
  const match = location.pathname.match(/\/mail\/u\/(\d+)/);
  return match ? match[1] : null;
}

// Thread ids as Gmail writes them in the address: 16 hex characters (the old
// form, also a message's own id) or a long run of letters in both cases
// ("FMfcgzQXJWDsKmvPzrWqLPgQkSqTzNhd"). A search or a label name
// ("#search/quarterly-report-2026", "#label/Customers-Belgium") is neither.
const HEX_ID_RE = /^[0-9a-f]{16}$/;
function isThreadToken(token) {
  if (HEX_ID_RE.test(token)) return true;
  return /^[A-Za-z]{24,}$/.test(token) && /[a-z]/.test(token) && /[A-Z]/.test(token);
}

// Views whose address has one more part before the thread: "#label/<name>/<thread>",
// "#search/<words>/<thread>". With only two parts the last one is the name or the
// search words, never a thread.
const VIEWS_WITH_NAME = new Set(['label', 'search', 'category', 'advanced-search', 'section_query']);

// Extract the thread token from the URL hash and return it with
// a folder-independent prefix so the link works from any label.
// Gmail hash format: #<folder>[/<sub>]/<token>[?compose=...]
function getTokenFromUrl() {
  // Drop Gmail's in-hash query (e.g. "?compose=new" while a draft is open).
  const hash = location.hash.replace(/^#/, '').split('?')[0];
  const parts = hash.split('/').filter(Boolean);
  // A bare folder ("#inbox") has no open thread, and neither has "#label/Work".
  if (parts.length < (VIEWS_WITH_NAME.has(parts[0]) ? 3 : 2)) return null;
  if (parts[0] === 'settings') return null;
  const token = parts[parts.length - 1];
  return isThreadToken(token) ? `all/${token}` : null;
}

// When the address names no thread (a thread shown beside the list in some
// views), the right-clicked message's own id opens its thread just as well.
function getTokenFromMessage(messageEl) {
  const id = messageEl.getAttribute('data-legacy-message-id');
  return id && HEX_ID_RE.test(id) ? `all/${id}` : null;
}

function findMessageElement(target) {
  return target instanceof Element
    ? target.closest('[data-legacy-message-id], [data-message-id]')
    : null;
}

function copyToClipboard(text) {
  if (typeof text !== 'string' || !text) {
    return Promise.reject(new Error('Nothing to copy'));
  }

  // clipboardWrite normally makes the modern API reliable for the extension.
  // Keep a fallback for Gmail/browser combinations where it is unavailable.
  if (navigator.clipboard?.writeText) {
    return Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .catch(() => legacyCopy(text));
  }
  return legacyCopy(text);
}

function legacyCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '0';
  textarea.style.opacity = '0';
  // Restore focus afterwards so the copy doesn't steal it from Gmail
  // (e.g. a reply box the user was typing in).
  const previousFocus = document.activeElement;
  document.body.appendChild(textarea);
  textarea.select();

  try {
    if (!document.execCommand('copy')) throw new Error('Copy command failed');
    return Promise.resolve();
  } catch (error) {
    return Promise.reject(error);
  } finally {
    textarea.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }
}

// Brief confirmation in the page, styled like Gmail's own snackbar.
let toastTimer = null;
function showToast(text, isError) {
  let toast = document.getElementById(TOAST_ID);
  if (!toast) {
    toast = document.createElement('div');
    toast.id = TOAST_ID;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.toggle('gx-toast-error', Boolean(isError));
  toast.classList.add('gx-toast-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('gx-toast-visible'), 2500);
}

function msg(key, fallback) {
  return chrome.i18n.getMessage(key) || fallback;
}

// --- Copy thread -----------------------------------------------------------

// Gmail's hex thread id. Older threads can have a shorter one.
const THREAD_ID_RE = /^[0-9a-f]{12,16}$/;

// The open thread's subject heading carries its id. Gmail keeps threads opened
// earlier in the page, hidden, so only a heading with a layout box counts.
function findOpenThreadHeading() {
  for (const heading of document.querySelectorAll('h2[data-legacy-thread-id]')) {
    if (heading.getClientRects().length) return heading;
  }
  return null;
}

// The open thread's id and subject, or null when no thread is open.
function getOpenThread() {
  const heading = findOpenThreadHeading();
  const id = heading?.getAttribute('data-legacy-thread-id');
  const threadId = id && THREAD_ID_RE.test(id) ? id : null;
  if (!threadId && !getTokenFromUrl()) return null;
  return { threadId, subject: heading ? heading.textContent : '' };
}

// Tells the worker whether a thread is open, so Copy thread shows only then.
// The menu is shared by all tabs, so a tab says it again when it gets focus
// or a right-click, and a tab in the background says nothing.
let reportedThreadOpen = null;
function reportThreadState(force) {
  if (document.visibilityState !== 'visible') return;
  const open = getTokenFromUrl() !== null;
  if (!force && open === reportedThreadOpen) return;
  reportedThreadOpen = open;
  try {
    chrome.runtime.sendMessage({ type: 'THREAD_STATE', open }).catch(() => {});
  } catch {
    // The extension was reloaded and this tab's script is cut off from it.
  }
}

window.addEventListener('hashchange', () => reportThreadState(false));
window.addEventListener('focus', () => reportThreadState(true));
document.addEventListener('visibilitychange', () => {
  reportThreadState(true);
});
reportThreadState(true);

// Gmail's session key lives in the page's own scripts, out of this script's
// reach; gmail-key.js answers from the page world. Both events are synchronous.
function getGmailKey() {
  let ik = '';
  const listener = (event) => {
    ik = typeof event.detail === 'string' ? event.detail : '';
  };
  document.addEventListener('gx-ik', listener);
  document.dispatchEvent(new CustomEvent('gx-ik-request'));
  document.removeEventListener('gx-ik', listener);
  return /^[\w-]{4,32}$/.test(ik) ? ik : null;
}

// The print view of a thread. dsqt=1 shows quoted text, which the print view
// otherwise replaces with "[Quoted text hidden]"; Gmail's own print links
// carry it too.
function printViewUrl(threadId, ik) {
  const base = location.pathname.replace(/[^/]*$/, '');
  return new URL(`${base}?ik=${encodeURIComponent(ik)}&view=pt&search=all&th=${threadId}&dsqt=1`, location.href).href;
}

// The whole thread from Gmail's print view, collapsed messages and quoted text
// included, or null. A redirect (a sign-in page) counts as a failure, so the
// request never leaves mail.google.com.
async function readThreadFromPrintView(threadId) {
  const ik = getGmailKey();
  if (!ik || !threadId) return null;
  const url = printViewUrl(threadId, ik);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 10000);
  try {
    const response = await fetch(url, { credentials: 'same-origin', redirect: 'error', signal: abort.signal });
    return response.ok ? gxHtmlToText(await response.text()) || null : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Fallback: the messages of the open thread as Gmail shows them. Collapsed
// messages have no text in the page and are left out.
function readThreadFromPage() {
  const parts = [];
  for (const body of document.querySelectorAll('div.a3s')) {
    if (!body.getClientRects().length) continue;
    const message = body.closest('[role="listitem"]');
    const from = message?.querySelector('span.gD');
    const sender = from ? [from.getAttribute('name'), from.getAttribute('email')].filter(Boolean).join(' ') : '';
    const date = message?.querySelector('span.g3')?.getAttribute('title') || '';
    parts.push([sender && `From: ${sender}`, date && `Date: ${date}`, body.innerText.trim()].filter(Boolean).join('\n'));
  }
  return parts.join('\n\n---\n\n');
}

async function copyThread() {
  const thread = getOpenThread();
  if (!thread) {
    showToast(msg('toastNoThread', 'Open an email first, then right-click it'), true);
    return { ok: false };
  }
  const text = (await readThreadFromPrintView(thread.threadId)) || readThreadFromPage();
  if (!text) {
    showToast(msg('toastThreadReadFailed', 'Could not read this thread'), true);
    return { ok: false };
  }
  try {
    await copyToClipboard(gxThreadText(thread.subject, text));
  } catch {
    showToast(msg('toastThreadCopyFailed', 'Could not copy the thread'), true);
    return { ok: false };
  }
  showToast(msg('toastThreadCopied', 'Thread copied'));
  return { ok: true };
}

document.addEventListener('contextmenu', (event) => {
  reportThreadState(true);
  const messageEl = findMessageElement(event.target);
  if (!messageEl) {
    lastRightClickedMessage = null;
    return;
  }
  const token = getTokenFromUrl() || getTokenFromMessage(messageEl);
  lastRightClickedMessage = token
    ? { token, email: getAccountEmail(), accountIndex: getAccountIndex() }
    : null;
}, true);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'GET_LAST_MESSAGE_DATA') {
    sendResponse(lastRightClickedMessage);
    return;
  }
  if (message?.type === 'COPY_THREAD') {
    copyThread().then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
  if (message?.type === 'NO_PERMALINK') {
    showToast(msg('toastNoMessage', 'Right-click inside an open email to copy its permalink'), true);
    return;
  }
  if (message?.type === 'COPY_TO_CLIPBOARD') {
    copyToClipboard(message.url)
      .then(() => {
        showToast(msg('toastCopied', 'Permalink copied'));
        sendResponse({ ok: true });
      })
      .catch((err) => {
        showToast(msg('toastCopyFailed', 'Could not copy the permalink'), true);
        sendResponse({ ok: false, error: err.message });
      });
    return true;
  }
});
