# Technical decisions

## Unpacked distribution, no build step

The extension is loaded from source with **Load unpacked**. Plain JavaScript files listed directly in `manifest.json` mean what is in the repository is exactly what runs; no bundler, transpiler or `node_modules` is involved. The cost is manual updates for users and no Web Store auto-update.

## Permalink format: `#all/<token>` with `?authuser=<email>`

- Gmail's hash starts with the view the thread was opened from (`#inbox/…`, `#label/Work/…`). Replacing that prefix with `all/` (All Mail) makes the link survive archiving and relabelling.
- `authuser=<email>` routes by account identity. The `/mail/u/<n>/` index depends on sign-in order and differs between browsers and machines, so it is only a fallback when the address cannot be read.
- The address is read from `document.title` first because Gmail puts it there regardless of UI language; the account-switcher `aria-label` is a fallback, scoped to the page banner so a sender's hovercard cannot be mistaken for the account.

## Split work between worker and content script

Context menus can only be created from the extension side, while the clipboard and the page state only exist in the tab. Hence the round trip: the content script records the right-clicked thread at `contextmenu` time (capture phase, before Gmail can stop propagation), the worker builds the URL, the content script copies it. Keeping URL construction in the worker means one place to change the format.

## Clipboard: async API with `execCommand` fallback

`clipboardWrite` normally makes `navigator.clipboard.writeText` work, but focus and permission quirks in Gmail can still reject it. The textarea + `execCommand('copy')` fallback restores the previously focused element so a half-typed reply keeps focus.

## Sender chips: debounced `MutationObserver` over the whole body

Gmail is a single-page app with obfuscated, frequently changing class names and no load event per view. Observing `document.body` and re-scanning after 150 ms of quiet is the robust option. Two optimisations keep it cheap:

- mutation batches caused only by the extension's own chips are ignored, avoiding a feedback loop;
- the observer is disconnected entirely when the feature is off.

Selectors anchor on the most stable hooks available: the `email` attribute and `[data-name]` label buttons, with structural classes (`.xT`, `.yi`, `.ahR`) only for placement.

## Visible-only lookup in the conversation view

Gmail keeps previously opened conversations in the DOM, hidden. Searching the whole document for `[email]` returned an earlier thread's sender. Climbing from the label strip and skipping elements without a layout box fixes this without relying on Gmail's container classes.

## Tri-state domain resolution

Distinguishing "no address rendered yet" (`null`, keep the chip) from "all addresses excluded" (`''`, remove it) removed visible flicker in the list view while Gmail fills rows asynchronously.

## Registrable domain by small suffix list, not the Public Suffix List

Bundling the full PSL (thousands of entries that need regular updates) for a cosmetic label costs more than it buys. A hand-maintained set of common two-part suffixes (`co.uk`, `com.au`, …) covers the realistic cases; an unknown multi-part suffix shows one label too few. The set lives in `domains.js` and was widened on 2026-12-15 (see below).

## Favicons from Google's s2 service

A remote `<img>` needs no extra permission and no host permission beyond Gmail. It sends only the bare domain to Google, which is already the mail provider. Failed loads remove the image and keep the text, so the chip stays useful.

## Free-mail providers excluded by default

A `gmail.com` chip would describe the provider, not the sender. The default list is editable and resettable in the popup, and a separate "custom" list keeps user additions apart so **Reset to defaults** never wipes them.

## `chrome.storage.sync` as the only state and the only channel to the popup

Settings follow the user's Chrome profile across machines. Because every consumer listens to `storage.onChanged`, the popup never messages tabs; a toggle takes effect in all open Gmail tabs at once.

## Localisation through `_locales`

Chrome selects the language automatically. Every lookup has an English fallback in code, and translation strings hold no HTML: the popup sets them as text.

## Dark mode with Gmail Auto Dark Mode (2026-11-15)

Gmail has no API to switch its own theme, and clicking through Gmail's theme dialog from a script was rejected as fragile, visible and account-wide. Earlier versions used two simple filter-based approaches, then [Dark Reader](https://github.com/darkreader/darkreader). Version 1.6 replaces Dark Reader with [renefs/gmail-auto-dark-mode](https://github.com/renefs/gmail-auto-dark-mode) (MIT). It is still a page-wide filter, but a tuned one: a softer filter chain, an exact inverse for images, and per-icon detection so Gmail's monochrome glyphs stay readable. It is 20 KB instead of 360 KB, runs in the isolated world with no Trusted Types patch, and covers Gmail's side panel apps.

