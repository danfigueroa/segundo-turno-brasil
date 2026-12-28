import {
  rankParties,
  type CandidateStatus,
  type PartyResult,
  type Race,
  type RaceCandidate,
  type Round,
  type Turnout,
} from '@stb/domain';
import type { Row } from './csv';
import type { ResultFile } from './result-file';

/** `DS_SIT_TOT_TURNO` of the TSE open data. */
export function statusOf(text: string): CandidateStatus {
  const situation = text.toUpperCase();
  if (situation.startsWith('ELEITO')) return 'elected';
  if (situation === '2º TURNO') return 'runoff';
  if (situation === 'SUPLENTE') return 'alternate';
  return 'notElected';
}

/** The TSE writes this one in three ways; the others are the same everywhere. */
export function partyName(abbreviation: string): string {
  return /^pc ?do ?b$/i.test(abbreviation) ? 'PCdoB' : abbreviation;
}

interface MutableCandidate extends RaceCandidate {
  votes: number;
}

/** Votes added up in one place: a state, or a municipality. */
export class PlaceTotals {
  readonly candidates = new Map<string, MutableCandidate>();
  readonly parties = new Map<string, number>();
  readonly turnout = { electorate: 0, turnout: 0, valid: 0, blank: 0, null: 0 };
  sections = 0;
  /** Last totalization, ISO 8601. */
  updatedAt = '';

  /** A row of `votacao_candidato_munzona`: one candidate in one zone. */
  addCandidate(row: Row): void {
    // The same number may have two candidacies (a replaced one): keyed by the TSE's own id.
    const id = row('SQ_CANDIDATO');
    const votes = Number(row('QT_VOTOS_NOMINAIS'));
    const known = this.candidates.get(id);
    if (known) {
      known.votes += votes;
      return;
    }
    this.candidates.set(id, {
      number: row('NR_CANDIDATO'),
      name: row('NM_URNA_CANDIDATO'),
      party: partyName(row('SG_PARTIDO')),
      votes,
      status: statusOf(row('DS_SIT_TOT_TURNO')),
      annulled: !row('NM_TIPO_DESTINACAO_VOTOS').startsWith('Válido'),
    });
  }

  /**
   * Everything from a results file, for a race missing from the open data: candidates,
   * parties and turnout together, as the two sources may differ in court decisions.
   */
  addResultFile(file: ResultFile): void {
    const { e, v } = file;
    Object.assign(this.turnout, {
      electorate: e.te,
      turnout: e.c,
      valid: v.vv,
      blank: v.vb,
      null: v.tvn,
    });
    this.parties.clear();
    const parties = file.carg.flatMap((office) => office.agr.flatMap((a) => a.par));
    for (const { sg, cand, tvtn, tvtl } of parties) {
      this.parties.set(partyName(sg), tvtn + tvtl);
      for (const c of cand) {
        this.candidates.set(c.sqcand, {
          number: c.n,
          name: c.nmu,
          party: partyName(sg),
          votes: c.vap,
          status: statusOf(c.st),
          annulled: !c.dvt.startsWith('Válido'),
        });
      }
    }
  }

  /** A row of `votacao_partido_munzona`: a party's valid votes, for candidates or itself. */
  addParty(row: Row): void {
    const party = partyName(row('SG_PARTIDO'));
    const votes =
      Number(row('QT_VOTOS_NOMINAIS_VALIDOS')) + Number(row('QT_TOTAL_VOTOS_LEG_VALIDOS'));
    this.parties.set(party, (this.parties.get(party) ?? 0) + votes);
  }

  /** A row of `detalhe_votacao_munzona`: turnout of one zone. */
  addTurnout(row: Row): void {
    this.turnout.electorate += Number(row('QT_APTOS'));
    this.turnout.turnout += Number(row('QT_COMPARECIMENTO'));
    this.turnout.valid += Number(row('QT_TOTAL_VOTOS_VALIDOS'));
    this.turnout.blank += Number(row('QT_VOTOS_BRANCOS'));
    this.turnout.null += Number(row('QT_TOTAL_VOTOS_NULOS'));
    this.sections += Number(row('QT_SECOES_PRINCIPAIS'));
    const [day, month, year] = row('DT_ULTIMA_TOTALIZACAO').split('/');
    const at = `${year}-${month}-${day}T${row('HH_ULTIMA_TOTALIZACAO')}-03:00`;
    if (at > this.updatedAt) this.updatedAt = at;
  }

