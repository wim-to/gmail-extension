// Domain helpers for the sender labels. Plain functions with no page access, so
// they can be tested on their own (tests/domains.test.js). Loaded in Gmail just
// before favicon.js and in the popup before popup.js, which share this scope.

// Second-level public suffixes where the registrable domain is the last three
// labels (yahoo.co.uk), not the last two. A hand-kept list of the common ones
// instead of the full Public Suffix List (docs/decisions.md); a suffix missing
// here shows one label too few ("com.xx" instead of "example.com.xx").
const GX_MULTI_PART_SUFFIXES = new Set([
  // United Kingdom
  'co.uk', 'org.uk', 'me.uk', 'ltd.uk', 'plc.uk', 'net.uk', 'sch.uk', 'ac.uk', 'gov.uk', 'nhs.uk', 'police.uk',
  // Rest of Europe
  'co.at', 'or.at', 'com.es', 'org.es', 'com.pt', 'com.gr', 'com.cy', 'com.mt', 'com.ro',
  'com.pl', 'net.pl', 'org.pl', 'edu.pl', 'com.ua', 'com.tr', 'org.tr', 'edu.tr', 'gov.tr',
  // Middle East and Africa
  'co.il', 'org.il', 'ac.il', 'gov.il', 'com.eg', 'com.sa', 'co.za', 'org.za', 'ac.za', 'gov.za',
  'co.ke', 'com.ng',
  // Asia and Oceania
  'co.jp', 'or.jp', 'ne.jp', 'ac.jp', 'go.jp',
  'co.kr', 'or.kr', 'ac.kr', 'go.kr',
  'com.cn', 'net.cn', 'org.cn', 'edu.cn', 'gov.cn',
  'com.hk', 'org.hk', 'edu.hk', 'gov.hk', 'net.hk',
  'com.tw', 'org.tw', 'edu.tw', 'gov.tw', 'net.tw',
  'com.sg', 'org.sg', 'edu.sg', 'gov.sg', 'net.sg',
  'com.my', 'org.my', 'edu.my', 'gov.my', 'net.my',
  'co.in', 'net.in', 'org.in', 'ac.in', 'edu.in', 'gov.in',
  'co.id', 'co.th', 'com.ph', 'com.vn', 'com.pk',
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'id.au', 'asn.au',
  'co.nz', 'net.nz', 'org.nz', 'ac.nz', 'govt.nz',
  // Americas
  'com.br', 'net.br', 'org.br', 'edu.br', 'gov.br',
  'com.mx', 'org.mx', 'edu.mx', 'gob.mx',
  'com.ar', 'org.ar', 'edu.ar', 'gob.ar',
  'com.co', 'com.pe', 'com.ve', 'com.ec', 'com.uy', 'com.py', 'com.bo', 'com.do', 'com.gt', 'com.pa',
]);

// The part after the last "@", lowercased, or null when there is none.
function gxDomainFromEmail(email) {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  if (at === -1) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain || null;
}

// Collapse a subdomain to its registrable ("main") domain, so a sender at
// mail.example.com is shown and looked up as example.com.
function gxRegistrableDomain(domain) {
  const parts = domain.split('.');
  if (parts.length <= 2) return domain;
  const lastTwo = parts.slice(-2).join('.');
  if (GX_MULTI_PART_SUFFIXES.has(lastTwo)) return parts.slice(-3).join('.');
  return lastTwo;
}

// The domains in a text: bare ones, pasted addresses and pasted links, without
// duplicates. "www." goes, because nobody sends mail from there.
function gxDomainList(text) {
  const domains = text
    .split(/[\n,;\s]+/)
    .map((entry) =>
      entry
        .toLowerCase()
        .replace(/^[a-z]+:\/\//, '')
        // Path and query go first: an "@" further on (…?u=a@b.com) is not the host.
        .replace(/[/?#].*$/, '')
        .replace(/^.*@/, '')
        .replace(/:.*$/, '')
        .replace(/\.$/, '')
        .replace(/^www\.(?=.+\.)/, '')
    )
    .filter(Boolean);
  return [...new Set(domains)];
}

// Whether the domain, or one it belongs to, is in the set.
function gxIsExcluded(domain, excluded) {
  const parts = domain.split('.');
  return parts.some((_, i) => excluded.has(parts.slice(i).join('.')));
}
