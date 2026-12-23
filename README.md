# Gmail Extension

Copy permanent links to Gmail threads, copy a whole thread as plain text, see at a glance which company an email comes from, and let Gmail follow your device's dark mode.

## Documentation
| | |
|---|---|
| [Architecture](docs/architecture.md) | Service worker, content scripts, popup and how they talk |
| [Structure](docs/structure.md) | Project organization and responsibilities |
| [Installation](docs/installation.md) | Step-by-step install on Chrome for Windows, updates, removal |
| [Technical decisions](docs/decisions.md) | Trade-offs and design justifications |
| [Usage guide](docs/usage.md) | Copying permalinks and threads, sender labels, settings, troubleshooting |

---

## Description

- **What it does:** a Manifest V3 Chrome extension that adds four features to Gmail:
  - **Copy permalink**: a right-click menu item inside an open email that copies a link that keeps working after the thread is archived or relabelled.
  - **Copy thread**: a right-click menu item, only while a thread is open, that copies every message of the thread as plain text, quoted text and collapsed messages included, to paste into an AI or anywhere else.
  - **Sender domain labels**: a small chip with the sender's favicon and registrable domain (`acme.com` for `news@mail.acme.com`) in front of each subject, in the list and in the open conversation.
  - **Dark mode that follows the system**: Gmail turns dark when the device is in dark mode, powered by [Gmail Auto Dark Mode](https://github.com/renefs/gmail-auto-dark-mode).
- **What problem it solves:** Gmail's own URL contains the label you opened the thread from (`#inbox/…`), so a copied address breaks as soon as the mail is archived; and Gmail shows sender names, not organisations, which makes it slow to spot who a mail is really from; and Gmail's Dark theme is a fixed choice that ignores the device's light/dark setting.
- **Real use case:** pasting a link to a customer email into a ticket or chat, and skimming an inbox for mail from a specific supplier.

Free providers (`gmail.com`, `outlook.com`, `yahoo.com`, …) get no chip by default, since the provider says nothing about the sender. The UI is translated into English, Dutch, French, German, Spanish and Italian, following Chrome's language.

## Quick start

```text
1. Download the repository (Code → Download ZIP) and extract it.
2. chrome://extensions → enable Developer mode → Load unpacked → select the folder with manifest.json.
3. Reload any open Gmail tab.
4. Open an email, right-click the message body → "Copy permalink".
```

## Technologies used

| Category | Technology |
|---|---|
| Platform | Chrome Extensions, Manifest V3 (also loads in Edge and Brave) |
| Language | Plain JavaScript, HTML and CSS; no build step, no dependencies |
| Tests | Node's built-in runner: `node --test` in the repository folder, nothing to install |
| Chrome APIs | `contextMenus`, `storage.sync`, `storage.session`, `i18n`, `runtime`/`tabs` messaging |
| Web APIs | `MutationObserver`, `navigator.clipboard` with `execCommand('copy')` fallback |
| External service | Google's public favicon service `https://www.google.com/s2/favicons` |
| Localisation | `_locales/{en,nl,fr,de,es,it}/messages.json` |

## Quick installation

1. Download and extract the repository to a folder you will keep.
2. In `chrome://extensions`, turn on **Developer mode** and click **Load unpacked** on that folder.
3. Reload Gmail.

Beginner-level, click-by-click instructions: [docs/installation.md](docs/installation.md).

## Architecture (summary)

A background service worker owns the right-click menu ("Copy permalink" and "Copy thread") and builds the link. For Copy thread, the Gmail tab reads the whole thread from Gmail's print view and copies it as text. A content script in every Gmail tab records which thread was right-clicked and performs the clipboard write; a second content script injects sender chips, re-running on a debounced `MutationObserver` because Gmail rewrites its DOM constantly. A popup page edits feature toggles and exclusion lists in `chrome.storage.sync`, which both other parts observe so changes apply without reloading. For dark mode, a bundled copy of Gmail Auto Dark Mode inverts Gmail with a CSS filter while the system is dark and counter-inverts images; a small content script gates it with the on/off setting. Details: [docs/architecture.md](docs/architecture.md).

## Project structure

```
gmail-extension/
├── manifest.json      # MV3 manifest: permissions, scripts, popup
├── background.js      # service worker: context menu, permalink URL
├── content.js         # Gmail tab: thread token, account, clipboard, toast, thread text
├── thread-text.js     # Gmail's print view as plain text (Copy thread)
├── gmail-key.js       # Gmail tab, page world: Gmail's session key for the print view
├── domains.js         # sender's main domain (acme.com from mail.acme.com)
├── favicon.js         # Gmail tab: sender domain chips
├── favicon.css        # chip and toast styles injected into Gmail
├── darkmode.js        # Gmail tab: reads the dark mode setting
├── vendor/gmail-auto-dark-mode/ # dark theme script (MIT)
├── defaults.js        # storage keys and defaults (shared)
├── popup/             # settings UI (also the options page)
├── _locales/          # 6 translations
├── tests/             # node --test
└── icons/
```

More: [docs/structure.md](docs/structure.md).

## Privacy

No server, no analytics. The permalink is built locally from the page URL and the signed-in address. **Copy thread** reads the thread from Gmail itself, only when you click it, and puts it on your clipboard; it goes nowhere else. The only outbound request is the icon lookup: for each sender shown, its domain (`acme.com`, never the address) goes to Google's favicon service, which answers with the little icon. Turn off sender labels in the popup to stop that. Settings live in Chrome sync storage. Chrome lists access to a few other Google sites (Calendar, Keep, Tasks, Contacts, Chat, Docs, Drive, and `www.google.com` with Google's account and apps menus): Gmail loads those in frames, and dark mode has to reach them to keep their images in the right colours. Outside Gmail the scripts stop before they read or change anything. The extension asks for no site permission of its own.

## Contributing

Report problems or ideas in the [issue tracker](https://github.com/wim-to/gmail-extension/issues), or open a pull request.

[![Buy Me A Coffee](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://buymeacoffee.com/impca)
