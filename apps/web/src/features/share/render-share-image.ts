import type { FinalistResult } from '../../lib/finalists';
import {
  CARD,
  drawCard,
  drawFooter,
  drawHeader,
  drawMap,
  drawNotes,
  drawPill,
  fitText,
  font,
  LAYOUTS,
  MARGIN,
  revealAt,
  roundRect,
  type FrameLayout,
} from './frame';
import { SHARE_PALETTE as P } from './palette';
import type { ShareFormat } from './picture';
import type { ShareContent } from './share-content';

/** Loaded ballot photos by candidate number; a missing one falls back to the initials. */
export type Photos = ReadonlyMap<string, HTMLImageElement>;

const CARD_HEIGHT = 474;
const AVATAR = 112;

/**
 * The content as it is `progress` (0–1) into the share video's intro: shares, votes and
 * the count rise from zero, as the numbers on the site do.
 */
export function contentAt(content: ShareContent, progress: number): ShareContent {
  if (progress >= 1) return content;
  const t = revealAt(progress);
  return {
    ...content,
    results: content.results.map((r) => ({
      ...r,
      share: r.share * t,
      votes: Math.round(r.votes * t),
    })),
    othersVotes: Math.round(content.othersVotes * t),
    counted: content.counted * t,
  };
}

/** Draws the presidential result: both finalists, the map and how many places each leads. */
export function drawShareImage(
  canvas: HTMLCanvasElement,
  content: ShareContent,
  format: ShareFormat,
  progress = 1,
  photos: Photos = new Map(),
): void {
  const layout = LAYOUTS[format];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not supported');
  const frame = contentAt(content, progress);
  const reveal = revealAt(progress);

  drawHeader(ctx, frame, layout);
  drawResultCard(ctx, frame, layout, photos);
  const top = layout.card + CARD_HEIGHT + 40;
  const size = layout.bottom - top - (content.final ? 0 : 26);
  drawMap(ctx, content.map, { x: MARGIN, y: top, width: size, height: size }, reveal);
  ctx.globalAlpha = reveal;
  drawLeadCounts(ctx, frame, layout, MARGIN + size + 54, top + size / 2);
  ctx.globalAlpha = 1;
  if (!content.final) drawProgress(ctx, frame.counted, layout);
  const { m, f } = content.i18n;
  drawFooter(
    ctx,
    layout,
    content.siteUrl,
    m.common.sectionsCounted(f.percent(frame.counted)),
    content.source,
  );
}

function drawResultCard(
  ctx: CanvasRenderingContext2D,
  content: ShareContent,
  layout: FrameLayout,
  photos: Photos,
) {
  drawCard(ctx, layout, CARD_HEIGHT);
  const top = layout.card;
  const left = CARD.x + CARD.padding;
  const right = layout.width - left;
  const columnWidth = (right - left) / 2 - 18;
  const { m, f } = content.i18n;

  content.results.forEach((r, index) => {
    const isRight = index === 1;
    const align = isRight ? 'right' : 'left';
    const x = isRight ? right : left;
    drawAvatar(ctx, r, isRight ? right - AVATAR : left, top + 40, photos.get(r.number));

    const nameX = isRight ? x - AVATAR - 22 : x + AVATAR + 22;
    const leads = r.number === content.leaderNumber;
    ctx.textAlign = align;
    ctx.fillStyle = P.text;
    fitText(ctx, r.name, 700, 40, columnWidth - AVATAR - 22);
    ctx.fillText(r.name, nameX, top + (leads ? 82 : 110));
    if (leads) {
      drawPill(ctx, content.badge, nameX, top + 100, content.winner !== undefined, align);
    }

    ctx.fillStyle = P.text;
    const share = f.percent(r.share);
    ctx.letterSpacing = '-3px';
    fitText(ctx, share, 800, 116, columnWidth);
    ctx.fillText(share, x, top + 262);
    ctx.letterSpacing = '0px';

    ctx.fillStyle = P.secondary;
    const note = `${r.party} · ${m.common.votes(r.votes, f.votes(r.votes))}`;
    fitText(ctx, note, 500, 31, columnWidth);
    ctx.fillText(note, x, top + 308);
  });

  drawSplitBar(ctx, content, left, top + 344, right - left);
  drawNotes(ctx, content.notes, layout, top + 402);
}

