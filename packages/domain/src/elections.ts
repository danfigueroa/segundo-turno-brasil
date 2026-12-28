import type { Round } from './tally';

/** Offices with archived results besides the presidency, which has its own page. */
export const OFFICES = [
  'governador',
  'senador',
  'deputado-federal',
  'deputado-estadual',
  'prefeito',
  'vereador',
] as const;
export type Office = (typeof OFFICES)[number];

interface OfficeInfo {
  /** Year of the archived election. */
  readonly year: 2024 | 2026;
  /** `majority`: most votes win. `proportional`: parties share the seats. */
  readonly system: 'majority' | 'proportional';
  /** Whether each state or each municipality holds its own race. */
  readonly district: 'state' | 'city';
}

export const OFFICE_INFO: Readonly<Record<Office, OfficeInfo>> = {
  governador: { year: 2026, system: 'majority', district: 'state' },
  senador: { year: 2026, system: 'majority', district: 'state' },
  'deputado-federal': { year: 2026, system: 'proportional', district: 'state' },
  'deputado-estadual': { year: 2026, system: 'proportional', district: 'state' },
  prefeito: { year: 2024, system: 'majority', district: 'city' },
  vereador: { year: 2024, system: 'proportional', district: 'city' },
};

export function isOffice(value: string): value is Office {
  return (OFFICES as readonly string[]).includes(value);
}

/** `runoff`: went on to the second round. `alternate`: next in line for a party's seat. */
export type CandidateStatus = 'elected' | 'runoff' | 'alternate' | 'notElected';

export interface RaceCandidate {
  readonly number: string;
  readonly name: string;
  readonly party: string;
  readonly votes: number;
  readonly status: CandidateStatus;
  /** Votes annulled by the electoral courts: they are not among the valid votes. */
  readonly annulled: boolean;
}

/** A party in a proportional race, or the races it won across several places. */
export interface PartyResult {
  readonly party: string;
  readonly seats: number;
  readonly votes: number;
}

export interface Turnout {
  readonly electorate: number;
  readonly turnout: number;
  readonly valid: number;
  readonly blank: number;
  readonly null: number;
}

/** The final result of one office in one place, in one round. */
export interface Race extends Turnout {
  readonly round: Round;
  readonly seats: number;
  /** Most voted first. Only the elected ones for city councils. */
  readonly candidates: readonly RaceCandidate[];
  /** Most seats first; empty for majority races of a single place. */
  readonly parties: readonly PartyResult[];
}

export function electedOf(race: Race): RaceCandidate[] {
  return race.candidates.filter((c) => c.status === 'elected');
}

/** The race that settled the office: the runoff when there was one. */
export function decidingRace(races: readonly Race[]): Race | undefined {
  return races.reduce<Race | undefined>(
    (last, race) => (!last || race.round > last.round ? race : last),
    undefined,
  );
}

/** Percentage of the valid votes, 0–100. */
export function shareOf(votes: number, { valid }: Pick<Turnout, 'valid'>): number {
  return valid === 0 ? 0 : (votes / valid) * 100;
}

/** Percentage of the electorate that did not show up, 0–100. */
export function abstentionShare({ electorate, turnout }: Turnout): number {
  return electorate === 0 ? 0 : Math.max(0, ((electorate - turnout) / electorate) * 100);
}

/** Parties by seats, then by votes, then by name. */
export function rankParties(parties: readonly PartyResult[]): PartyResult[] {
  return parties.toSorted(
    (a, b) => b.seats - a.seats || b.votes - a.votes || a.party.localeCompare(b.party),
  );
}

/** Adds the parties and the turnout of several places into one summary. */
export function sumRaces(races: readonly Race[]): Race {
  const parties = new Map<string, { seats: number; votes: number }>();
  const total = { seats: 0, electorate: 0, turnout: 0, valid: 0, blank: 0, null: 0 };
  for (const race of races) {
    for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += race[key];
    for (const { party, seats, votes } of race.parties) {
      const sum = parties.get(party) ?? { seats: 0, votes: 0 };
      parties.set(party, { seats: sum.seats + seats, votes: sum.votes + votes });
    }
  }
  return {
    round: 1,
    ...total,
    candidates: [],
    parties: rankParties([...parties].map(([party, sum]) => ({ party, ...sum }))),
  };
}
