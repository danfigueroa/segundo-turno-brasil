import { readFileSync } from 'node:fs';
import { electionOverviewSchema, electionStateSchema } from '@stb/contracts';
import { electedOf, type Office, type Race, type RaceCandidate } from '@stb/domain';
import { describe, expect, it } from 'vitest';
import {
  cityPlaces,
  countrySummary,
  hemicycle,
  leadersOf,
  leadingParties,
  raceOf,
  statePlaces,
} from './model';

const read = (year: number, office: Office, scope: string): unknown =>
  JSON.parse(readFileSync(`public/data/${year}/${office}/${scope}.json`, 'utf8'));
const overview = (year: number, office: Office) =>
  statePlaces(electionOverviewSchema.parse(read(year, office, 'br')));
const cities = (year: number, office: Office, uf: string) =>
  cityPlaces(electionStateSchema.parse(read(year, office, uf)));

const candidate = (party: string, votes: number, extra: Partial<RaceCandidate> = {}) => ({
  number: party,
  name: party,
  party,
  votes,
  status: 'notElected' as const,
  annulled: false,
  ...extra,
});
const race = (candidates: RaceCandidate[]): Race => ({
  round: 1,
  seats: 1,
  electorate: 100,
  turnout: 90,
  valid: 80,
  blank: 5,
  null: 5,
  candidates,
  parties: [],
});

describe('archived elections', () => {
  it('elects 27 governors, 54 senators and 513 federal deputies', () => {
    const elected = (office: Office) =>
      countrySummary(overview(2026, office)).parties.reduce((sum, p) => sum + p.seats, 0);
    expect(elected('governador')).toBe(27);
    expect(elected('senador')).toBe(54);
    expect(elected('deputado-federal')).toBe(513);
  });

  it('opens a state on its runoff, with the first round one tap away', () => {
    const amazonas = overview(2026, 'governador').find((p) => p.id === 'AM');
    expect(raceOf(amazonas?.races ?? [])?.round).toBe(2);
    expect(raceOf(amazonas?.races ?? [], 1)?.candidates.length).toBeGreaterThan(2);
  });

  it('has no mayor in the Federal District', () => {
    expect(overview(2024, 'prefeito').some((p) => p.id === 'DF')).toBe(false);
  });

  it('reads the votes of a city for its state and for itself', () => {
    const governor = cities(2026, 'governador', 'ac').find((c) => c.name === 'Rio Branco');
    expect(governor?.own).toBe(false);
    expect(raceOf(governor?.races ?? [])?.candidates[0]?.votes).toBeGreaterThan(0);
    const mayor = cities(2024, 'prefeito', 'ac').find((c) => c.name === 'Rio Branco');
    expect(mayor?.own).toBe(true);
    expect(electedOf(raceOf(mayor?.races ?? []) as Race)).toHaveLength(1);
  });
});

describe('leadersOf', () => {
  it('never promotes the runner-up of an annulled winner', () => {
    const annulled = race([candidate('PP', 50, { annulled: true }), candidate('PT', 30)]);
    expect(leadersOf(annulled, true)).toEqual([]);
    expect(leadingParties({ id: '1', name: 'X', races: [annulled], own: true })).toEqual([]);
  });

  it('shows both parties of two senators, or one when it won both', () => {
    const elected = { status: 'elected' as const };
    const place = (a: string, b: string) => ({
      id: 'SP',
      name: 'São Paulo',
      own: true,
      races: [race([candidate(a, 50, elected), candidate(b, 40, elected)])],
    });
    expect(leadingParties(place('PL', 'PT'))).toEqual(['PL', 'PT']);
    expect(leadingParties(place('PL', 'PL'))).toEqual(['PL']);
  });

  it('colors a city by its most voted candidate, and none on a tie', () => {
    expect(leadersOf(race([candidate('PL', 50), candidate('PT', 30)]), false)[0]?.party).toBe('PL');
    expect(leadersOf(race([candidate('PL', 50), candidate('PT', 50)]), false)).toEqual([]);
  });
});

describe('hemicycle', () => {
  it.each([1, 8, 9, 55, 94, 513])('draws exactly %i seats inside the box', (total) => {
    const { seats, radius } = hemicycle([{ party: 'PL', seats: total, votes: 1 }]);
    expect(seats).toHaveLength(total);
    expect(seats.every((s) => s.x - radius >= 0 && s.x + radius <= 200)).toBe(true);
    expect(seats.every((s) => s.y - radius >= 0 && s.y + radius <= 104.5)).toBe(true);
  });
});
