import { readFileSync } from 'node:fs';
import { decodeRace, electionOverviewSchema, electionStateSchema } from '@stb/contracts';
import type { Office } from '@stb/domain';
import { describe, expect, it } from 'vitest';
import { DEFAULT_I18N as pt } from '../../i18n/i18n';
import { cityPlaces, countrySummary, raceOf, statePlaces } from '../elections/model';
import { officeContentFrom, type OfficeSource } from './office-content';
import { officePicture, officeTextOf } from './office-picture';
import { officeContentAt } from './render-office-image';
import { SHARE_PALETTE } from './palette';

const read = (path: string): unknown =>
  JSON.parse(readFileSync(`public/data/${path}.json`, 'utf8'));

function content(office: Office, source: Partial<OfficeSource> & Pick<OfficeSource, 'race'>) {
  return officeContentFrom(
    {
      office,
      title: 'Lugar',
      country: false,
      rounds: 1,
      viewBox: '0 0 10 10',
      shapes: [],
      selected: undefined,
      mapTitle: 'Mapa',
      siteUrl: 'example.com',
      ...source,
    },
    pt,
  );
}

function stateRace(path: string, round?: 1 | 2) {
  const race = raceOf(electionStateSchema.parse(read(path)).races.map(decodeRace), round);
  if (!race) throw new Error(`No race in ${path}`);
  return race;
}

function cityRace(path: string, ibge: string) {
  const file = electionStateSchema.parse(read(path));
  const race = raceOf(cityPlaces(file).find((c) => c.id === ibge)?.races ?? []);
  if (!race) throw new Error(`No race in ${ibge}`);
  return race;
}

describe('officeContentFrom', () => {
  it('shows a governor elected in the runoff, with share and votes', () => {
    const shown = content('governador', { race: stateRace('2026/governador/am'), rounds: 2 });
    expect(shown.subtitle).toBe('Governadores 2026 · 2º turno');
    expect(shown.rows.map((r) => [r.name, r.party, r.tag, r.won, r.votes])).toEqual([
      ['Omar Aziz', 'PSD', 'Venceu', true, 1_273_975],
      ['Professora Maria do Carmo', 'PL', undefined, false, 800_328],
    ]);
    expect(shown.rows[0]?.share).toBeCloseTo(61.42, 2);
    expect(shown.notes[0]).toMatch(/^Abstenção: 21,68%$/);
  });

  it('crowns nobody in the round that led to a runoff', () => {
    const race = stateRace('2026/governador/am', 1);
    const shown = content('governador', { race, rounds: 2 });
    expect(shown.subtitle).toBe('Governadores 2026 · 1º turno');
    expect(shown.rows.some((r) => r.won)).toBe(false);
    expect(shown.rows[0]?.tag).toBe('Foi ao 2º turno');
  });

  it('gives annulled votes no share and no victory', () => {
    const { rows } = content('prefeito', { race: cityRace('2024/prefeito/sp', '3506805') });
    expect(rows[0]).toMatchObject({ tag: 'Votos anulados', won: false, share: undefined, bar: 0 });
    expect(rows.some((r) => r.won)).toBe(false);
  });

  it('adds up the country by party and says the votes are from the first round', () => {
    const places = statePlaces(electionOverviewSchema.parse(read('2026/governador/br')));
    const shown = content('governador', { race: countrySummary(places), country: true });
    expect(shown.heading).toBe('Eleitos por partido');
    expect(shown.rows[0]).toMatchObject({ name: 'PL', seats: 6, bar: 1 });
    expect(shown.notes[1]).toBe('Percentuais e votos do 1º turno');
  });

  it('colors the map by party, two halves for two senators', () => {
    const { map, legend } = content('senador', {
      race: stateRace('2026/senador/ac'),
      shapes: [
        { place: 'A', d: 'M0', parties: ['PL', 'PT'], center: [5, 5] },
        { place: 'B', d: 'M1', parties: ['PL'] },
        { place: 'C', d: 'M2', parties: [] },
      ],
      selected: 'B',
    });
    expect(map?.areas[0]).toMatchObject({ fill: '#1f5fd1', second: { fill: '#d92d20' } });
    expect(map?.areas[2]?.fill).toBe(SHARE_PALETTE.mapEmpty);
    expect(map?.selected).toBe('M1');
    expect(legend.map((l) => [l.name, l.count])).toEqual([
      ['PL', '2'],
      ['PT', '1'],
    ]);
  });
});

describe('officeTextOf', () => {
  it('writes the result with a link back', () => {
    const shown = content('governador', {
      title: 'Amazonas',
      race: stateRace('2026/governador/am'),
      rounds: 2,
    });
    const lines = officeTextOf(shown, 'https://example.com/#/2026/governador/am').split('\n');
    expect(lines.slice(0, 4)).toEqual([
      '🗳️ Governadores 2026 · 2º turno · Amazonas',
      '',
      '✅ Omar Aziz (PSD): 61,42% (1.273.975 votos)',
      '▫️ Professora Maria do Carmo (PL): 38,58% (800.328 votos)',
    ]);
    expect(lines.at(-1)).toBe('Veja: https://example.com/#/2026/governador/am');
  });
});

describe('officePicture', () => {
  it('names the files after the office and the place', () => {
    const shown = content('prefeito', {
      title: 'São Paulo',
      race: cityRace('2024/prefeito/sp', '3550308'),
    });
    const picture = officePicture(shown, 'x');
    expect(picture.fileName).toBe('prefeitos-2024-sao-paulo');
    expect(picture.embed).toBeUndefined();
  });
});

describe('officeContentAt', () => {
  it('counts up from zero to the real numbers', () => {
    const shown = content('vereador', { race: cityRace('2024/vereador/ac', '1200013') });
    expect(officeContentAt(shown, 0).rows[0]).toMatchObject({ seats: 0, votes: 0, bar: 0 });
    expect(officeContentAt(shown, 1)).toBe(shown);
  });
});
