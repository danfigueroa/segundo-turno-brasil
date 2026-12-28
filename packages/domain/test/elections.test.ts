import { describe, expect, it } from 'vitest';
import {
  abstentionShare,
  decidingRace,
  electedOf,
  isOffice,
  shareOf,
  sumRaces,
  type Race,
  type RaceCandidate,
} from '../src';

const candidate = (over: Partial<RaceCandidate>): RaceCandidate => ({
  number: '10',
  name: 'ANA',
  party: 'A',
  votes: 0,
  status: 'notElected',
  annulled: false,
  ...over,
});

const race = (over: Partial<Race> = {}): Race => ({
  round: 1,
  seats: 1,
  electorate: 200,
  turnout: 150,
  valid: 100,
  blank: 20,
  null: 30,
  candidates: [],
  parties: [],
  ...over,
});

describe('electedOf', () => {
  it('keeps both senators, even from the same party', () => {
    const senate = race({
      seats: 2,
      candidates: [
        candidate({ number: '222', status: 'elected' }),
        candidate({ number: '221', status: 'elected' }),
        candidate({ number: '131' }),
      ],
    });
    expect(electedOf(senate).map((c) => c.number)).toEqual(['222', '221']);
  });

  it('elects nobody when the winner was annulled', () => {
    const annulled = race({ candidates: [candidate({ votes: 80, annulled: true })] });
    expect(electedOf(annulled)).toEqual([]);
  });
});

describe('decidingRace', () => {
  it('is the runoff when there was one, whatever the order', () => {
    expect(decidingRace([race({ round: 2 }), race({ round: 1 })])?.round).toBe(2);
    expect(decidingRace([race()])?.round).toBe(1);
    expect(decidingRace([])).toBeUndefined();
  });
});

describe('shares', () => {
  it('measures votes over the valid ones and abstention over the electorate', () => {
    expect(shareOf(25, race())).toBe(25);
    expect(shareOf(25, race({ valid: 0 }))).toBe(0);
    expect(abstentionShare(race())).toBe(25);
    expect(abstentionShare(race({ electorate: 0 }))).toBe(0);
  });
});

describe('sumRaces', () => {
  it('adds seats, votes and turnout by party, most seats first', () => {
    const total = sumRaces([
      race({ parties: [{ party: 'A', seats: 1, votes: 60 }] }),
      race({
        parties: [
          { party: 'B', seats: 2, votes: 10 },
          { party: 'A', seats: 0, votes: 5 },
        ],
      }),
    ]);
    expect(total.parties).toEqual([
      { party: 'B', seats: 2, votes: 10 },
      { party: 'A', seats: 1, votes: 65 },
    ]);
    expect(total).toMatchObject({ seats: 2, electorate: 400, valid: 200 });
  });
});

it('recognizes the archived offices', () => {
  expect(isOffice('governador')).toBe(true);
  expect(isOffice('presidente')).toBe(false);
});
