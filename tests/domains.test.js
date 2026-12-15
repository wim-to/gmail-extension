const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers');

const { evaluate } = load(['defaults.js', 'domains.js']);
const registrable = (domain) => evaluate(`gxRegistrableDomain(${JSON.stringify(domain)})`);
const fromEmail = (email) => evaluate(`gxDomainFromEmail(${JSON.stringify(email)})`);

test('takes the domain after the last @, lowercased', () => {
  assert.equal(fromEmail('News@Mail.Acme.com'), 'mail.acme.com');
  assert.equal(fromEmail('"odd@local"@example.org'), 'example.org');
  assert.equal(fromEmail('no-at-sign'), null);
  assert.equal(fromEmail('trailing@'), null);
  assert.equal(fromEmail(''), null);
  assert.equal(fromEmail(null), null);
});

test('collapses subdomains to the main domain', () => {
  assert.equal(registrable('acme.com'), 'acme.com');
  assert.equal(registrable('mail.acme.com'), 'acme.com');
  assert.equal(registrable('a.b.c.acme.be'), 'acme.be');
  assert.equal(registrable('localhost'), 'localhost');
});

test('keeps three parts for country suffixes such as co.uk', () => {
  assert.equal(registrable('shop.example.co.uk'), 'example.co.uk');
  assert.equal(registrable('example.co.uk'), 'example.co.uk');
  assert.equal(registrable('news.example.com.au'), 'example.com.au');
});

// These used to show the bare suffix ("com.pl") as the sender's domain.
test('knows the common two-part suffixes outside the first list', () => {
  for (const suffix of ['com.pl', 'co.il', 'com.ua', 'co.id', 'com.ph', 'co.ke', 'com.ng', 'co.at', 'com.es', 'com.pt', 'co.th', 'com.co']) {
    assert.equal(registrable(`shop.example.${suffix}`), `example.${suffix}`, suffix);
    assert.equal(registrable(`example.${suffix}`), `example.${suffix}`, suffix);
  }
});

test('a suffix on its own is left alone', () => {
  assert.equal(registrable('co.uk'), 'co.uk');
});

test('the default exclusions cover the big free providers per language', () => {
  const defaults = evaluate('GX_DEFAULT_EXCLUDE_SERVICES');
  for (const domain of ['gmail.com', 'hotmail.nl', 'live.nl', 'outlook.de', 'yahoo.it', 'gmx.de', 'web.de', 'telenet.be', 'skynet.be', 'ziggo.nl', 'orange.fr', 'libero.it']) {
    assert.ok(defaults.includes(domain), domain);
  }
  assert.equal(new Set(defaults).size, defaults.length, 'no duplicates');
  for (const domain of defaults) {
    assert.match(domain, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, domain);
    // Each one must survive the collapse, or the exclusion would never match.
    assert.equal(registrable(domain), domain, domain);
  }
});
