import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadIfOutdated } from './new-version';

const page = (script: string) => `<script type="module" crossorigin src="${script}"></script>`;
const NOW = 1_000_000_000;

describe('reloadIfOutdated', () => {
  const reload = vi.fn();
  const publish = (html: string, status = 200) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(html, { status }))),
    );

  beforeEach(() => {
    document.head.innerHTML = page('/assets/index-old.js');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    reload.mockReset();
    sessionStorage.clear();
    document.head.innerHTML = '';
  });

  it('reloads when a newer version was published', async () => {
    publish(page('/assets/index-new.js'));
    expect(await reloadIfOutdated(reload, NOW)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('stays when the version is the same', async () => {
    publish(page('/assets/index-old.js'));
    expect(await reloadIfOutdated(reload, NOW)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('stays when offline or when the server fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    expect(await reloadIfOutdated(reload, NOW)).toBe(false);
    publish('error', 500);
    expect(await reloadIfOutdated(reload, NOW)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('never reloads in a loop', async () => {
    publish(page('/assets/index-new.js'));
    await reloadIfOutdated(reload, NOW);
    expect(await reloadIfOutdated(reload, NOW + 5_000)).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
    expect(await reloadIfOutdated(reload, NOW + 61_000)).toBe(true);
  });
});
