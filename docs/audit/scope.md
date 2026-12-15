# Scope (gmail-extension, audits 2026-12-04 and 2026-12-15)

## In scope
- All source in the repo: `manifest.json`, `background.js`, `content.js`, `domains.js`, `favicon.js`, `favicon.css`, `darkmode.js`, `defaults.js`, `popup/`, `_locales/`, `vendor/gmail-auto-dark-mode/content.js` (patched upstream v1.0.9), `tests/`.
- The open points of the 2026-12-04 audit (G-1, G-2, G-3, G-5, GV-1, GV-2), checked again.
- Local runs (2026-12-15): the extension loaded in Chromium through Playwright. The popup with its real `chrome.*` and translations; the content scripts against a stand-in Gmail page served locally (list rows, an open thread, a frame, the page title), in light and dark.

## Out of scope (not contacted, not tested)
- `https://mail.google.com`, `chat.google.com`, `ogs.google.com`, `ogb.google.com`, `www.google.com`, `keep.google.com`, `calendar.google.com`, `contacts.google.com`, `tasks.google.com`, `assistant.google.com`, `docs.google.com`, `drive.google.com` (content-script match patterns in `manifest.json`). No live Gmail was opened, so Gmail's selectors, its frames and its address formats are judged from code and docs only.
- `https://www.google.com/s2/favicons` (favicon lookup, `favicon.js`).
- GitHub upstream `renefs/gmail-auto-dark-mode`, the old repository address `github.com/impca201/gmail-extension` and `buymeacoffee.com/impca` (README).
- The Chrome Web Store (no listing is referenced), Chrome sync storage of the owner's profile, any real mailbox.
- No cloud project ids, API keys, workers, CI workflows or build files exist in this repo.
