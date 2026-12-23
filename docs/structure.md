# Structure

```
gmail-extension/
├── manifest.json            # MV3 manifest (version 1.11)
├── background.js            # service worker
├── content.js               # content script: permalink side, Copy thread
├── thread-text.js           # content script: Gmail's print view → plain text (gxHtmlToText, gxThreadText)
├── gmail-key.js             # content script in Gmail's page world: answers with Gmail's session key
├── domains.js               # content script: address → main domain (GX_MULTI_PART_SUFFIXES, gxDomainFromEmail, gxRegistrableDomain)
├── favicon.js               # content script: sender chips
├── favicon.css              # injected styles: chips (.gx-domain-label) and toast (#gx-toast)
├── darkmode.js              # content script (document_start): dark mode setting → window.gxDarkModeEnabled
├── vendor/gmail-auto-dark-mode/ # content.js (upstream script, 7 marked patches), LICENSE
├── THIRD_PARTY_NOTICES.md   # MIT notices for Gmail Auto Dark Mode and Open in AI Agent
├── defaults.js              # shared constants (GX_STORAGE_KEYS, GX_DEFAULT_ENABLED, GX_DEFAULT_EXCLUDE_SERVICES, GX_DEFAULT_DARK_MODE, gxNormaliseDarkMode)
├── popup/
│   ├── popup.html           # tabbed settings UI, data-i18n attributes
│   ├── popup.css            # Chrome-settings look, light/dark via color-scheme
│   └── popup.js             # localisation, tabs, toggles, list editing
├── _locales/
│   ├── en/messages.json     # default locale
│   └── de, es, fr, it, nl/  # same 37 keys each
├── icons/                   # 16, 48, 128 px PNG
├── tests/                   # node --test: right-click menu, thread addresses, thread text, dark mode, domains, translations
└── docs/
```

## Responsibilities

| Path | Runs in | Owns | Must not |
|---|---|---|---|
| `background.js` | service worker | Context-menu entries and their toggles, showing Copy thread only on an open thread, permalink URL format | Touch the DOM or clipboard (none available in a worker) |
| `content.js` | every `mail.google.com` tab | Reading thread token, thread id and account from the page, reading the thread text, clipboard write, toast, reporting whether a thread is open | Decide the link format |
| `thread-text.js` | every `mail.google.com` tab, before `content.js` | Print-view markup to plain text | Touch the page or `chrome.*` (the tests load it on its own) |
| `gmail-key.js` | every `mail.google.com` tab, page world | Answering `gx-ik-request` with Gmail's session key | Do anything else: it shares the world with Gmail's own scripts |
| `domains.js` | every `mail.google.com` tab, before `favicon.js` | The suffix list and the two pure functions that turn an address into its main domain | Touch the page or `chrome.*` (the tests load it on its own) |
| `favicon.js` | every `mail.google.com` tab | Chip injection and exclusions; wrapped in an IIFE so nothing leaks to the shared content-script scope | Depend on `content.js` state |
| `darkmode.js` | Gmail and the Google frames inside it, from `document_start` | Reading the setting into `window.gxDarkModeEnabled`, calling `gxAutoDarkRefresh()` on change | Touch the DOM |
| `vendor/gmail-auto-dark-mode/` | same frames, isolated world | The dark theme itself | Be changed beyond the `gx patch` blocks listed in `THIRD_PARTY_NOTICES.md` |
| `defaults.js` | all three contexts | Storage key names, default values and the pure `gxNormaliseDarkMode` | Contain DOM access, since the worker loads it with `importScripts` |
| `popup/` | action popup and options page | Editing and normalising settings | Talk to Gmail tabs directly; it communicates only through storage |
| `_locales/` | none | All user-visible strings | none |

## Adding things

- **A new setting:** add its key and default to `defaults.js`, read it with a default in every consumer, and add its label to all six `messages.json` files.
- **A new user-visible string:** add the key to every locale (a test fails when one is missing or unused); code calls `chrome.i18n.getMessage(key) || 'English fallback'`, so a missing translation silently shows English.
- **Gmail selectors** (`.xT`, `.yi`, `.ahR`, `[data-name]`, `[email]`, `[data-message-id]`, `h2[data-legacy-thread-id]`, `div.a3s`, `span.gD`, `span.g3`) live in `favicon.js` and `content.js`; Gmail-specific dark mode selectors live in `vendor/gmail-auto-dark-mode/content.js`. When Gmail changes its markup, those files are where fixes go.

- **A logic change:** add or update a test in `tests/` and run `node --test` in the repository folder (Node.js 20 or newer, nothing to install). `tests/helpers.js` loads the scripts into a sandbox with stand-ins for `chrome.*` and the page. No workflow runs them on GitHub yet.

There is no build output or package manager; the repository root is the extension. To update Gmail Auto Dark Mode, copy upstream's `extension/content.js` over the vendored file, re-apply the `gx patch` blocks and update the version in `THIRD_PARTY_NOTICES.md`.
