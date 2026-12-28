import {
  OFFICES,
  STATE_CODES,
  type CandidateStatus,
  type PartyResult,
  type Race,
  type RaceCandidate,
  type Turnout,
} from '@stb/domain';
import * as z from 'zod/mini';

/**
 * Archived elections, static files written by `apps/api/scripts/archive`:
 *
 * - `/data/<year>/<office>/br.json`: one summary per state ({@link electionOverviewSchema});
 * - `/data/<year>/<office>/<uf>.json`: the races and every municipality of a state.
 *
 * Rows are tuples, not objects: a state has up to 645 cities and thousands of names.
 */
const count = z.int().check(z.nonnegative());
const text = z.string().check(z.minLength(1));

const STATUS_CODES = { e: 'elected', r: 'runoff', a: 'alternate', n: 'notElected' } as const;
const statusCode = z.enum(['e', 'r', 'a', 'n']);
type StatusCode = z.infer<typeof statusCode>;

/** Number, ballot name, party, votes, status and `1` when the votes were annulled. */
const candidateRow = z.union([
  z.tuple([text, text, text, count, statusCode]),
  z.tuple([text, text, text, count, statusCode, z.literal(1)]),
]);
/** Party, seats and votes. */
const partyRow = z.tuple([text, count, count]);
/** Electorate, turnout, valid, blank and null votes. */
const turnoutRow = z.tuple([count, count, count, count, count]);

const raceSchema = z.object({
  round: z.union([z.literal(1), z.literal(2)]),
  seats: count,
  turnout: turnoutRow,
  candidates: z.optional(z.array(candidateRow)),
  parties: z.optional(z.array(partyRow)),
});

const base = { year: z.int(), office: z.enum(OFFICES) };
const ibge = z.string().check(z.regex(/^\d{7}$/));

export const electionOverviewSchema = z.object({
  ...base,
  /** Races of each state; for mayors and councils, one summary of the seats by party. */
  states: z.partialRecord(z.enum(STATE_CODES), z.array(raceSchema)),
});

/** How a municipality voted in a state's race: keyed by ballot number, or by party. */
const cityVotes = z.tuple([turnoutRow, z.record(z.string(), count)]);

export const electionStateSchema = z.object({
  ...base,
  uf: z.enum(STATE_CODES),
  races: z.array(raceSchema),
  /** Names as the TSE writes them, by IBGE code. */
  names: z.record(ibge, text),
  /** Votes by city of the state's races, one record per round. */
  votes: z.optional(
    z.object({
      1: z.optional(z.record(ibge, cityVotes)),
      2: z.optional(z.record(ibge, cityVotes)),
    }),
  ),
  /** The city's own races (mayors and councils). */
  cityRaces: z.optional(z.record(ibge, z.array(raceSchema))),
});

export type RaceRow = z.infer<typeof raceSchema>;
export type ElectionOverviewFile = z.infer<typeof electionOverviewSchema>;
export type ElectionStateFile = z.infer<typeof electionStateSchema>;

const statusCodeOf = (status: CandidateStatus): StatusCode =>
  status === 'elected' ? 'e' : status === 'runoff' ? 'r' : status === 'alternate' ? 'a' : 'n';

export function encodeTurnout(t: Turnout): z.infer<typeof turnoutRow> {
  return [t.electorate, t.turnout, t.valid, t.blank, t.null];
}

export function decodeTurnout(row: z.infer<typeof turnoutRow>): Turnout {
  const [electorate, turnout, valid, blank, nullVotes] = row;
  return { electorate, turnout, valid, blank, null: nullVotes };
}

export function encodeRace(race: Race): RaceRow {
  return {
    round: race.round,
    seats: race.seats,
    turnout: encodeTurnout(race),
    ...(race.candidates.length > 0 && {
      candidates: race.candidates.map((c) =>
        c.annulled
          ? [c.number, c.name, c.party, c.votes, statusCodeOf(c.status), 1]
          : [c.number, c.name, c.party, c.votes, statusCodeOf(c.status)],
      ),
    }),
    ...(race.parties.length > 0 && {
      parties: race.parties.map((p) => [p.party, p.seats, p.votes]),
    }),
  };
}

export function decodeRace(row: RaceRow): Race {
  return {
    round: row.round,
    seats: row.seats,
    ...decodeTurnout(row.turnout),
    candidates: (row.candidates ?? []).map(
      ([number, name, party, votes, status, annulled]): RaceCandidate => ({
        number,
        name,
        party,
        votes,
        status: STATUS_CODES[status],
        annulled: annulled === 1,
      }),
    ),
    parties: (row.parties ?? []).map(([party, seats, votes]): PartyResult => ({
      party,
      seats,
      votes,
    })),
  };
}
