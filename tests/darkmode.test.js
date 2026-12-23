const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, fakeChrome } = require('./helpers');

const VENDORED = 'vendor/gmail-auto-dark-mode/content.js';
const SCAN = 'div, span, a, li, button, img, [style*="background"]';

// The dark mode scripts with a stand-in page. `top` is the address of the tab
// when the scripts run in a frame of another site; `ancestors` and `referrer`
// are what the browser tells such a frame about the pages around it.
function frame({ hostname = 'mail.google.com', top, ancestors, referrer = '', dark = true } = {}) {
  const byId = new Map();
  const scans = [];
  const ticks = [];
  const element = () => ({ appendChild: (el) => byId.set(el.id, el) });
  const document = {
    referrer,
    head: element(),
    documentElement: element(),
    addEventListener: () => {},
    getElementById: (id) => byId.get(id) ?? null,
    createElement: () => ({ remove() { byId.delete(this.id); } }),
    querySelectorAll: (selector) => {
      scans.push(selector);
      return [];
    },
  };
  const location = { hostname, ancestorOrigins: ancestors };
  const window = { location, addEventListener: () => {}, matchMedia: () => ({ matches: dark, addEventListener: () => {} }) };
  window.top = top ? { get location() { throw new Error('cross-origin'); } } : window;
  const { context } = load(['defaults.js', 'darkmode.js', VENDORED], {
    chrome: fakeChrome(),
    window,
    document,
    location,
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: (fn) => ticks.push(fn),
    clearInterval: () => {},
  });
  return { window: context.window, scans, ticks, style: () => byId.get('auto-dark-gmail-styles') };
}

test('dark mode runs in Gmail and in the frames Gmail embeds', () => {
  assert.equal(frame().window.gxDarkModeEnabled, true);
  assert.ok(frame().style());
  for (const inside of [
    { hostname: 'calendar.google.com', top: true, ancestors: ['https://mail.google.com'] },
    { hostname: 'chat.google.com', top: true, referrer: 'https://mail.google.com/' },
  ]) {
    assert.equal(frame(inside).window.gxDarkModeEnabled, true, inside.hostname);
    assert.ok(frame(inside).style(), inside.hostname);
  }
});

test('dark mode does nothing on other Google pages or in frames of a look-alike site', () => {
  for (const outside of [
    { hostname: 'docs.google.com' },
    { hostname: 'www.google.com' },
    { hostname: 'calendar.google.com', top: true, ancestors: ['https://mail.google.evil.example'] },
    { hostname: 'calendar.google.com', top: true, ancestors: ['https://evil.example'], referrer: 'https://evil.example/?mail.google.com' },
    { hostname: 'calendar.google.com', top: true, referrer: 'https://mail.google.com.evil.example/' },
  ]) {
    const { window, style, scans } = frame(outside);
    assert.equal(window.gxDarkModeEnabled, undefined, JSON.stringify(outside));
    assert.equal(window.gxAutoDarkRefresh, undefined, JSON.stringify(outside));
    assert.equal(style(), undefined);
    assert.deepEqual(scans, []);
  }
});

test('the dark theme is for the screen only, so a printed email stays black on white', () => {
  const css = frame().style().textContent.trim();
  assert.match(css, /^@media screen \{/);
  assert.match(css, /\}$/);
});

test('each half second the page is scanned for background images once, not twice', () => {
  const { scans, ticks } = frame();
  assert.equal(ticks.length, 1);
  scans.length = 0;
  ticks[0]();
  assert.equal(scans.filter((selector) => selector === SCAN).length, 1);
});
