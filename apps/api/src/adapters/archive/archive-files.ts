/** Files of one closed election, written by `scripts/archive` (ADR 0032). */
export interface ArchiveFiles {
  readonly results: () => Promise<unknown>;
  readonly abroad: () => Promise<unknown>;
  readonly cities: () => Promise<unknown>;
}

const file = (load: () => Promise<{ readonly default: unknown }>) => async () =>
  (await load()).default;

/** Closed presidential elections by TSE code. Read on first use, then kept in memory. */
const ARCHIVE: Readonly<Partial<Record<string, ArchiveFiles>>> = {
  '6257': {
    results: file(() => import('./data/6257-results.generated.json')),
    abroad: file(() => import('./data/6257-abroad.generated.json')),
    cities: file(() => import('./data/6257-cities.generated.json')),
  },
  '6258': {
    results: file(() => import('./data/6258-results.generated.json')),
    abroad: file(() => import('./data/6258-abroad.generated.json')),
    cities: file(() => import('./data/6258-cities.generated.json')),
  },
};

/** The archive of an election, or `undefined` while it is still to be counted. */
export function archiveOf(electionCode: string): ArchiveFiles | undefined {
  return ARCHIVE[electionCode];
}
