// Shared constants. Loaded by the content scripts, the popup and the service
// worker so storage keys and defaults live in exactly one place.
const GX_STORAGE_KEYS = {
  services: 'favicon_exclude_services',
  custom: 'favicon_exclude_custom',
  enablePermalink: 'enable_permalink',
  enableSenderLabel: 'enable_sender_label',
  darkMode: 'dark_mode',
  enableCopyThread: 'enable_copy_thread',
};

// Feature toggles default to on, so existing users keep their features.
const GX_DEFAULT_ENABLED = {
  [GX_STORAGE_KEYS.enablePermalink]: true,
  [GX_STORAGE_KEYS.enableSenderLabel]: true,
  [GX_STORAGE_KEYS.enableCopyThread]: true,
};

// Dark mode: 'auto' follows the device's light/dark setting, 'off' leaves
// Gmail as it is.
const GX_DEFAULT_DARK_MODE = 'auto';

// Version 1.3 stored 'system' or 'dark'; both now mean 'auto'.
function gxNormaliseDarkMode(value) {
  return value === 'off' ? 'off' : 'auto';
}

// Common free/shared email providers and internet providers' mailboxes. Their
// favicon is the provider's, not the sender's, so showing it would be
// misleading. Excluded by default; the user edits the list in the popup.
const GX_DEFAULT_EXCLUDE_SERVICES = [
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'hotmail.be',
  'hotmail.nl',
  'hotmail.fr',
  'hotmail.de',
  'hotmail.es',
  'hotmail.it',
  'hotmail.co.uk',
  'outlook.com',
  'outlook.be',
  'outlook.fr',
  'outlook.de',
  'outlook.es',
  'outlook.it',
  'live.com',
  'live.be',
  'live.nl',
  'live.fr',
  'live.de',
  'live.it',
  'live.co.uk',
  'msn.com',
  'yahoo.com',
  'yahoo.be',
  'yahoo.fr',
  'yahoo.de',
  'yahoo.es',
  'yahoo.it',
  'yahoo.co.uk',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'protonmail.com',
  'proton.me',
  'pm.me',
  'tutanota.com',
  'zoho.com',
  'mail.com',
  'gmx.com',
  'gmx.net',
  'gmx.de',
  'gmx.at',
  'gmx.ch',
  'web.de',
  't-online.de',
  'telenet.be',
  'skynet.be',
  'proximus.be',
  'ziggo.nl',
  'kpnmail.nl',
  'orange.fr',
  'wanadoo.fr',
  'free.fr',
  'sfr.fr',
  'laposte.net',
  'libero.it',
  'virgilio.it',
  'tiscali.it',
];
