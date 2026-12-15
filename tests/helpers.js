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

// A chrome.* stand-in. `stored` is what chrome.storage.sync holds.
function fakeChrome(stored = {}) {
  return {
    i18n: { getMessage: () => '', getUILanguage: () => 'en' },
    runtime: { onInstalled: event(), onStartup: event(), onMessage: event(), lastError: undefined },
    storage: {
      onChanged: event(),
      sync: {
        get: (defaults, cb) => cb({ ...defaults, ...stored }),
        set: (values, cb) => {
          Object.assign(stored, values);
          if (cb) cb();
        },
      },
    },
    contextMenus: { onClicked: event(), removeAll: (cb) => cb && cb(), create: () => {} },
    action: { setBadgeText: () => {}, setBadgeBackgroundColor: () => {}, setTitle: () => {} },
    tabs: { sendMessage: async () => undefined },
  };
}

// Runs the given files in one context and returns it. `evaluate` reads a
// top-level `const` or calls a function by source text.
function load(files, globals = {}) {
  const context = vm.createContext({ console, setTimeout, clearTimeout, URL, ...globals });
  context.importScripts = (...names) => names.forEach((name) => vm.runInContext(read(name), context, { filename: name }));
  for (const file of files) vm.runInContext(read(file), context, { filename: file });
  return {
    context,
    evaluate: (source) => vm.runInContext(source, context),
  };
}

module.exports = { ROOT, read, load, fakeChrome };
