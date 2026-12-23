# Third-party notices

## Gmail Auto Dark Mode

Dark mode is powered by [Gmail Auto Dark Mode](https://github.com/renefs/gmail-auto-dark-mode) v1.0.9 (commit `9adaced`), vendored as `vendor/gmail-auto-dark-mode/content.js`. Seven patches, each marked `gx patch` in the file:

1. Dark mode also requires the extension's own on/off setting, which `darkmode.js` provides.
2. Turning dark mode off also removes the styles it injected into same-origin subframes.
3. `window.gxAutoDarkRefresh()` lets `darkmode.js` re-apply the theme when the setting changes.
4. The script's 500 ms interval only runs while the dark theme is active. Upstream keeps it running in every Gmail tab and frame, also in light mode. When updating the vendored file, re-apply this patch (search for `gx patch 4`).
5. "Inside Gmail" means exactly `mail.google.com`, and theme messages between frames only count from `google.com` addresses. Upstream accepts any address that contains `mail.google.` or `google.`.
6. The page is scanned for background images once per tick. Upstream scans it twice.
7. The styles sit inside `@media screen`, so a printed email is black on white. Upstream's page-wide filter also prints.

```text
MIT License

Copyright (c) 2026 Rene Fernandez

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```

## Open in AI Agent for Gmail

**Copy thread** reads threads the way [Open in AI Agent for Gmail](https://github.com/thomasoclegg/gmail-to-agent) v1.7.6 ([openinaiagent.com](https://openinaiagent.com/)) does. Nothing is vendored, but the print-view text clean-up in `thread-text.js` (`gxHtmlToText`, `gxDropHidden`, `gxDropPageHeader`, `gxDecodeEntity`) and the way Gmail's session key is read are adapted from it.

```text
MIT License

Copyright (c) 2026 Thomas Clegg

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
