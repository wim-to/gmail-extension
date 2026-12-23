# Architecture

## Overview

Three execution contexts, connected by Chrome messaging and `chrome.storage.sync`:

```
                    chrome.storage.sync
         ┌─────────────── (toggles, exclusion lists) ───────────────┐
         │ write                      read + onChanged               │ read + onChanged
┌────────┴────────┐          ┌──────────────────────┐        ┌──────┴───────────────────┐
│ popup/          │          │ background.js         │        │ Gmail tab (content scripts)│
│ popup.html/js   │          │ service worker        │◄──────►│ content.js  (permalink,   │
│                 │          │                       │        │   thread), thread-text.js │
│                 │          │                       │        │ gmail-key.js (page world) │
│ settings UI     │          │ context menu,         │ tabs.  │ domains.js, favicon.js    │
└─────────────────┘          │ buildPermalink()      │ send-  │ defaults.js, favicon.css  │
                             └──────────────────────┘ Message └──────────┬───────────────┘
                                                                         │ <img src>
                                                         www.google.com/s2/favicons?domain=…
```

`defaults.js` is loaded in all three contexts (`importScripts` in the worker, a `<script>` in the popup, a content script in Gmail) so storage keys and default values exist in one place. In Gmail it is part of the `document_start` content-script group (with `darkmode.js`); the `document_idle` group (`content.js`, `favicon.js`) shares the same isolated world and reuses its globals. Listing it in both groups would redeclare its `const`s and throw.

## Feature 1: Copy permalink

### Flow

1. **Right-click**: `content.js` listens to `contextmenu` in the capture phase. If the target is inside a message (`[data-legacy-message-id]` or `[data-message-id]`), it stores `{ token, email, accountIndex }` in `lastRightClickedMessage`; otherwise it clears it.
2. **Menu click**: `background.js` receives `contextMenus.onClicked` and asks the tab for that data with `GET_LAST_MESSAGE_DATA`.
3. **Build**: with a token, `buildPermalink()` returns `https://mail.google.com/mail/?authuser=<email>#all/<token>`. Without an email it falls back to `?authuser=<index>`. Without a token it sends `NO_PERMALINK`. It also does when the click came from a frame inside Gmail (`info.frameId` is not 0): the content script only runs in Gmail's own page, so what it holds then belongs to an earlier right-click.
4. **Copy**: the worker sends `COPY_TO_CLIPBOARD` with the URL; the content script writes it (the service worker has no DOM and no clipboard) and shows a toast.

### Message protocol (background → content)

| `type` | Payload | Content script response |
|---|---|---|
| `GET_LAST_MESSAGE_DATA` | none | `{ token, email, accountIndex }` or `null` |
| `NO_PERMALINK` | none | Error toast "Right-click inside an open email…" |
| `COPY_TO_CLIPBOARD` | `url` | Copies, toasts, replies `{ ok, error? }` (async, `return true`) |

### How the pieces are extracted

| Value | Source | Fallback |
|---|---|---|
| Thread token | Last segment of `location.hash` (in-hash `?compose=…` stripped). It must look like a thread id (16 hex characters, or 24 or more letters in both cases) and, after `label`, `search` and similar views, come after the name. Rewritten as `all/<token>` | The right-clicked message's own id (`data-legacy-message-id`, 16 hex characters). Bare folders like `#inbox` yield no token |
| Account email | Last `- name@domain -` in `document.title` | `aria-label` "(name@domain)" inside the page banner only |
| Account index | `/mail/u/<n>/` in the path | omitted |

### Context menu lifecycle

`refreshContextMenu()` removes all items and recreates **Copy permalink** when `enable_permalink` is true and **Copy thread** when `enable_copy_thread` is true. It runs on `onInstalled`, `onStartup` and whenever either key changes in sync storage, one rebuild at a time. The worker only takes `THREAD_STATE` from the top frame of a `mail.google.com` tab. The menu is limited to `https://mail.google.com/*` via `documentUrlPatterns`.

## Feature 2: Copy thread (`content.js`, `thread-text.js`, `gmail-key.js`)

