/** Preview stays uncached for development. Call only in a production build. */
export async function registerOffline({ base = '/', nav = globalThis.navigator,
  secure = globalThis.isSecureContext } = {}) {
  try {
    if (secure === false || typeof nav?.serviceWorker?.register !== 'function') return false;
    await nav.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
    return true;
  } catch {
    // Private mode, embedded previews and policy restrictions must not block play.
    return false;
  }
}