  rankedCandidates(): RaceCandidate[] {
    return [...this.candidates.values()].sort(
      (a, b) => b.votes - a.votes || a.number.localeCompare(b.number),
    );
  }

  /** Votes by ballot number, without the ones nobody voted for. */
  votesByNumber(): Record<string, number> {
    const votes: Record<string, number> = {};
    for (const c of this.candidates.values()) {
      if (c.votes > 0) votes[c.number] = (votes[c.number] ?? 0) + c.votes;
    }
    return votes;
  }

  votesByParty(): Record<string, number> {
    return Object.fromEntries([...this.parties].filter(([, votes]) => votes > 0));
  }
}

const elected = (candidates: readonly RaceCandidate[]) =>
  candidates.filter((c) => c.status === 'elected');

/** Seats and votes of the parties that got any. */
function partyResults(place: PlaceTotals): PartyResult[] {
  const seats = new Map<string, number>();
  for (const { party } of elected(place.rankedCandidates())) {
    seats.set(party, (seats.get(party) ?? 0) + 1);
  }
  return rankParties(
    [...new Set([...place.parties.keys(), ...seats.keys()])]
      .map((party) => ({
        party,
        seats: seats.get(party) ?? 0,
        votes: place.parties.get(party) ?? 0,
      }))
      .filter((p) => p.seats > 0 || p.votes > 0),
  );
}

/** Valid votes that no candidate (or party) accounts for: 0 when the sources agree. */
export function unaccountedVotes(place: PlaceTotals, system: 'majority' | 'proportional'): number {
  const votes =
    system === 'majority'
      ? [...place.candidates.values()].filter((c) => !c.annulled).map((c) => c.votes)
      : [...place.parties.values()];
  return place.turnout.valid - votes.reduce((sum, v) => sum + v, 0);
}

export interface RaceOptions {
  readonly round: Round;
  readonly seats: number;
  readonly system: 'majority' | 'proportional';
  /** Leaves out the candidates that got no seat (city councils have over 400 thousand). */
  readonly electedOnly?: boolean;
}

export function toRace(place: PlaceTotals, options: RaceOptions): Race {
  const { round, seats, system, electedOnly = false } = options;
  const ranked = place.rankedCandidates().filter((c) => c.votes > 0 || c.status === 'elected');
  return {
    round,
    seats,
    ...place.turnout,
    candidates: electedOnly ? elected(ranked) : ranked,
    parties: system === 'proportional' ? partyResults(place) : [],
  };
}

/**
 * The mayors of a state as one summary: `seats` are the cities, `parties` how many each
 * one won, with their first-round votes. A city without a winner (annulled) has none.
 */
export function mayorsSummary(cities: readonly (readonly Race[])[]): Race {
  const parties = new Map<string, { seats: number; votes: number }>();
  const add = (party: string, seats: number, votes: number) => {
    const sum = parties.get(party) ?? { seats: 0, votes: 0 };
    parties.set(party, { seats: sum.seats + seats, votes: sum.votes + votes });
  };
  const turnout = { electorate: 0, turnout: 0, valid: 0, blank: 0, null: 0 };
  for (const races of cities) {
    for (const race of races) {
      for (const c of race.candidates) {
        if (c.status === 'elected') add(c.party, 1, 0);
        if (race.round === 1 && !c.annulled) add(c.party, 0, c.votes);
      }
      if (race.round === 1) {
        for (const key of Object.keys(turnout) as (keyof Turnout)[]) turnout[key] += race[key];
      }
    }
  }
  return {
    round: 1,
    seats: cities.length,
    ...turnout,
    candidates: [],
    parties: rankParties([...parties].map(([party, sum]) => ({ party, ...sum }))),
  };
}