/** The ballot photo in a ring of the candidate's color, as on the site. */
function drawAvatar(
  ctx: CanvasRenderingContext2D,
  result: FinalistResult,
  x: number,
  y: number,
  photo: HTMLImageElement | undefined,
) {
  const center = AVATAR / 2;
  const disc = (radius: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x + center, y + center, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  disc(center, P.candidates[result.hue]);
  if (!photo) {
    ctx.fillStyle = P.onBrand;
    ctx.font = font(800, 40);
    ctx.textAlign = 'center';
    ctx.fillText(result.initials, x + center, y + center + 14);
    return;
  }
  disc(center - 6, P.card);
  disc(center - 9, P.track);
  ctx.save();
  ctx.clip();
  // Fills the circle, showing the upper part of the photo: the face.
  const size = AVATAR - 18;
  const height = (size * photo.naturalHeight) / photo.naturalWidth;
  ctx.drawImage(photo, x + 9, y + 9 - (height - size) * 0.2, size, height);
  ctx.restore();
}

/** Finalists at the ends, the other candidates in gray between them, 50% marked. */
function drawSplitBar(
  ctx: CanvasRenderingContext2D,
  content: ShareContent,
  x: number,
  y: number,
  width: number,
) {
  const [first, second] = content.results;
  const height = 32;
  ctx.fillStyle = P.track;
  roundRect(ctx, x, y, width, height, height / 2);

  const total = (first?.votes ?? 0) + content.othersVotes + (second?.votes ?? 0);
  if (first && second && total > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, height / 2);
    ctx.clip();
    const firstWidth = (first.votes / total) * width;
    const secondWidth = (second.votes / total) * width;
    ctx.fillStyle = P.candidates[first.hue];
    ctx.fillRect(x, y, firstWidth, height);
    ctx.fillStyle = P.others;
    ctx.fillRect(x + firstWidth, y, width - firstWidth - secondWidth, height);
    ctx.fillStyle = P.candidates[second.hue];
    ctx.fillRect(x + width - secondWidth, y, secondWidth, height);
    ctx.restore();
  }

  ctx.fillStyle = P.text;
  ctx.fillRect(x + width / 2 - 3, y - 10, 6, height + 20);
}

function drawLeadCounts(
  ctx: CanvasRenderingContext2D,
  content: ShareContent,
  layout: FrameLayout,
  x: number,
  middle: number,
) {
  const rowHeight = 132;
  ctx.textAlign = 'left';
  content.leadCounts.forEach((count, index) => {
    const y = middle + 40 + (index - content.leadCounts.length / 2) * rowHeight;
    ctx.fillStyle = P.secondary;
    fitText(ctx, count.label, 600, 33, layout.width - MARGIN - x);
    ctx.fillText(count.label, x, y);
    ctx.fillStyle = P.candidateText[count.hue];
    fitText(ctx, count.value, 800, 60, layout.width - MARGIN - x);
    ctx.fillText(count.value, x, y + 66);
  });
}

/** How far the count is; a finished one only says so in the footer. */
function drawProgress(ctx: CanvasRenderingContext2D, counted: number, layout: FrameLayout) {
  const width = layout.width - MARGIN * 2;
  ctx.fillStyle = P.track;
  roundRect(ctx, MARGIN, layout.bottom, width, 12, 6);
  ctx.fillStyle = P.brand;
  roundRect(ctx, MARGIN, layout.bottom, (width * counted) / 100, 12, 6);
}
