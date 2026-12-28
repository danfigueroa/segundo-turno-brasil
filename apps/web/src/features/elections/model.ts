import {
  decodeRace,
  decodeTurnout,
  type ElectionOverviewFile,
  type ElectionStateFile,
} from '@stb/contracts';
import {
  decidingRace,
  electedOf,
  OFFICE_INFO,
  rankParties,
  STATE_CODES,
  STATES,
  sumRaces,
  type Office,
  type PartyResult,
  type Race,
  type RaceCandidate,
  type Round,
} from '@stb/domain';
import type { Messages } from '../../i18n/messages/pt-BR';
import { formatName } from '../../lib/format';

/** A state on the country's page, or a city on a state's page. */
export interface Place {
  /** State code or IBGE code. */
  readonly id: string;
  readonly name: string;
  readonly races: readonly Race[];
  /**
   * Whether the office was decided here. A city only votes for its governor: there, the
   * most voted is not necessarily the elected.
   */
  readonly own: boolean;
}

export const isProportional = (office: Office): boolean =>
  OFFICE_INFO[office].system === 'proportional';

/** Each state's result. The ones without this office (mayors in the DF) are left out. */
export function statePlaces(file: ElectionOverviewFile): Place[] {
  return STATE_CODES.flatMap((uf) => {
    const rows = file.states[uf];
    return rows ? [{ id: uf, name: STATES[uf].name, races: rows.map(decodeRace), own: true }] : [];
  });
}

/** How a city voted in a race of its state. */
function cityRace(
  stateRace: Race,
  [turnout, votes]: readonly [
    Parameters<typeof decodeTurnout>[0],
    Readonly<Record<string, number>>,
  ],
): Race {
  const place = { round: stateRace.round, seats: 0, ...decodeTurnout(turnout) };
  // Proportional votes come by party, the others by ballot number.
  if (stateRace.parties.length > 0) {
    const parties = Object.entries(votes).map(([party, n]) => ({ party, seats: 0, votes: n }));
    return { ...place, candidates: [], parties: rankParties(parties) };
  }
  const candidates = stateRace.candidates
    .map((c) => ({ ...c, votes: votes[c.number] ?? 0 }))
    .toSorted((a, b) => b.votes - a.votes);
  return { ...place, candidates, parties: [] };
}

/** Each city's result: its own races, or its share of the state's. */
export function cityPlaces(file: ElectionStateFile): Place[] {
  const stateRaces = file.races.map(decodeRace);
  return Object.entries(file.names).map(([id, name]) => {
    const own = file.cityRaces?.[id];
    const races = own
      ? own.map(decodeRace)
      : stateRaces.flatMap((race) => {
          const row = file.votes?.[race.round]?.[id];
          return row ? [cityRace(race, row)] : [];
        });
    return { id, name: formatName(name), races, own: own !== undefined };
  });
}

/** The race of a round, or the one that settled the office. */
export function raceOf(races: readonly Race[], round?: Round): Race | undefined {
  return races.find((race) => race.round === round) ?? decidingRace(races);
}

/**
 * Candidates as listed: the elected first where the office was decided, by votes in a city
 * of a state race.
 */
export function rankedCandidates(race: Race): readonly RaceCandidate[] {
  if (race.seats === 0) return race.candidates;
  const elected = (c: RaceCandidate) => Number(c.status === 'elected');
  return race.candidates.toSorted((a, b) => elected(b) - elected(a) || b.votes - a.votes);
}

/** What happened to a candidate; a list of elected deputies does not repeat it on each. */
export function candidateTag(
  c: RaceCandidate,
  proportional: boolean,
  { elections, result }: Messages,
): string | undefined {
  if (c.annulled) return elections.annulled;
  if (c.status === 'elected') return proportional ? undefined : result.won;
  if (c.status === 'runoff') return elections.runoff;
  return c.status === 'alternate' ? elections.alternate : undefined;
}

/** Whoever won, or got the most votes where the office is not decided. Annulled votes never lead. */
export function leadersOf(race: Race, own: boolean): RaceCandidate[] {
  if (own) return electedOf(race);
  const [first, second] = race.candidates.filter((c) => !c.annulled && c.votes > 0);
  return first && first.votes !== second?.votes ? [first] : [];
}

/** Parties that color a place on the map: usually one, two for a state's two senators. */
export function leadingParties({ races, own }: Place, round?: Round): string[] {
  const race = raceOf(races, round);
  if (!race) return [];
  const [top] = race.parties;
  if (top) return top.seats > 0 || !own ? [top.party] : [];
  return [...new Set(leadersOf(race, own).map((c) => c.party))];
}

/** Votes by party of a majority race, with the seats each one won. */
function partiesOf(races: readonly Race[]): PartyResult[] {
  const first = raceOf(races, 1);
  const deciding = decidingRace(races);
  const elected = deciding ? electedOf(deciding) : [];
  const parties = new Map<string, { seats: number; votes: number }>();
  const add = (party: string, seats: number, votes: number) => {
    const sum = parties.get(party) ?? { seats: 0, votes: 0 };
    parties.set(party, { seats: sum.seats + seats, votes: sum.votes + votes });
  };
  for (const c of first?.candidates ?? []) add(c.party, 0, c.annulled ? 0 : c.votes);
  for (const c of elected) add(c.party, 1, 0);
  return [...parties].map(([party, sum]) => ({ party, ...sum }));
}

/** The country's result: the elected by party, with the votes of the first round. */
export function countrySummary(places: readonly Place[]): Race {
  return sumRaces(
    places.flatMap(({ races }) => {
      const first = raceOf(races, 1);
      if (!first) return [];
      return [first.parties.length > 0 ? first : { ...first, parties: partiesOf(races) }];
    }),
  );
}

export interface Seat {
  readonly x: number;
  readonly y: number;
  readonly party: string;
}

/**
 * Seats of a chamber in a half circle, in a 200 × 104 box, parties side by side from left
 * to right in the order given. `radius` is each seat's.
 */
export function hemicycle(parties: readonly PartyResult[]): { seats: Seat[]; radius: number } {
  const order = parties.flatMap((p) => Array.from({ length: p.seats }, () => p.party));
  const total = order.length;
  if (total === 0) return { seats: [], radius: 0 };
  const rows = Math.max(1, Math.round(Math.sqrt(total / 4.2)));
  const inner = rows === 1 ? 70 : 38;
  const outer = 91;
  const radii = Array.from({ length: rows }, (_, i) =>
    rows === 1 ? inner : inner + ((outer - inner) * i) / (rows - 1),
  );
  const length = radii.reduce((sum, r) => sum + r, 0);
  let placed = 0;
  let passed = 0;
  const spots = radii.flatMap((r) => {
    passed += r;
    // Cumulative rounding, so the rows always add up to the total.
    const count = Math.round((passed / length) * total) - placed;
    placed += count;
    return Array.from({ length: count }, (_, i) => ({
      r,
      angle: count === 1 ? Math.PI / 2 : Math.PI - (Math.PI * i) / (count - 1),
    }));
  });
  const gap = Math.min(
    rows > 1 ? (outer - inner) / (rows - 1) : Infinity,
    (Math.PI * length) / total,
  );
  return {
    radius: Math.min(6, gap * 0.42),
    seats: spots
      .toSorted((a, b) => b.angle - a.angle || a.r - b.r)
      .map(({ r, angle }, i) => ({
        x: 100 + r * Math.cos(angle),
        y: 98 - r * Math.sin(angle),
        party: order[i] ?? '',
      })),
  };
}
