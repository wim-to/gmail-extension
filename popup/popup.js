// Popup / options page: three tabs. Menu holds the toggles of the two
// context-menu items, Copy permalink and Copy thread.
// Sender labels exposes its toggle plus the two editable exclusion lists.
// Dark mode turns on Gmail dark mode that follows the system. All persisted to
// chrome.storage.sync.

const servicesEl = document.getElementById('services');
const customEl = document.getElementById('custom');
const statusEl = document.getElementById('status');
const errorEl = document.getElementById('error');
const saveBtn = document.getElementById('save');
const permalinkToggle = document.getElementById('enable-permalink');
const senderLabelToggle = document.getElementById('enable-sender-label');
const darkModeToggle = document.getElementById('enable-dark-mode');
const copyThreadToggle = document.getElementById('enable-copy-thread');

function t(key, substitutions) {
  return chrome.i18n.getMessage(key, substitutions) || '';
}

// --- Localisation -------------------------------------------------------
function localize() {
  document.documentElement.lang = chrome.i18n.getUILanguage();
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const text = t(el.dataset.i18n);
    if (text) el.textContent = text;
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  }
  for (const el of document.querySelectorAll('[data-i18n-aria-label]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel));
  }
}

// Accept pasted addresses or URLs as well as bare domains, and drop
// duplicates, so what gets stored always matches how domains are compared.
function linesToList(text) {
  const domains = text
    .split(/[\n,;\s]+/)
    .map((entry) =>
      entry
        .trim()
        .toLowerCase()
        .replace(/^[a-z]+:\/\//, '')
        // Path and query go first: an "@" further on (…?u=a@b.com) is not the host.
        .replace(/[/?#].*$/, '')
        .replace(/^.*@/, '')
        .replace(/:.*$/, '')
        .replace(/\.$/, '')
    )
    .filter(Boolean);
  return [...new Set(domains)];
}

function listToLines(list) {
  return (Array.isArray(list) ? list : []).join('\n');
}

// --- Tabs (WAI-ARIA tabs pattern) ---------------------------------------
const tabs = [...document.querySelectorAll('[role="tab"]')];

function selectTab(tab, focus) {
  for (const other of tabs) {
    const selected = other === tab;
    other.setAttribute('aria-selected', String(selected));
    other.tabIndex = selected ? 0 : -1;
    document.getElementById(other.getAttribute('aria-controls')).hidden = !selected;
  }
  if (focus) tab.focus();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab, false));
  tab.addEventListener('keydown', (event) => {
    const i = tabs.indexOf(tab);
    let next = null;
    if (event.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
    else if (event.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
    else if (event.key === 'Home') next = tabs[0];
    else if (event.key === 'End') next = tabs[tabs.length - 1];
    if (!next) return;
    event.preventDefault();
    selectTab(next, true);
  });
}

// --- Status -------------------------------------------------------------
// "Unsaved changes" / "Saved" next to the Save button of the lists.
let statusTimer = null;
function setStatus(message, { sticky = false } = {}) {
  clearTimeout(statusTimer);
  statusEl.textContent = message;
  if (!sticky && message) {
    statusTimer = setTimeout(() => setStatus(''), 2000);
  }
}

// A failed save, above the tabs' content so it shows on every tab: a switch
// that flips back needs its reason next to it. It stays until a save works.
function setError(message) {
  errorEl.textContent = message;
  errorEl.hidden = !message;
}

// --- Settings -----------------------------------------------------------
let savedSnapshot = '';

function currentSnapshot() {
  return JSON.stringify([linesToList(servicesEl.value), linesToList(customEl.value)]);
}

function updateDirtyState() {
  const dirty = currentSnapshot() !== savedSnapshot;
  saveBtn.disabled = !dirty;
  if (dirty) setStatus(t('unsavedChanges'), { sticky: true });
  else if (statusEl.textContent === t('unsavedChanges')) setStatus('');
}

function load() {
  chrome.storage.sync.get(
    {
      [GX_STORAGE_KEYS.services]: GX_DEFAULT_EXCLUDE_SERVICES,
      [GX_STORAGE_KEYS.custom]: [],
      [GX_STORAGE_KEYS.enablePermalink]:
        GX_DEFAULT_ENABLED[GX_STORAGE_KEYS.enablePermalink],
      [GX_STORAGE_KEYS.enableSenderLabel]:
        GX_DEFAULT_ENABLED[GX_STORAGE_KEYS.enableSenderLabel],
      [GX_STORAGE_KEYS.darkMode]: GX_DEFAULT_DARK_MODE,
      [GX_STORAGE_KEYS.enableCopyThread]:
        GX_DEFAULT_ENABLED[GX_STORAGE_KEYS.enableCopyThread],
    },
    (stored) => {
      copyThreadToggle.checked = Boolean(stored[GX_STORAGE_KEYS.enableCopyThread]);
      darkModeToggle.checked =
        gxNormaliseDarkMode(stored[GX_STORAGE_KEYS.darkMode]) === 'auto';
      servicesEl.value = listToLines(stored[GX_STORAGE_KEYS.services]);
      customEl.value = listToLines(stored[GX_STORAGE_KEYS.custom]);
      permalinkToggle.checked = Boolean(stored[GX_STORAGE_KEYS.enablePermalink]);
      senderLabelToggle.checked = Boolean(stored[GX_STORAGE_KEYS.enableSenderLabel]);
      savedSnapshot = currentSnapshot();
      updateDirtyState();
    }
  );
}

function persist(values, onSuccess, onError) {
  chrome.storage.sync.set(values, () => {
    const error = chrome.runtime.lastError;
    if (error) {
      setError(t('saveFailed', [error.message]) || error.message);
      if (onError) onError();
      return;
    }
    setError('');
    if (onSuccess) onSuccess();
  });
}

// Toggles persist immediately so the feature reacts without needing Save.
// On failure the switch flips back so it never shows a state that isn't stored.
function bindToggle(toggle, key) {
  toggle.addEventListener('change', () => {
    const checked = toggle.checked;
    persist({ [key]: checked }, null, () => {
      toggle.checked = !checked;
    });
  });
}
bindToggle(permalinkToggle, GX_STORAGE_KEYS.enablePermalink);
bindToggle(senderLabelToggle, GX_STORAGE_KEYS.enableSenderLabel);
bindToggle(copyThreadToggle, GX_STORAGE_KEYS.enableCopyThread);

// Stored as 'auto' / 'off' rather than a boolean, so the setting written by
// version 1.3 keeps its meaning.
darkModeToggle.addEventListener('change', () => {
  const checked = darkModeToggle.checked;
  persist({ [GX_STORAGE_KEYS.darkMode]: checked ? 'auto' : 'off' }, null, () => {
    darkModeToggle.checked = !checked;
  });
});

function save() {
  const services = linesToList(servicesEl.value);
  const custom = linesToList(customEl.value);
  persist(
    { [GX_STORAGE_KEYS.services]: services, [GX_STORAGE_KEYS.custom]: custom },
    () => {
      // Show the normalised lists so the user sees exactly what is stored.
      servicesEl.value = listToLines(services);
      customEl.value = listToLines(custom);
      savedSnapshot = currentSnapshot();
      saveBtn.disabled = true;
      setStatus(t('saved'));
    }
  );
}

servicesEl.addEventListener('input', updateDirtyState);
customEl.addEventListener('input', updateDirtyState);
saveBtn.addEventListener('click', save);

// Ctrl/Cmd+S saves from inside either textarea.
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    if (!saveBtn.disabled) save();
  }
});

document.getElementById('reset-services').addEventListener('click', () => {
  servicesEl.value = listToLines(GX_DEFAULT_EXCLUDE_SERVICES);
  updateDirtyState();
});

localize();
load();
