import { vi } from 'vitest';
import type { SharePicture } from './picture';

/** A picture that draws nothing, for the tests of the dialog and the video. */
export const testPicture = (): SharePicture => ({
  title: 'Bahia',
  fileName: 'apuracao-2026-bahia',
  load: async () => undefined,
  draw: vi.fn(),
  sheet: 'Bahia',
  text: 'Bahia',
});
