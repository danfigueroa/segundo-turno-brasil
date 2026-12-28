import type { I18n } from '../../i18n/i18n';
import { SHARE_PALETTE as P } from './palette';
import { SIZES, type ShareFormat } from './picture';

/** Drawing shared by every share image: the brand band, the white card, the map, the footer. */

export interface FrameLayout {
  readonly width: number;
  readonly height: number;
  /** Bottom of the green header band. */
  readonly band: number;
  /** The flag rhombus in the band's corner: center height and half-diagonal. */
  readonly rhombus: { readonly y: number; readonly radius: number };
  readonly brand: number;
  /** Baselines. */
  readonly title: number;
  readonly subtitle: number;
  /** Top of the white result card. */
  readonly card: number;
  /** Where the map ends. */
  readonly bottom: number;
  /** Baselines of the source line and of the site's address. */
  readonly source: number;
  readonly url: number;
}

/**
 * Nothing essential goes in the top and bottom ~250px of a Story, which the Instagram UI
 * covers: there only the green band and the flag stripe.
 */
export const LAYOUTS: Readonly<Record<ShareFormat, FrameLayout>> = {
  story: {
    ...SIZES.story,
    band: 700,
    rhombus: { y: 120, radius: 250 },
    brand: 262,
    title: 474,
    subtitle: 536,
    card: 590,
    bottom: 1560,
    source: 1614,
    url: 1666,
  },
  feed: {
    ...SIZES.feed,
    band: 440,
    rhombus: { y: 0, radius: 144 },
    brand: 56,
    title: 240,
    subtitle: 300,
    card: 346,
    bottom: 1200,
    source: 1250,
    url: 1304,
  },
};

export const MARGIN = 66;
export const CARD = { x: 42, padding: 48, radius: 54 } as const;

/** As on the site, with the system's Japanese gothic for Japanese. */
const FAMILY =
  '"Schibsted Grotesk Variable", "Helvetica Neue", Helvetica, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", Meiryo, "Noto Sans JP", sans-serif';

/** The canvas only uses web fonts that are already loaded: load them before drawing. */
export async function loadShareFonts(): Promise<void> {
  await Promise.all(
    [500, 600, 700, 800].map((weight) =>
      document.fonts?.load(`${weight} 40px "Schibsted Grotesk Variable"`),
    ),
  );
}

export function font(weight: number, size: number): string {
  return `${weight} ${size}px ${FAMILY}`;
}

/** How far the numbers and the colors are at `progress` (0–1) into the video intro. */
export const revealAt = (progress: number): number =>
  1 - (1 - Math.min(1, Math.max(0, progress))) ** 3;

/** Shrinks the font until the text fits the width. */
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  maxWidth: number,
): void {
  let current = size;
  ctx.font = font(weight, current);
  while (ctx.measureText(text).width > maxWidth && current > 12) {
    current -= 2;
    ctx.font = font(weight, current);
  }
}

/** Breaks a text into lines that fit the width with the current font. */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  // Japanese has no spaces: it breaks anywhere.
  const words = text.includes(' ') ? text.split(/(?<= )/) : [...text];
  let line = '';
  for (const word of words) {
    if (line && ctx.measureText((line + word).trimEnd()).width > maxWidth) {
      lines.push(line.trimEnd());
      line = '';
    }
    line += word;
  }
  return line ? [...lines, line] : lines;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  if (width <= 0) return;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.min(radius, width / 2));
  ctx.fill();
}

const PILL = { height: 44, size: 26, padding: 18 } as const;

/** A tag as on the site, green for who won. `x` is its left edge; returns its width. */
export function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  won: boolean,
  align: 'left' | 'right' = 'left',
): number {
  ctx.save();
  ctx.font = font(700, PILL.size);
  const width = ctx.measureText(text).width + PILL.padding * 2;
  const left = align === 'left' ? x : x - width;
  ctx.fillStyle = won ? P.brand : P.pill;
  roundRect(ctx, left, y, width, PILL.height, PILL.height / 2);
  ctx.fillStyle = won ? P.onBrand : P.text;
  ctx.textAlign = 'left';
  ctx.fillText(text, left + PILL.padding, y + 31);
  ctx.restore();
  return width;
}

