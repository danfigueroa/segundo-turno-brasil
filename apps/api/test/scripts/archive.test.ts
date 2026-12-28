import { describe, expect, it } from 'vitest';
import {
  mayorsSummary,
  partyName,
  PlaceTotals,
  statusOf,
  toRace,
  unaccountedVotes,
} from '../../scripts/archive/aggregate';
import { splitLine, type Row } from '../../scripts/archive/csv';

const row =
  (values: Record<string, string | number>): Row =>
  (column) => {
    const value = values[column];
    if (value === undefined) throw new Error(`Unexpected column ${column}`);
    return String(value);
  };

const candidate = (id: string, number: string, party: string, votes: number, over = {}) =>
  row({
    SQ_CANDIDATO: id,
    NR_CANDIDATO: number,
    NM_URNA_CANDIDATO: `NAME ${id}`,
    SG_PARTIDO: party,
    QT_VOTOS_NOMINAIS: votes,
    DS_SIT_TOT_TURNO: 'NÃO ELEITO',
    NM_TIPO_DESTINACAO_VOTOS: 'Válido',
    ...over,
  });

const zone = (valid: number, time = '18:00:00') =>
  row({
    QT_APTOS: valid * 2,
    QT_COMPARECIMENTO: valid + 10,
    QT_TOTAL_VOTOS_VALIDOS: valid,
    QT_VOTOS_BRANCOS: 4,
    QT_TOTAL_VOTOS_NULOS: 6,
    QT_SECOES_PRINCIPAIS: 3,
    DT_ULTIMA_TOTALIZACAO: '06/10/2024',
    HH_ULTIMA_TOTALIZACAO: time,
  });

const partyVotes = (party: string, nominal: number, list: number) =>
  row({
    SG_PARTIDO: party,
    QT_VOTOS_NOMINAIS_VALIDOS: nominal,
    QT_TOTAL_VOTOS_LEG_VALIDOS: list,
  });

describe('splitLine', () => {
  it('reads quoted and bare fields, even with the separator inside quotes', () => {
    expect(splitLine('"A";2;"C"', 3)).toEqual(['A', '2', 'C']);
    expect(splitLine('"A; B";2;"C ""D"""', 3)).toEqual(['A; B', '2', 'C "D"']);
  });
});

describe('statusOf', () => {
  it('reads the open data and the results files alike', () => {
    expect(statusOf('ELEITO POR QP')).toBe('elected');
    expect(statusOf('Eleito por média')).toBe('elected');
    expect(statusOf('2º TURNO')).toBe('runoff');
    expect(statusOf('SUPLENTE')).toBe('alternate');
    expect(statusOf('NÃO ELEITO')).toBe('notElected');
  });
});

it('writes a party the same way in every election', () => {
  expect(['PC do B', 'PCDOB', 'PCdoB'].map(partyName)).toEqual(['PCdoB', 'PCdoB', 'PCdoB']);
  expect(partyName('PSD')).toBe('PSD');
});