The cost is host access: the side panel (Keep, Calendar, Tasks, Contacts) and the apps menu are iframes on other Google domains, so the content script has to match those domains with `all_frames`. On those sites it exits at once unless the frame sits inside Gmail.

## Vendored, with seven marked patches

`vendor/gmail-auto-dark-mode/content.js` is upstream's `extension/content.js` with seven patches, each marked `gx patch` and listed in `THIRD_PARTY_NOTICES.md`: the on/off setting gates the theme, turning it off also cleans up subframe styles (upstream leaves those behind), `darkmode.js` gets a hook to re-apply, and the 500 ms interval only runs while the dark theme is active (2026-12-04; upstream runs it in every Gmail tab and frame, also in light mode). Three more came from the full audit of 2026-12-23: exact checks for Gmail's address, one scan per tick instead of two, and styles for the screen only so prints stay light. To update, copy the new upstream file over it and re-apply the patches.

## Darker field edges than Chrome's settings (2026-11-13)

The popup copies Chrome's settings look, but Chrome's field outline (`#c7c7c7` light, `#5e5e5e` dark) is 1.7:1 and 2.5:1 against the popup, under WCAG's 3:1 for the edge of a text field. `--outline` is `#8f8f8f` (3.2:1) and `#7a7a7a` (3.8:1) instead; nothing else changed.

## Cards on a tinted page (2026-12-04)

The popup keeps Chrome's Material look and takes over a few ideas the owner's other apps share: the page is tinted and each group of settings sits in a white rounded card, every row and field starts with a line icon, the title is bold, and an error is a tinted bar instead of red text. The icons are inline SVG in `popup.html`, so nothing extra is loaded. In dark mode the page is `#131314` and the cards `#1f1f1f`, so cards are the lighter tone in both modes.

## Fixes from the security and bug check (2026-12-04)

- **No site permission.** `host_permissions` for Gmail is gone: content scripts get their sites from their own `matches`, and messaging a tab, the context menu and the clipboard need none. The dark-mode scripts still have to be listed for the Google sites Gmail shows in frames (Chrome has no way to say "only inside Gmail"), but `darkmode.js` now stops at its first line on those sites when they are not inside Gmail, as the vendored script already did; before, it read the setting and kept a listener there.
- **Copy permalink only from a real thread.** The last part of the address counts as a thread only when it looks like one (16 hex characters, or 24 or more letters in both cases) and, for labels and searches, when the address has a part after the name. A long label name or search no longer becomes a broken link. When the address names no thread, the right-clicked message's own id is used: `#all/<message id>` opens its thread (checked in Gmail).
- **A Gmail tab from before a reload says so.** Such a tab has no content script, so nothing could be shown in the page. The toolbar icon of that tab now gets a "!" with "Reload this Gmail tab to copy permalinks" as its tooltip. Rejected: injecting the scripts into open tabs on install, which needs the `scripting` permission and site access.
- **No stranger's domain on a thread.** When every sender in a thread is excluded, the lookup used to climb on and take the first address elsewhere on screen (the list beside the thread in split view, a compose window). It now stops at the thread and skips addresses in list rows, dialogs and forms.

Checked read-only in the owner's Gmail (default view): the thread address passes the new rule, the sender lookup stops at a container without list rows and drops nothing, and a message id opens its thread. Split view and an open compose window could not be tried without changing settings or starting a draft.

## Copy thread (2026-12-15)