### Only on an open thread

A context menu can't be changed while it opens, so the item is kept up to date beforehand. `content.js` sends `THREAD_STATE { open }` when the address changes (`hashchange`), when the tab gets focus or becomes visible, on load and on each right-click; a tab in the background sends nothing. The worker sets `visible` on `gmail-copy-thread` and keeps the state in `chrome.storage.session` (`thread_open`), so a rebuild after the worker was stopped keeps it. "Open" means the address names a thread, the same test as for permalinks. The menu is shared by all windows, so the last tab to report wins; a click without a thread still says so.

### Flow

1. **Menu click**: the worker sends `COPY_THREAD` to the tab. No content script: the reload hint on the toolbar icon, as for permalinks.
2. **Find the thread**: the visible subject heading (`h2[data-legacy-thread-id]`) gives the hex thread id and the subject. Gmail keeps earlier threads in the page, hidden, so a heading without a layout box doesn't count.
3. **Read it** (below), put the subject on the first line, copy, and show "Thread copied".

### Reading the thread

| Source | How | When |
|---|---|---|
| Gmail's print view | `fetch('<mailbox>/?ik=<key>&view=pt&search=all&th=<threadId>&dsqt=1')`, same origin, `redirect: 'error'`. `dsqt=1` shows quoted text, which the print view otherwise replaces with "[Quoted text hidden]". `gxHtmlToText` turns the markup into text as a string (Gmail's Trusted Types block `DOMParser`), dropping the page header and what a sender hid with an inline style (`display:none`, `visibility:hidden`, `opacity:0`, a zero height or width with `overflow:hidden`, `font-size:0` when nothing inside sets a size again) | First choice: every message, collapsed ones and quoted text included |
| The open page | Each visible message body (`div.a3s`) with its sender (`span.gD`) and date (`span.g3`) | When the print view fails; collapsed messages and trimmed quotes are missing |

The print view needs Gmail's session key (`ik`), which only Gmail's own scripts hold (`GLOBALS[9]`). `gmail-key.js` runs in the page's world (`"world": "MAIN"` in the manifest) and answers a `gx-ik-request` DOM event with a `gx-ik` event; both are synchronous, so `getGmailKey()` has the answer right after dispatching.

### Message protocol

| Direction | `type` | Payload | Response |
|---|---|---|---|
| tab → worker | `THREAD_STATE` | `open` | none |
| worker → tab | `COPY_THREAD` | none | `{ ok }` after reading, copying and the toast |

## Feature 3: Sender domain labels (`favicon.js`, `domains.js`)

`favicon.js` is an IIFE with private state: `excludedDomains` (a `Set`) and `enabled`. The functions that work with domains (address to domain, reading a pasted list, the exclusion check) are in `domains.js`, without any page access, so the tests can run them and the popup can share them.

### Rendering loop

1. `loadSettings()` reads toggles and both exclusion lists, merges the lists into `excludedDomains`, and connects or disconnects the `MutationObserver`.
2. The observer watches `document.body` (`childList`, `subtree`). Batches that only add or remove the extension's own chips are ignored; anything else schedules `injectDomainLabels()` with a 150 ms debounce.
3. `injectListView()`: for every subject cell `.xT`, find the row, resolve the domain from its `[email]` elements, and insert the chip into the row's labels container `.yi` (or the cell itself).
4. `injectConversationView()`: find label buttons `[data-name][role="button"]`, take the parent of their `.ahR` wrappers as the label strip, and resolve the domain by climbing ancestors until a **visible** `[email]` element is found.

### Domain resolution

- `gxDomainFromEmail` → text after the last `@`, lowercased.
- `gxRegistrableDomain` → last two labels, or last three when the last two are in the hand-kept `GX_MULTI_PART_SUFFIXES` set (`co.uk`, `com.au`, `co.jp`, `com.pl`, …).
- `usableDomain` → `null` if the domain, or one it belongs to, is excluded.
- `resolveDomain` / `conversationSenderDomainFor` return a tri-state: a domain (show it), `''` (addresses exist but all are excluded → remove chip), `null` (no address rendered yet → leave the chip alone). The `null` case prevents flicker while Gmail populates rows.
- `applyChip` compares an existing chip's `data-gx-domain` with the resolved domain and replaces it on mismatch, because Gmail recycles row elements between views.