describe('PlaceTotals', () => {
  it('adds the zones of a place and ranks its candidates', () => {
    const place = new PlaceTotals();
    place.addCandidate(candidate('1', '10', 'A', 30));
    place.addCandidate(candidate('2', '20', 'B', 40, { DS_SIT_TOT_TURNO: 'ELEITO' }));
    place.addCandidate(candidate('1', '10', 'A', 5));
    place.addTurnout(zone(50));
    place.addTurnout(zone(25, '19:30:00'));

    const race = toRace(place, { round: 1, seats: 1, system: 'majority' });
    expect(race.candidates.map((c) => [c.number, c.votes, c.status])).toEqual([
      ['20', 40, 'elected'],
      ['10', 35, 'notElected'],
    ]);
    expect(race).toMatchObject({ electorate: 150, turnout: 95, valid: 75, blank: 8, null: 12 });
    expect(place.updatedAt).toBe('2024-10-06T19:30:00-03:00');
    expect(place.sections).toBe(6);
    expect(unaccountedVotes(place, 'majority')).toBe(0);
  });

  it('keeps annulled votes out of the valid ones', () => {
    const place = new PlaceTotals();
    place.addCandidate(candidate('1', '10', 'A', 60, { NM_TIPO_DESTINACAO_VOTOS: 'Anulado' }));
    place.addCandidate(candidate('2', '20', 'B', 40));
    place.addTurnout(zone(40));
    expect(unaccountedVotes(place, 'majority')).toBe(0);
    const race = toRace(place, { round: 1, seats: 1, system: 'majority' });
    expect(race.candidates[0]).toMatchObject({ number: '10', annulled: true });
  });

  it('counts the seats of each party and keeps only the elected of a council', () => {
    const place = new PlaceTotals();
    place.addCandidate(candidate('1', '10000', 'A', 30, { DS_SIT_TOT_TURNO: 'ELEITO POR QP' }));
    place.addCandidate(candidate('2', '10001', 'A', 20, { DS_SIT_TOT_TURNO: 'SUPLENTE' }));
    place.addParty(partyVotes('A', 50, 5));
    place.addParty(partyVotes('B', 0, 7));
    place.addTurnout(zone(62));
    const race = toRace(place, { round: 1, seats: 1, system: 'proportional', electedOnly: true });
    expect(race.candidates).toHaveLength(1);
    expect(race.parties).toEqual([
      { party: 'A', seats: 1, votes: 55 },
      { party: 'B', seats: 0, votes: 7 },
    ]);
    expect(unaccountedVotes(place, 'proportional')).toBe(0);
  });

  it('takes the candidates of a results file', () => {
    const place = new PlaceTotals();
    const cand = { n: '11', sqcand: '9', nmu: 'ANA', dvt: 'Válido', st: 'Eleito', vap: 12 };
    place.addResultFile({
      carg: [{ agr: [{ par: [{ sg: 'PC do B', tvtn: 12, tvtl: 3, cand: [cand] }] }] }],
      e: { te: 30, c: 20 },
      v: { vv: 15, vb: 2, tvn: 3 },
    });
    expect(place.turnout).toEqual({ electorate: 30, turnout: 20, valid: 15, blank: 2, null: 3 });
    expect(place.rankedCandidates()).toEqual([
      { number: '11', name: 'ANA', party: 'PCdoB', votes: 12, status: 'elected', annulled: false },
    ]);
    expect(place.votesByParty()).toEqual({ PCdoB: 15 });
  });
});

describe('mayorsSummary', () => {
  it('counts cities won by party, once per city, and none for an annulled election', () => {
    const city = (rows: Row[], round: 1 | 2) => {
      const place = new PlaceTotals();
      rows.forEach((r) => place.addCandidate(r));
      place.addTurnout(zone(100));
      return toRace(place, { round, seats: 1, system: 'majority' });
    };
    const summary = mayorsSummary([
      [
        city(
          [
            candidate('1', '10', 'A', 60, { DS_SIT_TOT_TURNO: '2º TURNO' }),
            candidate('2', '20', 'B', 40, { DS_SIT_TOT_TURNO: '2º TURNO' }),
          ],
          1,
        ),
        city(
          [
            candidate('2', '20', 'B', 55, { DS_SIT_TOT_TURNO: 'ELEITO' }),
            candidate('1', '10', 'A', 45),
          ],
          2,
        ),
      ],
      [city([candidate('3', '10', 'A', 70, { NM_TIPO_DESTINACAO_VOTOS: 'Anulado' })], 1)],
    ]);
    expect(summary.seats).toBe(2);
    expect(summary.parties).toEqual([
      { party: 'B', seats: 1, votes: 40 },
      { party: 'A', seats: 0, votes: 60 },
    ]);
    expect(summary.electorate).toBe(400);
  });
});