Started as a small take on [Open in AI Agent for Gmail](https://openinaiagent.com/) (MIT): a right-click item that handed the thread with a prompt to a choice of AIs. Trimmed after trying it to the one part that was used: copy the whole thread as plain text, no prompt, no AIs. Vendoring that extension was rejected from the start: about 250 KB of script with bulk sessions, triage, a button injected into Gmail's toolbar and more permissions. The print-view clean-up is adapted from it (notice in `THIRD_PARTY_NOTICES.md`).

- **Thread from the print view.** It has every message, collapsed ones too, without clicking anything in Gmail. `dsqt=1` is needed: without it the print view replaces quoted text with "[Quoted text hidden]", which made the first version useless for threads whose history sits in quotes. Gmail's own print links carry the same parameter.
- **Gmail's session key from the page world.** The print view needs it and only Gmail's own scripts hold it. A manifest content script in the page's world (`gmail-key.js`) reads it, with no new permission. Rejected: `chrome.scripting.executeScript`, as upstream does, which needs the `scripting` permission and Gmail site access, both dropped on 2026-12-04. When the print view fails, the visible messages are read from the page.
- **Shown only on an open thread.** Chrome can't change a context menu while it opens, so every Gmail tab reports whether its address names a thread when that changes and when it gets focus, and the worker shows or hides the item beforehand.
- **The Permalink tab became Menu**, with a switch for each right-click item.

## Fixes from the second full audit (2026-12-15)

- **A right-click in a frame inside Gmail copies nothing.** The content script runs in Gmail's own page only, so after a right-click in Chat or another embedded panel it still held the email that was right-clicked before, and **Copy permalink** copied that one and said "Permalink copied". The worker now treats a click whose `frameId` is not 0 as "no email". Emails themselves are part of Gmail's own page, so no working case changes.
- **One place for a failed save.** The message used to sit next to the Save button on the Sender labels tab, so a switch on another tab flipped back without a word. It is now a bar under the tabs, visible on every tab.
- **The popup fits Chrome's 600 px.** The Sender labels tab was 631 to 671 px tall, which gives the popup its own scrollbar. The two list boxes show 4 and 2 lines instead of 7 and 3 (they still scroll and can be dragged taller), and each tab is as wide as its label needs, so "Absender-Labels" and "Donkere modus" no longer wrap. Tallest now: 579 px (German).
- **More suffixes and providers.** `shop.example.com.pl` showed "com.pl". The suffix set went from 42 to 121 common ones. The default exclusions went from 21 to 61: the country addresses of the services already listed (hotmail.nl, outlook.de, yahoo.it, …), GMX, WEB.DE, AOL, mail.com, and the mailboxes of large internet providers in the countries of the six languages (telenet.be, ziggo.nl, orange.fr, t-online.de, libero.it, …). A list the user saved is never changed; only installs still on the defaults get the longer list.
- **Wording.** German mixed "Sie" and "du"; it is "du" throughout, like "je" in Dutch. The reset button was a noun in German and French ("Standard", "Par défaut") and is a verb now, as in the other languages. The description on the extensions page names dark mode too.
- **Tests without a build.** `tests/` runs on Node's built-in runner (`node --test`): the scripts are loaded into a `vm` sandbox with stand-ins for `chrome.*`. That needed the two pure domain functions outside `favicon.js`'s closure, hence `domains.js`. Not added: a GitHub workflow to run them on every pull request (proposed to the owner).
- **Not changed:** the dark theme's short wait for the stored setting (G-3). Measured in Chromium with the extension loaded, the theme is in place 16 ms after the page starts, before the first paint. Treating "not read yet" as "on" would flash a dark page at people who turned dark mode off.

## Fixes from the third full audit (2026-12-22)

- **A pasted web address is excluded for real.** `https://www.example.com` was stored as `www.example.com`, which no sender uses, so the label stayed. "www." is dropped now, also from lists saved earlier. An excluded domain covers everything below it, where before only the exact and the main domain counted.
- **A Gmail tab in the background no longer changes the menu.** The menu is shared by all tabs. A tab that loaded in the background (restored windows) could hide **Copy thread** in the tab in use, and a right-click did not put it right. Only a visible tab reports now, and every right-click reports again.


## Fixes from the fourth full audit (2026-12-23)

- **Copy thread leaves out more hidden text.** Only an inline `display:none` counted, and not when a font name in quotes came before it. Text hidden with `visibility:hidden`, `opacity:0`, `font-size:0` or a zero height stayed in the copy, where an AI chat would read it and the user never saw it. `font-size:0` only counts on an element that holds nothing but text, because newsletters put it on the cell around their columns for layout. White on white can't be told from the markup and is still copied.
- **The right account in a permalink.** A subject ending in " - someone@example.com" took the place of the signed-in address in the link.
- **Printing in dark mode.** The dark theme also printed, white on black. It is for the screen only now.
- **Half the work in dark mode.** The vendored script measured every element of the page twice each half second.
- **Emoji and non-Latin text in Copy thread.** Joined emoji fell apart and Persian or Hindi words lost a joining character.
