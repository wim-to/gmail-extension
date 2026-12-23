# Usage

Assumes the extension is installed and Gmail was reloaded afterwards (see [installation.md](installation.md)).

## Copy a permalink

1. Open an email in [mail.google.com](https://mail.google.com).
2. Right-click the text of the message.
3. Click **Copy permalink**. "Permalink copied" appears bottom-left.
4. Paste it anywhere with **Ctrl+V** (or **Cmd+V**).

The link looks like:

```text
https://mail.google.com/mail/?authuser=you%40example.com#all/FMfcgzQXJWDsKmPqLxRwbTnVcZsMhGpB
```

Behaviour to know:

- It opens the thread in the **same Google account** you copied it from, even with several accounts signed in.
- It only works for people who have that thread in their own mailbox; it does not share the email.
- It keeps working after the thread is archived or moved to another label.
- Right-clicking in the message **list** (not inside an open message) shows "Right-click inside an open email to copy its permalink". So does a right-click in Chat or another panel inside Gmail.

## Copy a whole thread

1. Open an email in Gmail.
2. Right-click anywhere in Gmail and click **Copy thread**. "Thread copied" appears bottom-left.
3. Paste it anywhere, for example into an AI chat, with **Ctrl+V** (or **Cmd+V**).

The copy starts with the subject, then every message of the thread with its sender and date, as plain text. Messages Gmail shows collapsed and quoted earlier text are included. Attachments are not. Text a sender hid in the email (preview lines of newsletters, hidden instructions) is left out; text made unreadable with colour alone, such as white on white, is still copied.

**Copy thread** only shows while a thread is open, not in the inbox list.

## Sender domain labels

Works automatically. Each subject in the list, and the label strip of an open conversation, starts with a grey chip: favicon + domain.

- Subdomains collapse to the main domain: `news@mail.acme.com` → `acme.com`; `x@shop.example.co.uk` → `example.co.uk`; `x@shop.example.com.pl` → `example.com.pl`.
- In a thread, the chip shows the first non-excluded participant, so a thread you started still shows the external party.
- No chip appears when every participant is excluded (e.g. only `gmail.com` addresses).
- A domain without a favicon shows text only.

## Dark mode

On by default. Gmail turns dark when Windows, macOS or your phone is in dark mode, and back to light when it isn't, at the moment you switch. The dark version comes from [Gmail Auto Dark Mode](https://github.com/renefs/gmail-auto-dark-mode), which inverts the page and turns images, photos and colourful icons back to their real colours.

If you also use Gmail Auto Dark Mode, Dark Reader or a similar extension, turn it off for `mail.google.com` (or turn this switch off), so Gmail isn't darkened twice. Gmail's own Dark theme has the same effect: with this switch on, use a light Gmail theme.

## Settings

Click the extension icon (or **Extension options** on `chrome://extensions`). Settings are stored in your Chrome profile's sync storage and follow you to other computers signed in to the same Chrome profile.

### Menu tab

Two switches. Off removes **Copy permalink** or **Copy thread** from the right-click menu immediately.

### Sender labels tab

| Control | Effect |
|---|---|
| Switch | Turns chips on/off in all open Gmail tabs immediately |
| **Excluded email services** | Free/shared providers that never get a chip. Pre-filled with 61 domains: the big free services (`gmail.com`, `outlook.com`, `yahoo.co.uk`, `proton.me`, `gmx.de`, …) and internet providers' mailboxes (`telenet.be`, `ziggo.nl`, `orange.fr`, …). A list you saved earlier stays as it is; **Reset to defaults** brings in the new entries. **Reset to defaults** restores the list (then click **Save**). |
| **Excluded custom domains** | Your own additions, e.g. your company's domain |
| **Save** (or Ctrl/Cmd+S) | Stores both lists; enabled only when there are unsaved changes |

Input is forgiving: one entry per line, or separated by commas, semicolons or spaces. You may paste `jane@mycompany.com` or `https://mycompany.com/about`; only `mycompany.com` is kept, duplicates are dropped, and the box is rewritten with what was saved.

If a setting can't be saved, a red bar under the tabs says why and the switch goes back to what is stored.

Excluding `example.com` hides chips for all its subdomains. Excluding `sub.example.com` hides that one and everything below it, not the rest of `example.com`. You can paste an email address or a web address; only its domain is kept.

### Dark mode tab

One switch. On, Gmail follows the device's light or dark setting; off, Gmail stays as it is.

## Troubleshooting

| Problem | Fix |
|---|---|
| **Copy permalink** missing from the menu | Check you are on `mail.google.com`; check the Copy permalink switch on the Menu tab is on; reload Gmail with F5 |
| Clicking **Copy permalink** does nothing | The tab was open before installing or updating. Reload it with F5. |
| "Could not copy the permalink" | The browser refused clipboard access. Click inside the page once and retry. |
| **Copy thread** missing from the menu | Open an email first; check the Copy thread switch is on; reload Gmail with F5 |
| "Could not read this thread" | Gmail did not answer. Reload Gmail and try again |
| No chips at all | Check the Sender labels switch; check the domain isn't in either exclusion list; reload Gmail |
| Chip shows the wrong company in a thread | Usually a thread with several external parties: the first non-excluded participant wins. Exclude the unwanted domain. |
| Gmail doesn't follow the system | Check the Dark mode switch is on; check Chrome itself isn't forced to light or dark under Settings → Appearance → Mode |
| Something stopped working after a Gmail redesign | The extension depends on Gmail's page structure. Check the [issue tracker](https://github.com/wim-to/gmail-extension/issues) and install the newest version. |

## Privacy

- **Copy permalink** reads the thread address and your account address from the page only to build the link; nothing is stored or sent.
- **Copy thread** reads the thread from Gmail only when you click it and puts it on your clipboard, replacing what was there. Nothing is sent anywhere.
- **Sender labels** load icons from `google.com/s2/favicons`, sending the bare domain (`acme.com`), never the email address.
- **Settings** are stored in Chrome sync storage.
