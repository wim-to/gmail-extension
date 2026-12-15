# Baseline (gmail-extension, audit 2026-12-15)

The repository had no test suite, no package.json, no build step and no GitHub workflow at the start (`main` at `2a34939`, the audit of 2026-12-04; no code changed since).

| Gate | Baseline | Final |
| --- | --- | --- |
| Tests (`node --test`) | none existed | 22 pass, 0 fail |
| Syntax (`node --check` on every script) | pass | pass |
| Locale keys identical in 6 languages | pass (29 keys) | pass (29 keys), now a test |
| Real Chromium with the extension loaded, stand-in Gmail page: console errors | none (one 404 from the deliberate "no favicon" case) | same |
| GitHub checks | none configured | none configured |

How the checks were run:

- Unit tests: `node --test` in the repository folder (Node.js 22 here, nothing installed).
- Browser pass: Playwright driving Chromium with `--load-extension`, every request answered locally (a stand-in `mail.google.com` page, a stand-in favicon) and a dead proxy for everything else, so nothing reached Google. Popup: `chrome-extension://<id>/popup/popup.html`, 6 languages, light and dark, 3 tabs (`screens/`), plus the unsaved, saved and failed-save states and keyboard use.
