/**
 * Party colors on the maps, fixed per party in every office and year. Eleven hues cannot
 * all be told apart by everyone, so color is never alone: the maps carry abbreviations,
 * the legend isolates one party and every result is also written in the lists (ADR 0034).
 */
const COLORS: Readonly<Record<string, string>> = {
  PT: '#d92d20',
  PL: '#1f5fd1',
  MDB: '#0e8a5f',
  PSD: '#e08a00',
  PP: '#4fa8d8',
  UNIÃO: '#6d3fb8',
  REPUBLICANOS: '#0089a0',
  PSB: '#d9b000',
  PSDB: '#d154a0',
  PODE: '#7a9a01',
  PDT: '#9c4a14',
};

/** Every party without a color of its own shares this one, and one legend entry. */
export const OTHERS = 'others';
const OTHERS_COLOR = '#8a948d';

/** The party itself when it has a color, else {@link OTHERS}. */
export const partyGroup = (party: string): string => (party in COLORS ? party : OTHERS);

export const partyColor = (party: string): string => COLORS[party] ?? OTHERS_COLOR;

const SHORT: Readonly<Record<string, string>> = {
  REPUBLICANOS: 'REP',
  UNIÃO: 'UNI',
  SOLIDARIEDADE: 'SOL',
  CIDADANIA: 'CID',
  AVANTE: 'AVA',
  MOBILIZA: 'MOB',
};

/** Abbreviation that fits inside a state on the map. */
export const partyShort = (party: string): string => SHORT[party] ?? party;