### Settings changes

`storage.onChanged` (sync area, any of the three relevant keys) removes every chip, reloads settings and re-injects. The popup therefore takes effect immediately in every open Gmail tab.

## Feature 4: Dark mode (Gmail Auto Dark Mode)

Dark mode is [Gmail Auto Dark Mode](https://github.com/renefs/gmail-auto-dark-mode) v1.0.9, bundled as `vendor/gmail-auto-dark-mode/content.js`. While the system is dark, it puts a filter on `<html>` (`invert(1) hue-rotate(180deg) brightness(1.2) contrast(0.85) saturate(1.1)`) and applies the exact inverse chain to images, video, canvas, SVG and background images, so they keep their real colours.

### Scripts

| Script | Role |
|---|---|
| `defaults.js`, `darkmode.js` | Read `dark_mode` from sync storage into `window.gxDarkModeEnabled`; on `storage.onChanged`, update it and call `window.gxAutoDarkRefresh()` |
| `vendor/gmail-auto-dark-mode/content.js` | Applies the theme while `gxDarkModeEnabled` is true and `prefers-color-scheme` is dark; switches the moment the system does |

All three load at `document_start` in the isolated world, in every frame (`all_frames`, `match_about_blank`), so the theme is on before Gmail paints.

### Frames

Gmail's side panel (Keep, Calendar, Tasks, Contacts), Chat and the apps menu are iframes on other Google domains. The top frame's filter already inverts them, so their images need counter-inverting too. The manifest therefore matches those domains; the vendored script exits immediately unless the frame is inside Gmail. The top frame tells child frames by `postMessage` whether dark mode is active, and injects the counter-invert styles directly into same-origin `about:blank` frames.

### Icons

The vendored script tags Gmail's monochrome icons (gstatic sprites with a dark colour token in the file name, and single-colour inline SVGs) so they are left inverted and stay light on the dark page. Everything with its own colours (avatars, logos, photos) is counter-inverted. A 500 ms interval (only while the dark theme is on) and a `MutationObserver` keep this up to date as Gmail rewrites its DOM.

## Popup (`popup/`)

Also registered as `options_ui`. Three WAI-ARIA tabs:

- **Menu**: two switches, Copy permalink and Copy thread.
- **Sender labels**: a switch plus two textareas (`favicon_exclude_services`, `favicon_exclude_custom`).
- **Dark mode**: one switch, stored on change as `'auto'` or `'off'`.

Switches persist on change and revert visually if `storage.sync.set` fails. A failed save, of a switch or of the lists, shows in one bar under the tabs (`#error`, `role="alert"`) on whichever tab is open, until a save works. Lists are saved explicitly (button or Ctrl/Cmd+S); `gxDomainList` normalises input (strips scheme, local part, path, trailing dot; splits on newline, comma, semicolon, whitespace; de-duplicates), and the textareas are rewritten with what was actually stored. A JSON snapshot comparison drives the "Unsaved changes" state.

## Storage schema (`chrome.storage.sync`)

| Key | Type | Default |
|---|---|---|
| `enable_permalink` | boolean | `true` |
| `enable_sender_label` | boolean | `true` |
| `favicon_exclude_services` | string[] | 61 provider domains in `defaults.js` |
| `favicon_exclude_custom` | string[] | `[]` |
| `dark_mode` | `'auto'` \| `'off'` | `'auto'` |
| `enable_copy_thread` | boolean | `true` |

`chrome.storage.session` holds `thread_open`, the last thread state a Gmail tab reported.

Version 1.3 stored `'system'` or `'dark'`; `gxNormaliseDarkMode` reads anything other than `'off'` as `'auto'`.

Readers always pass defaults to `storage.sync.get`, so a fresh install needs no migration and non-array values written by another install are tolerated by `rebuildExclusions`.
