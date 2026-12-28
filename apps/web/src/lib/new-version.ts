/** When the page last reloaded itself, so a failing site never reloads in a loop. */
const RELOADED_AT = 'stb:reloaded-at';
const RELOAD_INTERVAL_MS = 60_000;
const TIMEOUT_MS = 8_000;

/**
 * Reloads the page if a newer version of the site was published since this tab opened: its
 * chunks no longer exist, so any part of the site not downloaded yet fails to load. The
 * address keeps the place. Resolves to `false`, without reloading, when the version is the
 * same (a bad connection, say), it cannot be checked or the page has just reloaded.
 */
export async function reloadIfOutdated(
  reload: () => void = () => window.location.reload(),
  now: number = Date.now(),
): Promise<boolean> {
  if (!(await isOutdated()) || !claimReload(now)) return false;
  reload();
  return true;
}

/** The entry script has a hash in its name: the published page names another one. */
async function isOutdated(): Promise<boolean> {
  const entry = document.querySelector('script[type="module"][src]')?.getAttribute('src');
  if (!entry) return false;
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const response = await fetch('/', { cache: 'no-store', signal });
    return response.ok && !(await response.text()).includes(entry);
  } catch {
    return false;
  }
}

function claimReload(now: number): boolean {
  try {
    if (now - Number(sessionStorage.getItem(RELOADED_AT)) < RELOAD_INTERVAL_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(now));
    return true;
  } catch {
    // Without storage there is no way to tell a loop: leave it to the button.
    return false;
  }
}