export function pillWidth(ctx: CanvasRenderingContext2D, text: string): number {
  ctx.save();
  ctx.font = font(700, PILL.size);
  const { width } = ctx.measureText(text);
  ctx.restore();
  return width + PILL.padding * 2;
}

function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const unit = size / 34;
  ctx.fillStyle = P.onBrand;
  roundRect(ctx, x, y, size, size, 9 * unit);
  ctx.fillStyle = P.yellow;
  ctx.beginPath();
  ctx.moveTo(x + 17 * unit, y + 5 * unit);
  ctx.lineTo(x + 30 * unit, y + 17 * unit);
  ctx.lineTo(x + 17 * unit, y + 29 * unit);
  ctx.lineTo(x + 4 * unit, y + 17 * unit);
  ctx.fill();
  ctx.fillStyle = P.brand;
  ctx.beginPath();
  ctx.arc(x + 17 * unit, y + 17 * unit, 6 * unit, 0, Math.PI * 2);
  ctx.fill();
}

export interface FrameContent {
  readonly i18n: I18n;
  /** The place, as the title of the result card on the site. */
  readonly title: string;
  /** Office, year, round. */
  readonly subtitle: string;
  readonly siteUrl: string;
}

/** The background, the brand and the title. */
export function drawHeader(
  ctx: CanvasRenderingContext2D,
  { i18n, title, subtitle }: FrameContent,
  layout: FrameLayout,
): void {
  ctx.fillStyle = P.background;
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.fillStyle = P.brand;
  ctx.fillRect(0, 0, layout.width, layout.band);

  // The flag's rhombus and globe, cropped by the edges and clear of the texts.
  const { y, radius } = layout.rhombus;
  const cx = layout.width - radius * 0.35;
  ctx.fillStyle = P.yellow;
  ctx.beginPath();
  ctx.moveTo(cx, y - radius);
  ctx.lineTo(cx + radius, y);
  ctx.lineTo(cx, y + radius);
  ctx.lineTo(cx - radius, y);
  ctx.fill();
  ctx.fillStyle = P.onBrand;
  ctx.beginPath();
  ctx.arc(cx, y, radius * 0.43, 0, Math.PI * 2);
  ctx.fill();

  drawLogo(ctx, MARGIN, layout.brand, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = P.onBrand;
  ctx.font = font(800, 39);
  ctx.fillText(i18n.m.site.name, MARGIN + 88, layout.brand + 47);

  const width = layout.width - MARGIN * 2;
  ctx.letterSpacing = '-3px';
  fitText(ctx, title, 800, 124, width);
  ctx.fillText(title, MARGIN - 4, layout.title);
  ctx.letterSpacing = '0px';
  fitText(ctx, subtitle, 600, 36, width);
  ctx.fillText(subtitle, MARGIN, layout.subtitle);
}

/** The white card, with the soft shadow that lifts it over the band. */
export function drawCard(ctx: CanvasRenderingContext2D, layout: FrameLayout, height: number): void {
  ctx.save();
  ctx.shadowColor = 'rgba(15, 26, 20, 0.12)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = P.card;
  roundRect(ctx, CARD.x, layout.card, layout.width - CARD.x * 2, height, CARD.radius);
  ctx.restore();
}

/** Up to two short facts at the bottom of the card, under a hairline. */
export function drawNotes(
  ctx: CanvasRenderingContext2D,
  notes: readonly string[],
  layout: FrameLayout,
  y: number,
): void {
  const left = CARD.x + CARD.padding;
  const right = layout.width - left;
  ctx.fillStyle = P.track;
  ctx.fillRect(left, y, right - left, 2);
  ctx.fillStyle = P.secondary;
  const [first = '', second = ''] = notes;
  let size = 30;
  ctx.font = font(600, size);
  const width = () => ctx.measureText(first).width + ctx.measureText(second).width;
  while (width() + 30 > right - left && size > 18) ctx.font = font(600, (size -= 1));
  ctx.textAlign = 'left';
  ctx.fillText(first, left, y + 50);
  ctx.textAlign = 'right';
  ctx.fillText(second, right, y + 50);
}

/** An area of a map: one color, or two halves that meet at `split`. */
export interface MapArea {
  readonly d: string;
  readonly fill: string;
  readonly second?: { readonly fill: string; readonly at: readonly number[] } | undefined;
  readonly alpha?: number | undefined;
}

export interface PictureMap {
  readonly viewBox: string;
  readonly areas: readonly MapArea[];
  /** Path of the selected area, outlined. */
  readonly selected?: string | undefined;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Draws the map centered in the box. `reveal` (0–1) fades the colors in. */
export function drawMap(
  ctx: CanvasRenderingContext2D,
  map: PictureMap,
  box: Box,
  reveal: number,
): void {
  const [minX = 0, minY = 0, width = 1000, height = 1000] = map.viewBox.split(' ').map(Number);
  const scale = Math.min(box.width / width, box.height / height);
  ctx.save();
  ctx.translate(box.x + (box.width - width * scale) / 2, box.y + (box.height - height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = P.mapStroke;
  ctx.lineWidth = (map.areas.length > 60 ? 1 : 2) / scale;
  for (const area of map.areas) {
    const path = new Path2D(area.d);
    const alpha = area.alpha ?? 1;
    if (reveal < 1) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = P.mapEmpty;
      ctx.fill(path);
    }
    ctx.globalAlpha = alpha * reveal;
    ctx.fillStyle = area.second ? halves(ctx, area.fill, area.second) : area.fill;
    ctx.fill(path);
    ctx.globalAlpha = alpha;
    ctx.stroke(path);
  }
  if (map.selected) {
    // A white halo under a thin line: a small city stays visible inside its outline.
    const path = new Path2D(map.selected);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 7 / scale;
    ctx.stroke(path);
    ctx.lineWidth = 3 / scale;
    ctx.strokeStyle = P.text;
    ctx.stroke(path);
  }
  ctx.restore();
}

function halves(
  ctx: CanvasRenderingContext2D,
  first: string,
  { fill, at: [x = 0, y = 0] }: NonNullable<MapArea['second']>,
): CanvasGradient {
  const gradient = ctx.createLinearGradient(x - 10, y - 6, x + 10, y + 6);
  gradient.addColorStop(0.5, first);
  gradient.addColorStop(0.5, fill);
  return gradient;
}

/** Where the data comes from, the site's address and the flag stripe. */
export function drawFooter(
  ctx: CanvasRenderingContext2D,
  layout: FrameLayout,
  siteUrl: string,
  left: string,
  right = '',
): void {
  const width = layout.width - MARGIN * 2;
  // Side by side: smaller in languages where both do not fit at full size.
  let size = 29;
  ctx.font = font(600, size);
  const both = () => ctx.measureText(left).width + ctx.measureText(right).width;
  while (both() + 24 > width && size > 20) ctx.font = font(600, (size -= 1));
  ctx.fillStyle = P.secondary;
  ctx.textAlign = 'left';
  ctx.fillText(left, MARGIN, layout.source);
  ctx.textAlign = 'right';
  ctx.fillText(right, layout.width - MARGIN, layout.source);
  ctx.textAlign = 'left';
  ctx.fillStyle = P.text;
  ctx.font = font(800, 38);
  ctx.fillText(siteUrl, MARGIN, layout.url);

  // Green and yellow, 3:1, as at the top of the site.
  ctx.fillStyle = P.brand;
  ctx.fillRect(0, layout.height - 18, layout.width * 0.75, 18);
  ctx.fillStyle = P.yellow;
  ctx.fillRect(layout.width * 0.75, layout.height - 18, layout.width * 0.25, 18);
}
