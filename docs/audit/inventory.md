# Inventory (gmail-extension)

## Screens
| Screen | File | Notes |
|---|---|---|
| Popup (3 tabs: Permalink, Sender labels, Dark mode) | `popup/popup.html`, `popup.js`, `popup.css` | Also the options page (`options_ui`, `open_in_tab:false`). Body fixed at 360 px; tallest tab 579 px (German, Sender labels), under Chrome's 600 px. States: unsaved, saved, failed save (`#error` bar under the tabs, every tab). |
| In-page toast `#gx-toast` | `content.js:120-136`, `favicon.css:34-65` | Injected into Gmail, `role=status`. |
| Sender chip `.gx-domain-label` | `favicon.js`, `domains.js`, `favicon.css:4-25` | Injected in list rows and in the open conversation. |
| Context menu "Copy permalink" | `background.js:5-37` | Only on `https://mail.google.com/*`, created only while the toggle is on. |
| Toolbar badge "!" | `background.js:72-84` | Per tab, when the tab has no content script. |

## Messages
| Message | From -> to | Guard |
|---|---|---|
| `GET_LAST_MESSAGE_DATA` | background -> content (`tabs.sendMessage`) | `runtime.onMessage` receives only own-extension messages (no `externally_connectable`, no `onMessageExternal`). `sender` is not checked. |
| `NO_PERMALINK`, `COPY_TO_CLIPBOARD {url}` | background -> content | Same. `url` is built in `background.js:buildPermalink` from an email (encodeURIComponent) and a token that passed `isThreadToken`. A click from a frame (`info.frameId` not 0) always gets `NO_PERMALINK` (background.js:60). |
| `{__autoDarkGmail:true, dark}` | window.postMessage between Google frames (vendor script) | Origin must contain `google.` or be opaque (`vendor/.../content.js:204-211`); payload is one boolean. |

## Storage (`chrome.storage.sync`, own extension only; no other area used)
| Key | Readers | Writers |
|---|---|---|
| `favicon_exclude_services` (string[]) | favicon.js, popup | popup |
| `favicon_exclude_custom` (string[]) | favicon.js, popup | popup |
| `enable_permalink` (bool) | background.js, popup | popup |
| `enable_sender_label` (bool) | favicon.js, popup | popup |
| `dark_mode` ('auto'/'off') | darkmode.js, popup | popup |

## Permissions
`contextMenus`, `clipboardWrite`, `storage`. No `host_permissions`, no `tabs`, no `scripting`. Content-script match patterns cover 12 Google origins (manifest.json:18-29); `all_frames`+`match_about_blank` on the first entry. The second entry (`content.js`, `domains.js`, `favicon.js`) runs in the top frame of `mail.google.com` only.

## Outbound requests
Only `https://www.google.com/s2/favicons?domain=<registrable domain>&sz=32` as an `<img>` from the Gmail page (favicon.js:82-84). Seen in the browser pass: one request per distinct sender domain shown, none for excluded domains, none with the switch off. No fetch/XHR/WebSocket anywhere. No env vars, secrets or build config.

## Tests
`tests/*.test.js`, run with `node --test`: the permalink worker (`background.js`), thread addresses and account detection (`content.js`), domains and default exclusions (`domains.js`, `defaults.js`), translations (`_locales/`, `popup/popup.html`). `favicon.js`'s page work, the popup's script and the vendored dark mode script have no unit tests; they were exercised in Chromium by hand-written Playwright scripts that are not part of the repository.
