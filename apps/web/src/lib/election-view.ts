import { isOffice, isStateCode, OFFICE_INFO, type Office, type StateCode } from '@stb/domain';

/** A place on an election page: the whole country, a state or one of its cities. */
export interface ElectionPlace {
  readonly uf?: StateCode | undefined;
  /** IBGE code. */
  readonly ibge?: string | undefined;
}

/** What an office page shows, encoded in the hash: `#/2026/governador/sp/3550308`. */
export interface ElectionView extends ElectionPlace {
  readonly office: Office;
}

/** The Federal District elects no mayor and no council. */
export function votesFor(office: Office, uf: StateCode): boolean {
  return uf !== 'DF' || OFFICE_INFO[office].district === 'state';
}

/**
 * The office page of a hash, or `undefined` for the presidential page, which keeps its own
 * addresses. A wrong state or city falls back to the wider place.
 */
export function parseElectionHash(hash: string): ElectionView | undefined {
  const [year, office = '', state = '', city = ''] = hash
    .replace(/^#\/?/, '')
    .toLowerCase()
    .split('/');
  if (!isOffice(office) || year !== String(OFFICE_INFO[office].year)) return undefined;
  const uf = state.toUpperCase();
  if (!isStateCode(uf) || !votesFor(office, uf)) return { office };
  return /^\d{7}$/.test(city) ? { office, uf, ibge: city } : { office, uf };
}

export function electionHash({ office, uf, ibge }: ElectionView): string {
  const place = uf && votesFor(office, uf) ? [uf.toLowerCase(), ibge] : [];
  return `#/${[OFFICE_INFO[office].year, office, ...place].filter(Boolean).join('/')}`;
}

/** The same place on the presidential page: `#/sp/3550308`. */
export function presidentHash({ uf, ibge }: ElectionPlace): string {
  return `#/${[uf?.toLowerCase(), uf && ibge].filter(Boolean).join('/')}`;
}
