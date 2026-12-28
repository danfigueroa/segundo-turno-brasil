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
  pillWidth,
  revealAt,
  roundRect,
  wrapText,
  type Box,
  type FrameLayout,
} from './frame';
import type { OfficeContent, OfficeRow } from './office-content';
import { SHARE_PALETTE as P } from './palette';
import type { ShareFormat } from './picture';

/** The content `progress` (0–1) into the video intro, with the numbers on their way up. */
export function officeContentAt(content: OfficeContent, progress: number): OfficeContent {
  if (progress >= 1) return content;
  const t = revealAt(progress);
  return {
    ...content,
    rows: content.rows.map((r) => ({
      ...r,
      share: r.share === undefined ? undefined : r.share * t,
      seats: r.seats === undefined ? undefined : Math.round(r.seats * t),
      votes: Math.round(r.votes * t),
      bar: r.bar * t,
    })),
  };
}

/** Draws the result of an office: candidates or parties, the map and its colors. */
export function drawOfficeImage(
  canvas: HTMLCanvasElement,
  content: OfficeContent,
  format: ShareFormat,
  progress = 1,
): void {
  const layout = LAYOUTS[format];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not supported');
  const frame = officeContentAt(content, progress);
  const reveal = revealAt(progress);

  drawHeader(ctx, frame, layout);
  const cardBottom = drawRows(ctx, frame, layout, format);
  const top = cardBottom + 40;
  const size = layout.bottom - top;
  if (content.map) {
    const box = { x: MARGIN, y: top, width: Math.min(size, 460), height: size };
    drawMap(ctx, content.map, box, reveal);
    ctx.globalAlpha = reveal;
    drawLegend(ctx, content, {
      x: MARGIN + box.width + 50,
      y: top,
      width: layout.width - MARGIN * 2 - box.width - 50,
      height: size,
    });
    ctx.globalAlpha = 1;
  }
  drawFooter(ctx, layout, content.siteUrl, content.source);
}

/** The card with one row per candidate or party; returns its bottom. */
function drawRows(
  ctx: CanvasRenderingContext2D,
  content: OfficeContent,
  layout: FrameLayout,
  format: ShareFormat,
): number {
  const heading = content.heading ? 50 : 0;
  const count = Math.max(content.rows.length, 1);
  // Two candidates of a runoff get larger rows than a list of four parties.
  const row = Math.min(format === 'story' ? 168 : 140, (format === 'story' ? 480 : 432) / count);
  const height = 36 + heading + row * count + 78;
  drawCard(ctx, layout, height);

  const left = CARD.x + CARD.padding;
  const right = layout.width - left;
  if (content.heading) {
    ctx.textAlign = 'left';
    ctx.fillStyle = P.secondary;
    ctx.font = font(600, 30);
    ctx.fillText(content.heading, left, layout.card + 66);
  }
  content.rows.forEach((r, i) => {
    drawRow(ctx, content, r, layout.card + 36 + heading + i * row, left, right, row / 120);
  });
  drawNotes(ctx, content.notes, layout, layout.card + height - 76);
  return layout.card + height;
}

function drawRow(
  ctx: CanvasRenderingContext2D,
  { i18n: { m, f } }: OfficeContent,
  row: OfficeRow,
  top: number,
  left: number,
  right: number,
  scale: number,
) {
  const votes = m.common.votes(row.votes, f.votes(row.votes));
  const share = row.share === undefined ? '—' : f.percent(row.share);
  const value =
    row.seats === undefined ? share : m.elections.elected(row.seats, f.votes(row.seats));
  const baseline = top + 44 * scale;

  ctx.textAlign = 'right';
  ctx.fillStyle = P.text;
  ctx.font = font(800, 46 * scale);
  ctx.fillText(value, right, baseline);
  const valueWidth = ctx.measureText(value).width;

  // The name keeps the room the value and its own tag leave.
  const tag = row.tag ? pillWidth(ctx, row.tag) + 16 : 0;
  const room = right - left - valueWidth - 30 - tag;
  ctx.textAlign = 'left';
  fitText(ctx, row.name, 700, 38 * scale, room);
  ctx.fillText(row.name, left, baseline);
  const nameWidth = ctx.measureText(row.name).width;
  if (row.tag) drawPill(ctx, row.tag, left + nameWidth + 16, baseline - 35, row.won);

  const barTop = top + 60 * scale;
  const barHeight = 14 * scale;
  ctx.fillStyle = P.track;
  roundRect(ctx, left, barTop, right - left, barHeight, barHeight / 2);
  ctx.fillStyle = row.color;
  roundRect(ctx, left, barTop, (right - left) * row.bar, barHeight, barHeight / 2);

  ctx.fillStyle = P.secondary;
  ctx.font = font(500, 27 * Math.min(scale, 1.15));
  const note = [row.party, row.seats === undefined ? undefined : share, votes];
  ctx.fillText(note.filter(Boolean).join(' · '), left, top + 104 * scale);
}

/** What the colors mean: the map's title and the parties with most places. */
function drawLegend(ctx: CanvasRenderingContext2D, content: OfficeContent, box: Box) {
  ctx.font = font(700, 32);
  const title = wrapText(ctx, content.mapTitle, box.width);
  const lineHeight = 40;
  const rowHeight = 50;
  const room = Math.floor((box.height - title.length * lineHeight - 16) / rowHeight);
  const entries = content.legend.slice(0, Math.max(0, room));
  const height = title.length * lineHeight + 16 + entries.length * rowHeight;
  const top = box.y + (box.height - height) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = P.text;
  title.forEach((line, i) => ctx.fillText(line, box.x, top + 30 + i * lineHeight));

  entries.forEach(({ name, color, count }, i) => {
    const y = top + title.length * lineHeight + 16 + i * rowHeight;
    ctx.fillStyle = color;
    roundRect(ctx, box.x, y + 8, 28, 28, 8);
    ctx.fillStyle = P.text;
    ctx.font = font(600, 32);
    ctx.fillText(name, box.x + 44, y + 33);
    const { width } = ctx.measureText(name);
    ctx.fillStyle = P.secondary;
    ctx.fillText(count, box.x + 44 + width + 14, y + 33);
  });
}
