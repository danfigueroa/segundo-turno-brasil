import { loadShareFonts } from './frame';
import type { OfficeContent, OfficeRow } from './office-content';
import { drawOfficeImage } from './render-office-image';
import { fileSlug, type SharePicture } from './picture';

function rowText(row: OfficeRow, { i18n: { m, f } }: OfficeContent): string {
  const votes = m.common.votes(row.votes, f.votes(row.votes));
  const share = row.share === undefined ? row.tag : f.percent(row.share);
  const name = row.party ? `${row.name} (${row.party})` : row.name;
  const result =
    row.seats === undefined
      ? `${share} (${votes})`
      : `${m.elections.elected(row.seats, f.votes(row.seats))}, ${share} (${votes})`;
  return `${row.won ? '✅' : '▫️'} ${name}: ${result}`;
}

/** The image as text, for WhatsApp and other chats. */
export function officeTextOf(content: OfficeContent, url: string): string {
  return [
    `🗳️ ${content.subtitle} · ${content.title}`,
    '',
    ...content.rows.map((row) => rowText(row, content)),
    '',
    ...content.notes.filter(Boolean).map((note) => `📊 ${note}`),
    `🕒 ${content.source}`,
    '',
    content.i18n.m.share.see(url),
  ].join('\n');
}

/** The result of an office, ready to share. `url` links back to the same place. */
export function officePicture(content: OfficeContent, url: string): SharePicture {
  const { title, subtitle, siteUrl, i18n } = content;
  return {
    title,
    fileName: fileSlug(`${subtitle} ${title}`),
    load: loadShareFonts,
    draw: (canvas, format, progress) => drawOfficeImage(canvas, content, format, progress),
    sheet: `${subtitle} · ${title}. ${i18n.m.share.see(siteUrl)}`,
    text: officeTextOf(content, url),
  };
}
