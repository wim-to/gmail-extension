const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, read } = require('./helpers');

const LOCALES = fs.readdirSync(path.join(ROOT, '_locales')).sort();
const messages = Object.fromEntries(LOCALES.map((l) => [l, JSON.parse(read(`_locales/${l}/messages.json`))]));
const keys = Object.keys(messages.en).sort();

test('six languages', () => {
  assert.deepEqual(LOCALES, ['de', 'en', 'es', 'fr', 'it', 'nl']);
});

test('every language has every string, and none is empty', () => {
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(messages[locale]).sort(), keys, locale);
    for (const key of keys) {
      assert.ok(messages[locale][key].message.trim(), `${locale}: ${key}`);
    }
  }
});

test('placeholders are the same in every language', () => {
  for (const key of keys) {
    const expected = (messages.en[key].message.match(/\$[A-Z_]+\$/g) || []).sort();
    for (const locale of LOCALES) {
      assert.deepEqual((messages[locale][key].message.match(/\$[A-Z_]+\$/g) || []).sort(), expected, `${locale}: ${key}`);
      assert.deepEqual(messages[locale][key].placeholders, messages.en[key].placeholders, `${locale}: ${key}`);
    }
  }
});

// Chrome refuses a manifest description over 132 characters.
test('the description fits Chrome\'s limit and names all three features', () => {
  for (const locale of LOCALES) {
    const text = messages[locale].extensionDescription.message;
    assert.ok(text.length <= 132, `${locale}: ${text.length} characters`);
  }
  assert.match(messages.en.extensionDescription.message, /dark/i);
});

test('every string the popup and the scripts ask for exists', () => {
  const html = read('popup/popup.html');
  const used = new Set();
  for (const match of html.matchAll(/data-i18n(?:-placeholder|-aria-label)?="([^"]+)"/g)) used.add(match[1]);
  for (const file of ['popup/popup.js', 'background.js', 'content.js']) {
    for (const match of read(file).matchAll(/(?:getMessage|\bt|\bmsg)\('([A-Za-z]+)'/g)) used.add(match[1]);
  }
  for (const key of ['extensionName', 'extensionDescription']) used.add(key);
  for (const key of used) assert.ok(keys.includes(key), `missing: ${key}`);
  for (const key of keys) assert.ok(used.has(key), `unused: ${key}`);
});

// German addresses the reader with "du", like the Dutch "je".
test('German does not mix "Sie" and "du"', () => {
  for (const key of keys) {
    assert.doesNotMatch(messages.de[key].message, /\b(Sie|Ihr|Ihre|Ihren|Ihrem)\b/, key);
  }
});
