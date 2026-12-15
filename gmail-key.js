// Runs in Gmail's own page world (manifest "world": "MAIN"), the only place
// Gmail's session key (ik) can be read. content.js needs it to fetch the print
// view of a thread for "Copy thread", and asks for it with a DOM event; the
// answer comes back the same way, synchronously. Nothing else crosses over.
document.addEventListener('gx-ik-request', () => {
  const globals = window.GLOBALS;
  let ik = Array.isArray(globals) ? globals[9] : null;
  if (typeof ik !== 'string' && typeof window.GM_ID_KEY === 'string') ik = window.GM_ID_KEY;
  document.dispatchEvent(new CustomEvent('gx-ik', { detail: typeof ik === 'string' ? ik : '' }));
});
