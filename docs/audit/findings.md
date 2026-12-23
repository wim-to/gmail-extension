# Findings (gmail-extension)

Two audits: 2026-12-04 (G-1 to G-5, GV-1, GV-2) and 2026-12-15 (G-6 to G-11, and the earlier open points checked again). No Critical or High finding in either.

| id | area | title | severity | evidence | status | where |
|---|---|---|---|---|---|---|
| G-1 | security | Chip lends credibility to a spoofed sender domain | Low | SUSPECTED | OPEN | favicon.js:86-116 |
| G-2 | functional | Domain heuristics miss common cases (regional free-mail, 2-part suffixes) | Low | CONFIRMED | FIXED 2026-12-15 | domains.js:9-33, defaults.js:29-91 |
| G-3 | visual | Dark theme only starts after an asynchronous storage read | Low | NOT REPRODUCED | WON'T FIX | darkmode.js:37-40 |
| G-4 | architecture | docs/architecture.md said the 500 ms interval always runs | Low | CONFIRMED | FIXED 2026-12-04 | docs/architecture.md |
| G-5 | security | Vendored message check trusts any host containing "google." and posts to '*' | Low | SUSPECTED | OPEN | vendor/gmail-auto-dark-mode/content.js:204-218 |
| GV-1 | visual | Tab labels wrap to two lines in Dutch, German and Spanish | Low | CONFIRMED | FIXED 2026-12-15 | popup/popup.css:104-108 |
| GV-2 | visual | Dark mode: placeholder text 3.6:1; switch thumb 2.96:1 on its track | Low | CONFIRMED | placeholder FIXED 2026-12-15; thumb WON'T FIX | popup/popup.css:294-298 |
| G-6 | functional | Copy permalink from a frame inside Gmail copies the previously right-clicked email | Medium | CONFIRMED | FIXED | background.js:57-60 |
| G-7 | UX | A switch that can't be saved flips back without a message on the Permalink and Dark mode tabs | Low | CONFIRMED | FIXED | popup/popup.html:48, popup/popup.js:97-102, 146-150 |
| G-8 | visual | Sender labels tab is taller than Chrome's 600 px popup limit | Medium | CONFIRMED (measured) | FIXED | popup/popup.html:89, 103; popup/popup.css:104-108 |
| G-9 | wording | German mixes "Sie" and "du"; reset button is a noun in German and French; description omits dark mode | Low | CONFIRMED | FIXED | _locales/*/messages.json |
| G-10 | docs | Docs out of step with the code (thread rule, patch count, key count, a removed popup trick, old repository address) | Low | CONFIRMED | FIXED | docs/architecture.md, docs/structure.md, docs/decisions.md, README.md, docs/installation.md, docs/usage.md |
| G-11 | architecture | No tests, so nothing guards the permalink rules or the translations | Low | CONFIRMED | FIXED (22 tests); running them on GitHub is a PROPOSAL | tests/ |

## G-1 Chip lends credibility to a spoofed sender domain (Low, SUSPECTED, OPEN)
The chip shows the registrable domain of the `email` attribute Gmail puts on the sender, with that domain's favicon (favicon.js:86-116). A mail with a forged From (`ceo@paypal.com`) therefore gets the real paypal.com favicon and a "paypal.com" chip. Gmail's own phishing warnings are not consulted. Not reachable as code execution; it is a trust cue. Possible change: a line in the popup that the chip shows the address as written in the mail. Not done: it is new help text the owner should want, and what Gmail does to the `email` attribute for unauthenticated senders could not be checked.

## G-2 Domain heuristics miss common cases (Low, CONFIRMED, FIXED 2026-12-15)
- `shop.example.com.pl` showed the chip "com.pl" and asked for the favicon of `com.pl`. Reproduced by a failing test (`tests/domains.test.js`, "knows the common two-part suffixes") and in the browser pass. The suffix set went from 42 to 121 entries and moved to `domains.js`.
- The default free-mail list had hotmail.com/.be/.fr but not hotmail.nl, live.nl, outlook.de, gmx.*, telenet.be, skynet.be, ziggo.nl and the like. It went from 21 to 61 domains (defaults.js:29-91). A list the user saved is not touched.

## G-3 Dark theme starts after an async read (Low, NOT REPRODUCED, WON'T FIX)
Measured in Chromium with the extension loaded and the system in dark mode: the theme's style tag is in the page 16 ms after the document starts, before the first paint (60 ms on a page far lighter than Gmail). Treating "setting not read yet" as "on" would instead flash a dark page at users who turned dark mode off. Left as it is.

## G-4 Docs drift (Low, CONFIRMED, FIXED 2026-12-04)
docs/architecture.md said the 500 ms interval always runs; since patch 4 it runs only while the dark theme is active.

## G-5 Loose origin check in the vendored script (Low, SUSPECTED, OPEN)
`isTrustedOrigin` accepts any origin whose hostname contains `google.` or 'null' (vendor:204-211) and the relay uses `postMessage(..., '*')` (vendor:218). The payload is one boolean, so nothing is exposed; a foreign frame could at most flip the colours of images in a frame. It only matters if Gmail embeds a foreign frame the content script also runs in; none was found. Left alone to keep the vendored file at four patches.

## GV-1 Tab labels wrap (Low, CONFIRMED, FIXED 2026-12-15)
"Absender-Labels", "Donkere modus" and "Enlace permanente" wrapped, making the tab row 64 px instead of 44 px in nl, de and es. Each tab is now as wide as its label needs (`flex: 1 1 auto`); all six languages are on one line (`screens/`).

## GV-2 Dark mode contrast (Low, CONFIRMED)
- Placeholder text ("e.g. example.com") was Chrome's default grey, 3.58:1 on the dark card (4.5:1 needed). Now 6.15:1 dark, 5.33:1 light (popup.css:294-298). FIXED.
- The off switch's thumb is 2.96:1 against its track in dark mode (3:1 asked for). The switch's edge is 5.1:1 against the card and on/off also differs by position and colour, and the values are Chrome's own. WON'T FIX.

## G-6 Copy permalink from a frame copies the previous email (Medium, CONFIRMED, FIXED)
`content.js` runs in Gmail's own page only and records the right-clicked email at `contextmenu`. The menu item shows in every frame whose address is on `mail.google.com` (`contexts: ['all']`, `documentUrlPatterns`). A right-click in such a frame never reaches the page's listener, so `lastRightClickedMessage` still held the email from an earlier right-click, and the click copied that link and showed "Permalink copied".
Reproduced in Chromium with the extension loaded: right-click an email, then right-click inside a `mail.google.com` frame, click the menu item: the first email's link was on the clipboard. Also a failing unit test (`tests/background.test.js`, "a right-click in a frame inside Gmail never copies the previous email").
Fix: the worker answers a click whose `frameId` is not 0 with the "Right-click inside an open email" message (background.js:57-60). Emails are part of Gmail's own page (otherwise the listener would never have seen them), so no working case changes. Not verified on live Gmail: which of Gmail's panels are frames on `mail.google.com` today.

## G-7 A failed switch says nothing on two tabs (Low, CONFIRMED, FIXED)
`persist()` wrote the failure into `#status`, which sits in the Sender labels panel. With a failing `storage.sync.set`, the Permalink switch flipped back and nothing visible explained it; the message waited on another tab and stayed there after later successful saves of a switch. Reproduced in the browser pass. Fix: one `role="alert"` bar under the tabs (popup.html:48), shown on every tab and cleared by the next save that works (popup.js:97-102, 146-150). `#status` keeps "Unsaved changes" / "Saved".

## G-8 Sender labels tab taller than the popup can be (Medium, CONFIRMED by measurement, FIXED)
Chrome caps an action popup at 600 px high. The Sender labels tab measured 631 px (en, fr), 651 px (nl, es) and 671 px (de), so the popup gets its own scrollbar next to the list box's scrollbar. Fix: the list boxes show 4 and 2 lines instead of 7 and 3 (they scroll and can be dragged taller), and the tabs no longer wrap (GV-1). Now 540 to 579 px. With the failed-save bar showing it can reach 647 px; that state scrolls. The scrollbar itself was not observed in a real toolbar popup (headless Chromium cannot open one); the heights are from the same page in a tab.

## G-9 Wording (Low, CONFIRMED, FIXED)
- German: "Klicken Sie …" and "Ihr Gerät" next to "Lade diesen Gmail-Tab neu". Now "du" everywhere, as Dutch uses "je". A test keeps it that way.
- The reset button read "Standard" (de) and "Par défaut" (fr), nouns that don't say what the button does; "Zurücksetzen" and "Réinitialiser" now, verbs as in the other four languages.
- The description on the extensions page named two of the three features. It now names dark mode, in all six languages, within Chrome's 132 characters (tested).

## G-10 Docs out of step (Low, CONFIRMED, FIXED)
- architecture.md gave the thread rule as `^[A-Za-z0-9_-]{16,}$`; the code has used the stricter rule from #27 (content.js:41-66) and a message-id fallback.
- structure.md said 3 vendored patches (4) and 28 locale keys (29).
- decisions.md described a popup sentence built "from placeholder markers"; that code is gone, and its last trace (a special case for one help line in popup.js) is removed.
- README, installation.md and usage.md linked to `github.com/impca201/gmail-extension`; the repository is `wim-to/gmail-extension`. Whether the old address still forwards could not be checked from here.

## G-11 No tests (Low, CONFIRMED, FIXED; workflow PROPOSAL)
Nothing guarded the permalink rules from #27, the domain logic or the six translations. `tests/` now holds 22 tests on Node's built-in runner, with no dependency and no build. To make that possible the two pure domain functions moved from `favicon.js`'s closure to `domains.js`. Not added: a GitHub workflow that runs `node --test` on every pull request (see the report's proposals).

## Verified sound
- Content-script message handling: handlers only react to own-extension messages; `COPY_TO_CLIPBOARD` text comes from the background and is limited to `https://mail.google.com/mail/?authuser=<encoded>#all/<token>` with a token that passed `isThreadToken` (content.js:41-66, background.js:89-98).
- No DOM injection from email content: chips use `createElement` + `textContent`/`title`, the favicon URL uses `encodeURIComponent`; the toast uses `textContent`. No `innerHTML`, `eval` or `Function(` in own code or the vendored script.
- Account detection: the title regex takes the last " - address - " (a subject containing an address cannot win; tested), the banner fallback is scoped to `header, [role=banner]` (content.js:8-30).
- Permalink rule: a folder, a label or search with only a name, a page number and a settings page give no token (tested); message-id fallback only from the right-clicked element with a 16-hex id.
- Reload hint: a tab without content script makes `sendMessage` reject, which sets the badge; success clears it (tested).
- Sender chips in Chromium against the stand-in page: one chip per row and one on the thread, none for excluded domains, text only when the favicon fails, a long domain is cut with "…" at 232 px; switching the feature off removes every chip and the observer; a changed or malformed exclusion list in storage is applied without an error.
- Dark mode in Chromium: on with the system dark, off at once when the setting changes, back on again; no page errors.
- Popup: focus rings on tabs, switches, fields and buttons; arrow keys, Home and End on the tabs; Space on a switch; Ctrl+S; pasted addresses and URLs reduced to domains; text contrast 5.3:1 or better in light and dark; no horizontal overflow in six languages.
- Manifest: `contextMenus`, `clipboardWrite`, `storage` only; no `host_permissions`. Access to 12 Google origins for the dark-mode scripts is a documented trade-off (decisions.md, README Privacy); `darkmode.js` and the vendored script return at once outside Gmail.
- Secrets: none in the tree; nothing key-like in `git log -p` (2026-12-04; no commits to code since).

## Could not check
Live Gmail: the selectors `.xT`, `.yi`, `.ahR`, thread-id formats for Chat and spaces, which Gmail panels are frames on `mail.google.com`, how the dark theme looks on the real page. Chrome's permission warning text. A real toolbar popup window (its 600 px limit is from Chrome's documentation). Whether `github.com/impca201/gmail-extension` still forwards.

## Third run, 2026-12-22

| Id | Title | Severity | Evidence | Status |
| --- | --- | --- | --- | --- |
| G-12 | A pasted `www.` address in the exclusions never matches a sender | Medium | CONFIRMED, failing test first | FIXED |
| G-13 | An excluded subdomain does not cover the domains below it | Low | CONFIRMED, failing test first | FIXED |
| G-14 | A Gmail tab loading in the background hides or shows Copy thread for the tab in use | Medium | CONFIRMED, failing test first | FIXED |

Checked for this run: data between accounts. The permalink and the copied thread come from the tab that was right-clicked, with that tab's own account number and address; nothing about an email is stored or synced, only the switches and the two domain lists. G-1 and G-5 are unchanged and still Low.


# Fourth run (2026-12-23)

Reviewers read the code without the earlier findings. No Critical or High finding. 47 tests pass (34 before).

| id | area | title | severity | evidence | status | where |
|---|---|---|---|---|---|---|
| G-20 | security | Copy thread copies text a sender hid with anything but a plain `display:none` | Medium | CONFIRMED (test) | FIXED | thread-text.js |
| G-21 | functional | A subject ending in " - address" replaces the account in a permalink | Medium | CONFIRMED (test) | FIXED | content.js `getAccountEmail` |
| G-22 | performance | Dark mode scans the whole page for background images twice per 500 ms | Medium | CONFIRMED (test) | FIXED (gx patch 6) | vendor/gmail-auto-dark-mode/content.js |
| G-23 | functional | Printing an email with dark mode on prints white on black | Medium | CONFIRMED (Chromium, print media) | FIXED (gx patch 7) | vendor/gmail-auto-dark-mode/content.js |
| G-24 | functional | Copy thread breaks joined emoji and drops joiners in Persian and Indic text | Low | CONFIRMED (test) | FIXED | thread-text.js `GX_INVISIBLE` |
| G-25 | functional | A `>` inside an attribute leaks markup into the copied text | Low | CONFIRMED (test) | FIXED | thread-text.js |
| G-26 | security | The worker took `THREAD_STATE` from any frame of the 12 Google sites | Low | CONFIRMED | FIXED | background.js |
| G-27 | security | "Inside Gmail" was a substring test (`mail.google.`); G-5 again | Low | CONFIRMED (test) | FIXED (gx patch 5), G-5 closed | darkmode.js, vendored file |
| G-28 | functional | Two menu rebuilds at once could leave a stale or doubled item | Low | CONFIRMED (test) | FIXED | background.js |
| G-29 | docs | README left `www.google.com` out of the sites Chrome lists; architecture.md named a function that no longer exists | Low | CONFIRMED | FIXED | README.md, docs/architecture.md |
| G-30 | functional | Copy thread stays hidden for a thread whose address has no thread id (beside the list, popped out) | Medium | SUSPECTED | OPEN | content.js `reportThreadState` |
| G-31 | functional | With two Gmail windows, Copy thread can be one right-click late | Low | SUSPECTED | OPEN | content.js, background.js |
| G-32 | functional | Menu items may be gone after the extension is switched off and on in chrome://extensions | Low | SUSPECTED | OPEN | background.js |
| G-33 | performance | Sender labels also look at threads Gmail keeps hidden in the page | Low | SUSPECTED | OPEN | favicon.js `injectConversationView` |

G-30 to G-33 need a real Gmail to reproduce, which a session can't sign in to. G-30 and G-31 both come from showing Copy thread only on an open thread; showing it always (the "Open an email first" message already exists) would end both, and is the owner's choice. G-1 (forged sender) and G-3 (theme starts after a storage read) stand as before.

Verified sound in this run: permissions (three, all used, no host permission); the only outbound requests are the favicon lookup (domain only) and the same-origin print view; no `innerHTML` or `eval`; `gmail-key.js` answers only a synchronous event and its answer is checked; the clipboard is written only after a menu click; sync storage holds six setting keys and no mail; the popup at 380 px in four languages, light and dark, has no overflow or console error; locale keys identical in six languages; gitleaks found nothing in 51 commits; the vendored file differs from upstream only by the marked patches.
