import { spawn } from 'node:child_process';

/** A row of a TSE open-data file, read by column name. */
export type Row = (column: string) => string;

/** Splits a `;`-separated line, honoring quotes (a coalition's name may have a `;`). */
export function splitLine(line: string, columns: number): string[] {
  const fast = line.split(';');
  if (fast.length === columns) return fast.map(unquote);
  return (line.match(/("([^"]|"")*"|[^;]*)(;|$)/g) ?? [])
    .slice(0, columns)
    .map((field) => unquote(field.replace(/;$/, '')));
}

const unquote = (field: string) =>
  field.startsWith('"') ? field.slice(1, -1).replaceAll('""', '"') : field;

/** Streams the rows of one member of a TSE open-data zip (Latin-1, with a header). */
export async function readRows(
  zip: string,
  member: string,
  onRow: (row: Row) => void,
): Promise<void> {
  const unzip = spawn('unzip', ['-p', zip, member], { stdio: ['ignore', 'pipe', 'inherit'] });
  const exit = new Promise<number | null>((resolve, reject) => {
    unzip.on('close', resolve);
    unzip.on('error', reject);
  });
  unzip.stdout.setEncoding('latin1');

  let index: Map<string, number> | undefined;
  let rest = '';
  const read = (line: string) => {
    if (line === '') return;
    if (!index) {
      index = new Map(line.split(';').map((name, at) => [unquote(name), at]));
      return;
    }
    const columns = index;
    const fields = splitLine(line, columns.size);
    onRow((name) => {
      const value = fields[columns.get(name) ?? -1];
      if (value === undefined) throw new Error(`${member}: no column "${name}"`);
      return value;
    });
  };
  for await (const chunk of unzip.stdout) {
    const lines = (rest + String(chunk)).split(/\r?\n/);
    rest = lines.pop() ?? '';
    lines.forEach(read);
  }
  read(rest);
  const code = await exit;
  if (code !== 0) throw new Error(`unzip ${member}: exit code ${code}`);
}
