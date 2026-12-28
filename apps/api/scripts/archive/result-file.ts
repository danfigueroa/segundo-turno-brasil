import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

const votes = z
  .string()
  .default('')
  .transform((value) => Number(value || 0));

/** The candidates of a TSE results file, for races the open data leaves out. */
export const resultFileSchema = z.object({
  carg: z
    .array(
      z.object({
        agr: z.array(
          z.object({
            par: z.array(
              z.object({
                sg: z.string(),
                /** Valid votes for its candidates and for the party itself. */
                tvtn: votes,
                tvtl: votes,
                cand: z.array(
                  z.object({
                    n: z.string(),
                    sqcand: z.string(),
                    nmu: z.string(),
                    /** Where the votes went: "Válido", "Anulado", "Anulado sub judice". */
                    dvt: z.string(),
                    /** Situation, as in the open data but in mixed case. */
                    st: z.string(),
                    vap: votes,
                  }),
                ),
              }),
            ),
          }),
        ),
      }),
    )
    .length(1),
  /** Electorate and turnout; valid, blank and null votes. */
  e: z.object({ te: votes, c: votes }),
  v: z.object({ vv: votes, vb: votes, tvn: votes }),
});
export type ResultFile = z.infer<typeof resultFileSchema>;

const ATTEMPTS = 8;

/**
 * Downloads a TSE JSON file once, keeping it in `folder`. The TSE limits the request rate
 * (HTTP 429), so it waits longer after each refusal.
 */
export async function fetchTseFile(url: string, folder: string): Promise<unknown> {
  const cached = path.join(folder, path.basename(url));
  if (!existsSync(cached)) await writeFile(cached, await download(url));
  const file: unknown = JSON.parse(await readFile(cached, 'utf8'));
  return file;
}

async function download(url: string): Promise<string> {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url);
    if (response.ok) return response.text();
    if (response.status !== 429 || attempt === ATTEMPTS) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    await sleep(2000 * attempt);
  }
}
