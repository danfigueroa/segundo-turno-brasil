import type { Race } from '@stb/domain';
import { describe, expect, it } from 'vitest';
import { decodeRace, electionOverviewSchema, electionStateSchema, encodeRace } from '../src';

const race: Race = {
  round: 2,
  seats: 1,
  electorate: 200,
  turnout: 150,
  valid: 100,
  blank: 20,
  null: 30,
  candidates: [
    { number: '11', name: 'MAILZA', party: 'PP', votes: 60, status: 'elected', annulled: false },
    { number: '27', name: 'BETO', party: 'DC', votes: 5, status: 'notElected', annulled: true },
  ],
  parties: [{ party: 'PP', seats: 1, votes: 60 }],
};

describe('archived elections', () => {
  it('reads back what it writes', () => {
    expect(decodeRace(encodeRace(race))).toEqual(race);
    const empty = { ...race, candidates: [], parties: [] };
    expect(encodeRace(empty)).not.toHaveProperty('candidates');
    expect(decodeRace(encodeRace(empty))).toEqual(empty);
  });

  it('accepts an overview with some of the states (the Federal District has no mayor)', () => {
    const file = { year: 2024, office: 'prefeito', states: { AC: [encodeRace(race)] } };
    expect(electionOverviewSchema.safeParse(file).success).toBe(true);
    expect(electionOverviewSchema.safeParse({ ...file, office: 'rei' }).success).toBe(false);
  });

  it('accepts a state with the votes of its cities or with their own races', () => {
    const file = { year: 2026, office: 'governador', uf: 'AC', races: [], names: {} };
    const city = [[10, 9, 8, 1, 0], { '11': 8 }];
    expect(
      electionStateSchema.safeParse({ ...file, votes: { '1': { '1200401': city } } }).success,
    ).toBe(true);
    expect(
      electionStateSchema.safeParse({ ...file, cityRaces: { '1200401': [encodeRace(race)] } })
        .success,
    ).toBe(true);
    expect(electionStateSchema.safeParse({ ...file, votes: { '1': { rio: city } } }).success).toBe(
      false,
    );
  });
});
