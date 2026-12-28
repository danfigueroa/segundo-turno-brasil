import { loadShareFonts } from './frame';
import { drawShareImage } from './render-share-image';
import { fileSlug, type SharePicture } from './picture';
import type { ShareContent } from './share-content';
import { shareTextOf } from './share-text';

/** A photo that does not load is left out: the drawing falls back to the initials. */
async function loadPhoto(number: string): Promise<readonly [string, HTMLImageElement][]> {
  const image = new Image();
  image.src = `/candidates/${number}.jpeg`;
  try {
    await image.decode();
    return [[number, image]];
  } catch {
    return [];
  }
}

/** The presidential result, ready to share. `url` links back to the same place. */
export function presidentPicture(content: ShareContent, url: string, embed: string): SharePicture {
  const { m } = content.i18n;
  let photos: ReadonlyMap<string, HTMLImageElement> = new Map();
  return {
    title: content.title,
    fileName: `apuracao-2026-${fileSlug(content.title)}`,
    load: async () => {
      const [loaded] = await Promise.all([
        Promise.all(content.results.map((r) => loadPhoto(r.number))),
        loadShareFonts(),
      ]);
      photos = new Map(loaded.flat());
    },
    draw: (canvas, format, progress) => drawShareImage(canvas, content, format, progress, photos),
    sheet:
      content.round === 1
        ? m.share.sheetFirstRound(content.place, content.siteUrl)
        : content.final
          ? m.share.sheetFinal(content.place, content.siteUrl)
          : m.share.sheetRunoff(content.place, content.siteUrl),
    text: shareTextOf(content, url),
    embed,
  };
}
