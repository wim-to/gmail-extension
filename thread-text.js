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
const GX_ANY_TAG = new RegExp(`<\\/?[a-z]${GX_ATTRIBUTES}>|<![^<>]*>`, 'gi');
const GX_VOID_TAG = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const GX_STYLE = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

// The inline styles senders use to hide text from the reader: preview text of
// newsletters, and instructions meant for whatever the copy is pasted into.
const GX_ZERO = String.raw`(?:0*\.0+|0+(?:\.0*)?)(?:[a-z]+|%)?\s*(?:;|!|$)`;
const GX_HIDING_STYLES = [
  /(?:^|[;\s])display\s*:\s*none/,
  new RegExp(String.raw`(?:^|[;\s])opacity\s*:\s*${GX_ZERO}`),
];
const GX_NO_SIZE = new RegExp(String.raw`(?:^|[;\s])(?:max-)?(?:height|width)\s*:\s*${GX_ZERO}`);
const GX_CLIPS = /(?:^|[;\s])overflow(?:-[xy])?\s*:\s*hidden/;
const GX_INVISIBLE_STYLE = /(?:^|[;\s])visibility\s*:\s*(?:hidden|collapse)/;
const GX_VISIBLE_AGAIN = /visibility\s*:\s*visible/i;
const GX_NO_FONT_SIZE = new RegExp(String.raw`(?:^|[;\s])font-size\s*:\s*${GX_ZERO}`);
const GX_HAS_ELEMENT = /<[a-z]/i;

function gxStyleOf(tag) {
  const match = tag.match(GX_STYLE);
  return match ? (match[1] ?? match[2]).replace(GX_ENTITY, gxDecodeEntity).toLowerCase() : '';
}

// Hidden whatever is inside it.
function gxTagHides(style) {
  return GX_HIDING_STYLES.some((rule) => rule.test(style)) || (GX_NO_SIZE.test(style) && GX_CLIPS.test(style));
}

// Hidden unless something inside undoes it, so these rules err towards keeping
// text. font-size:0 is also what newsletters put on the cell around their
// columns to close the gaps, with each column sized again in its own way; it
// only counts on an element that holds nothing but text.
function gxTagMayHide(style) {
  return (GX_INVISIBLE_STYLE.test(style) && 'visibility') || (GX_NO_FONT_SIZE.test(style) && 'font-size') || '';
}

function gxStaysHidden(rule, inside) {
  return rule === 'visibility' ? !GX_VISIBLE_AGAIN.test(inside) : !GX_HAS_ELEMENT.test(inside);
}

// Gmail does not show what a sender hid with an inline style, so the copy
// leaves it out too. Text made unreadable in another way (white on white) is
// still copied. Each opening tag is paired with its closing tag; a hidden
// element that never closes loses only its opening tag.
function gxDropHidden(html) {
  const open = new Map();
  const ranges = [];
  let undecided = '';
  for (const m of html.matchAll(GX_TAG)) {
    const name = m[2].toLowerCase();
    if (GX_VOID_TAG.test(name)) continue;
    if (!open.has(name)) open.set(name, []);
    const stack = open.get(name);
    const end = m.index + m[0].length;
    if (!m[1]) {
      const style = gxStyleOf(m[0]);
      // Inside an element that is already being looked at, the outer one decides.
      const mayHide = undecided ? '' : gxTagMayHide(style);
      if (mayHide) undecided = name;
      stack.push({ start: m.index, end, hides: gxTagHides(style), mayHide });
    } else if (stack.length) {
      const tag = stack.pop();
      if (tag.mayHide) undecided = '';
      const hidden = tag.hides || (tag.mayHide && gxStaysHidden(tag.mayHide, html.slice(tag.end, m.index)));
      if (hidden) ranges.push({ start: tag.start, end });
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

// Comments and the elements whose content is not text of the page. One pass
// with plain searches: a pattern that looks for each closing tag from each
// opening tag takes seconds on markup that opens thousands and closes none.
const GX_BLOCK_START = /<(head|style|script|title|noscript)\b[^<>]*>|<!--/gi;

function gxDropBlocks(html) {
  const lower = html.toLowerCase();
  const neverCloses = new Set();
  let out = '';
  let from = 0;
  GX_BLOCK_START.lastIndex = 0;
  for (let m; (m = GX_BLOCK_START.exec(html)); ) {
    const name = m[1]?.toLowerCase() ?? '';
    if (neverCloses.has(name)) continue;
    const bodyStart = m.index + m[0].length;
    const close = name ? lower.indexOf(`</${name}`, bodyStart) : html.indexOf('-->', bodyStart);
    const end = close < 0 ? -1 : name ? html.indexOf('>', close) + 1 : close + 3;
    if (end <= 0) {
      neverCloses.add(name);
      continue;
    }
    out += `${html.slice(from, m.index)} `;
    from = end;
    GX_BLOCK_START.lastIndex = end;
  }
  return out + html.slice(from);
}

function gxHtmlToText(html) {
  return gxDropPageHeader(gxDropHidden(gxDropBlocks(String(html ?? ''))))
    .replace(/\s+/g, ' ')
    .replace(/<br\b[^<>]*>|<hr\b[^<>]*>|<\/(?:p|div|tr|li|ul|ol|dt|dd|table|blockquote|pre|h[1-6])\s*>/gi, '\n')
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
