// Loads the extension's plain scripts into a sandbox, the way Chrome loads them
// into one shared scope, with stand-ins for the browser objects they touch.
// No dependencies: run with `node --test tests/`.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function event() {
  const listeners = [];
  return {
    addListener: (fn) => listeners.push(fn),
    listeners,
  };
}

// A storage area stand-in that answers both callbacks and promises, as Chrome's does.
function fakeArea(stored) {
  return {
    get: (defaults, cb) => {
      const values = { ...defaults, ...stored };
      if (cb) return cb(values);
      return Promise.resolve(values);
    },
    set: (values, cb) => {
      Object.assign(stored, values);
      if (cb) return cb();
      return Promise.resolve();
    },
  };
}

// A chrome.* stand-in. `stored` is what chrome.storage.sync holds, `session`
// what chrome.storage.session holds. `menus` lists the context menu items.
function fakeChrome(stored = {}, session = {}) {
  const menus = [];
  return {
    i18n: { getMessage: () => '', getUILanguage: () => 'en' },
    runtime: {
      id: 'gx-test',
      onInstalled: event(),
      onStartup: event(),
      onMessage: event(),
      lastError: undefined,
      sendMessage: async () => undefined,
    },
    storage: { onChanged: event(), sync: fakeArea(stored), session: fakeArea(session) },
    contextMenus: {
      menus,
      onClicked: event(),
      removeAll: (cb) => {
        menus.length = 0;
        if (cb) return cb();
        return Promise.resolve();
      },
      create: (properties, cb) => {
        menus.push({ ...properties });
        if (cb) cb();
      },
      update: (id, changes, cb) => {
        const item = menus.find((m) => m.id === id);
        if (item) Object.assign(item, changes);
        if (cb) cb();
      },
    },
    action: { setBadgeText: () => {}, setBadgeBackgroundColor: () => {}, setTitle: () => {} },
    tabs: { sendMessage: async () => undefined, create: async () => ({}), update: async () => ({}) },
  };
}

// Runs the given files in one context and returns it. `evaluate` reads a
// top-level `const` or calls a function by source text.
function load(files, globals = {}) {
  const context = vm.createContext({ console, setTimeout, clearTimeout, URL, Intl, ...globals });
  context.importScripts = (...names) => names.forEach((name) => vm.runInContext(read(name), context, { filename: name }));
  for (const file of files) vm.runInContext(read(file), context, { filename: file });
  return {
    context,
    evaluate: (source) => vm.runInContext(source, context),
  };
}

module.exports = { ROOT, read, load, fakeChrome };
