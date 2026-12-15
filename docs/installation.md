# Installation

The extension is not published on the Chrome Web Store. You load it from a folder on your computer. These steps are written for Chrome on Windows; Edge and Brave work the same way from their own extensions page.

## What you need

- A computer with **Windows 10** or **Windows 11** (or any desktop OS running Chrome).
- **Google Chrome**, Microsoft Edge or Brave.
- A **Gmail** account, personal or work.
- About **10 minutes**.

> Chrome on Android does not support extensions, so this works on a computer only.

Developers can skip to [Developer install](#developer-install).

## Download the files

1. Open Chrome and go to [github.com/wim-to/gmail-extension](https://github.com/wim-to/gmail-extension).
2. Click the green **Code** button above the list of files, then **Download ZIP**.
3. Click the **Downloads** icon in the top-right corner of Chrome, then the folder icon next to `gmail-extension-main.zip`. File Explorer opens your **Downloads** folder.
4. Right-click `gmail-extension-main.zip` and click **Extract All…**.
5. Click **Browse…**, choose **Documents**, and click **Select Folder**.
6. Click **Extract**. You now have a folder `Documents\gmail-extension-main`.

> **Keep this folder.** Chrome loads the extension from it every time it starts. Deleting or moving it disables the extension.

## Turn on Developer mode

1. Click the **Extensions** button (puzzle piece) right of the address bar, then **Manage Extensions**.
2. In the top-right corner of the page, switch on **Developer mode**. A row of buttons appears, starting with **Load unpacked**.

Developer mode only allows installing an extension from a folder; it changes nothing else.

## Load the extension

1. Click **Load unpacked**.
2. Open **Documents** → `gmail-extension-main`. You should see `manifest.json`. If you see another `gmail-extension-main` folder instead, open that one.
3. Click **Select Folder**. A **Gmail Extension** card appears.

## Pin the icon

1. Click the **Extensions** button (puzzle piece).
2. Click the pin next to **Gmail Extension**. Its **M** icon appears next to the address bar; clicking it opens the settings.

## Reload Gmail

Click in any open Gmail tab and press **F5**. Content scripts are only injected into tabs opened or reloaded after installation.

## Verify it works

1. In the Gmail inbox, grey chips such as `acme.com` appear before subjects of non-free-mail senders.
2. Open an email, right-click the message text, and click **Copy permalink**. A "Permalink copied" toast appears bottom-left.
3. Right-click again and click **Copy thread**. A "Thread copied" toast appears.

## Developer install

```bash
git clone https://github.com/wim-to/gmail-extension.git
```

Then `chrome://extensions` → Developer mode → **Load unpacked** → the clone. There is nothing to build or install. `node --test` in the clone runs the tests (Node.js 20 or newer, no packages). After editing files, click the reload arrow on the extension card and reload Gmail. Logs: the content scripts log to the Gmail tab's DevTools console; the service worker has its own console via **Inspect views: service worker** on the card.

## Install a new version

1. Download and extract the ZIP to **Documents** again, choosing **Replace the files in the destination** (or `git pull` in a clone).
2. On `chrome://extensions`, click the round reload arrow on the **Gmail Extension** card.
3. Reload Gmail with **F5**.

Settings are kept; they live in Chrome sync storage, not in the folder.

## Remove the extension

1. `chrome://extensions` → **Remove** on the **Gmail Extension** card → confirm.
2. Delete the `gmail-extension-main` folder.

## Sources

- Chrome for Developers, *Load an unpacked extension*: <https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked>
- Chrome Web Store Help, *Install and manage extensions*: <https://support.google.com/chrome_webstore/answer/2664769>
- Microsoft Support, *Zip and unzip files*: <https://support.microsoft.com/windows/zip-and-unzip-files-8d28fa72-f2f9-712f-67df-f80cf89fd4e5>
