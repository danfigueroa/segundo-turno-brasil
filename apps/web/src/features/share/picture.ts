export type ShareFormat = 'story' | 'feed';

/** Stories: 1080×1920 (9:16). Feed: 1080×1350 (4:5). */
export const SIZES: Readonly<
  Record<ShareFormat, { readonly width: number; readonly height: number }>
> = {
  story: { width: 1080, height: 1920 },
  feed: { width: 1080, height: 1350 },
};

/**
 * What the share dialog and the video need from any page: a drawing and its texts. Each
 * page builds its own, so the dialog knows nothing about offices or candidates.
 */
export interface SharePicture {
  /** The place on screen: "Bahia". */
  readonly title: string;
  /** Name of the downloaded files, without the extension: `apuracao-2026-bahia`. */
  readonly fileName: string;
  /** Loads what the drawing uses (fonts, photos). Resolves even if a photo is missing. */
  readonly load: () => Promise<void>;
  /**
   * Draws on a canvas of the format's size. Below 1, `progress` draws a frame of the video
   * intro: numbers counting up and the map fading in.
   */
  readonly draw: (canvas: HTMLCanvasElement, format: ShareFormat, progress?: number) => void;
  /** Text of the native share sheet. */
  readonly sheet: string;
  /** The result as text, for WhatsApp. */
  readonly text: string;
  /** The `<iframe>` of this result, on the pages that can be embedded. */
  readonly embed?: string | undefined;
}

/** Draws the picture into a new canvas. */
export function renderPicture(picture: SharePicture, format: ShareFormat): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, SIZES[format]);
  picture.draw(canvas, format);
  return canvas;
}

/** "São Paulo" → "sao-paulo", for file names. Scripts without accents are kept as is. */
export function fileSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}
