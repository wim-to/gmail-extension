// "Copy thread": Gmail's print view as plain text, without page or chrome.*
// access, so the Gmail content script and the tests can both load it. The
// print-view clean-up is adapted from Open in AI Agent for Gmail
// (openinaiagent.com, MIT).

// Text a reader cannot see (bidi controls, zero-width and tag characters,
// control characters other than newline and tab). Gmail doesn't show it, so
// the copy leaves it out too. The joiners and the emoji variation selector
// stay: without them a family emoji falls apart and Persian or Hindi words
// change spelling.
const GX_INVISIBLE = /(?![\u200C\u200D\uFE0F])[\p{Cf}\p{Cs}\p{DI}]|(?![\n\t])\p{Cc}/gu;

function gxVisibleText(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').replace(GX_INVISIBLE, '');
}

// DOMParser is blocked on Gmail (Trusted Types), so this works on the markup as
// a string and never puts it into a document.

const GX_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function gxDecodeEntity(match, dec, hex, name) {
  if (name) return GX_ENTITIES[name.toLowerCase()] ?? match;
  const code = parseInt(dec ?? hex, dec ? 10 : 16);
  const valid = code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
  return valid ? String.fromCodePoint(code) : '\uFFFD';
}

const GX_ENTITY = /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos|nbsp));/gi;

// A tag, with a > inside a quoted attribute value read as part of the value.
// A tag whose quotes don't pair up ends at its first >.
const GX_ATTRIBUTES = `(?:(?:"[^"]*"|'[^']*'|[^<>"'])*|[^<>]*)`;
const GX_TAG = new RegExp(`<(\\/?)([a-z][a-z0-9]*)\\b${GX_ATTRIBUTES}>`, 'gi');
const GX_ANY_TAG = new RegExp(`<\\/?[a-z]${GX_ATTRIBUTES}>|<![^>]*>`, 'gi');
const GX_VOID_TAG = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const GX_STYLE = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

// The inline styles senders use to hide text from the reader: preview text of
// newsletters, and instructions meant for whatever the copy is pasted into.
const GX_ZERO = String.raw`0+(?:\.0+)?(?:px|pt|em|rem|ex|%)?\s*(?:;|!|$)`;
const GX_HIDING_STYLES = [
  /display\s*:\s*none/,
  /visibility\s*:\s*(?:hidden|collapse)/,
  new RegExp(String.raw`(?:^|[;\s])opacity\s*:\s*${GX_ZERO}`),
];
const GX_NO_SIZE = new RegExp(String.raw`(?:^|[;\s])(?:max-)?(?:height|width)\s*:\s*${GX_ZERO}`);
const GX_CLIPS = /overflow(?:-[xy])?\s*:\s*hidden/;
const GX_NO_FONT_SIZE = new RegExp(String.raw`(?:^|[;\s])font-size\s*:\s*${GX_ZERO}`);
const GX_FONT_SIZE = /font-size\s*:\s*(?:&[#\w]+;)?\s*[\d.]*[1-9a-z]/i;

function gxStyleOf(tag) {
  const match = tag.match(GX_STYLE);
  return match ? (match[1] ?? match[2]).replace(GX_ENTITY, gxDecodeEntity).toLowerCase() : '';
}

function gxTagHides(tag) {
  const style = gxStyleOf(tag);
  return GX_HIDING_STYLES.some((rule) => rule.test(style)) || (GX_NO_SIZE.test(style) && GX_CLIPS.test(style));
}

// font-size:0 hides text, but newsletters also put it on the cell around their
// columns to close the gaps between them, and each column sets its own size
// again. So it only counts when nothing inside sets a size.
function gxHidesByFontSize(tag, inside) {
  return GX_NO_FONT_SIZE.test(gxStyleOf(tag)) && !GX_FONT_SIZE.test(inside);
}

// Gmail does not show what a sender hid with an inline style, so the copy
// leaves it out too. Text made unreadable in another way (white on white) is
// still copied. Each opening tag is paired with its closing tag; a hidden
// element that never closes loses only its opening tag.
function gxDropHidden(html) {
  const open = new Map();
  const ranges = [];
  for (const m of html.matchAll(GX_TAG)) {
    const name = m[2].toLowerCase();
    if (GX_VOID_TAG.test(name)) continue;
    if (!open.has(name)) open.set(name, []);
    const stack = open.get(name);
    const end = m.index + m[0].length;
    if (!m[1]) stack.push({ start: m.index, end, text: m[0], hides: gxTagHides(m[0]) });
    else if (stack.length) {
      const tag = stack.pop();
      if (tag.hides || gxHidesByFontSize(tag.text, html.slice(tag.end, m.index))) ranges.push({ start: tag.start, end });
    }
  }
  for (const stack of open.values()) ranges.push(...stack.filter((tag) => tag.hides));
  ranges.sort((a, b) => a.start - b.start);

  let out = '';
  let from = 0;
  for (const range of ranges) {
    if (range.start < from) continue;
    out += `${html.slice(from, range.start)} `;
    from = range.end;
  }
  return out + html.slice(from);
}

// The print view starts with the account line, the subject and the message
// count; they go when the markup shows where the first message starts.
function gxDropPageHeader(html) {
  const first = html.search(/<table\b[^<>]*\bclass\s*=\s*["']?message\b/i);
  const header = first > 0 ? html.slice(0, first).replace(/<[^<>]*>/g, '') : '';
  return first > 0 && header.length < 2000 ? html.slice(first) : html;
}

function gxHtmlToText(html) {
  const markup = String(html ?? '')
    .replace(/<(head|style|script|title|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  return gxDropPageHeader(gxDropHidden(markup))
    .replace(/\s+/g, ' ')
    .replace(/<br\b[^>]*>|<hr\b[^>]*>|<\/(?:p|div|tr|li|ul|ol|dt|dd|table|blockquote|pre|h[1-6])\s*>/gi, '\n')
    .replace(/<\/t[dh]\s*>/gi, ' ')
    .replace(GX_ANY_TAG, '')
    .replace(GX_ENTITY, gxDecodeEntity)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// What goes on the clipboard: the subject as the first line, then the messages.
function gxThreadText(subject, text) {
  const title = gxVisibleText(subject).replace(/\s+/g, ' ').trim();
  const body = gxVisibleText(text).trim();
  return title ? `${title}\n\n${body}` : body;
}
