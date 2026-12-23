// Dark mode, following the system, powered by Gmail Auto Dark Mode
// (vendor/gmail-auto-dark-mode/content.js, which loads right after this file).
//
// Runs at document_start in Gmail and in the Google frames embedded in it. It
// reads the on/off setting into window.gxDarkModeEnabled, which the vendored
// script checks, and asks that script to re-apply whenever the setting changes.

(function () {
  'use strict';

  // The manifest has to list the Google sites Gmail shows in frames (Chat, Calendar,
  // Keep, …), and Chrome then also loads this file when one of them is open in a tab
  // of its own. Do nothing there: no setting is read and no listener is added. The
  // vendored script makes the same check for itself.
  const GMAIL_HOST = 'mail.google.com';
  const GMAIL_ORIGIN = `https://${GMAIL_HOST}`;
  function insideGmail() {
    if (window === window.top) return location.hostname === GMAIL_HOST;
    try {
      if (window.top.location.hostname === GMAIL_HOST) return true;
    } catch {
      // A frame from another site can't read the top address; ask the browser instead.
    }
    const ancestors = location.ancestorOrigins;
    if (ancestors) {
      for (let i = 0; i < ancestors.length; i++) {
        if (ancestors[i] === GMAIL_ORIGIN) return true;
      }
    }
    return Boolean(document.referrer && document.referrer.startsWith(`${GMAIL_ORIGIN}/`));
  }
  if (!insideGmail()) return;

  function apply(value) {
    window.gxDarkModeEnabled = gxNormaliseDarkMode(value) === 'auto';
    if (typeof window.gxAutoDarkRefresh === 'function') window.gxAutoDarkRefresh();
  }

  chrome.storage.sync.get(
    { [GX_STORAGE_KEYS.darkMode]: GX_DEFAULT_DARK_MODE },
    (stored) => apply(stored[GX_STORAGE_KEYS.darkMode])
  );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes[GX_STORAGE_KEYS.darkMode]) {
      apply(changes[GX_STORAGE_KEYS.darkMode].newValue);
    }
  });
})();
