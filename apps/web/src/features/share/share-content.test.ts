import { STATE_CODES, type StateCode } from '@stb/domain';
import { describe, expect, it } from 'vitest';
import { DEFAULT_I18N as pt } from '../../i18n/i18n';
import { finalistsOf } from '../../lib/finalists';
import { abroadCountry } from '../../lib/selection';
import { abroadResponse, citiesResponse, resultsResponse, tally } from '../../../test/fixtures';
import { BRAZIL_MAP } from '../map/brazil-map';
import { SHARE_PALETTE } from './palette';
import { shareContentFrom, type ShareContent } from './share-content';

const data = resultsResponse();
const finalists = finalistsOf(data.country);

/** States of the map of Brazil that are not faded. */
const focused = ({ map }: ShareContent) =>
  STATE_CODES.filter((code) =>
    map.areas.some((a) => a.alpha === 1 && a.d === BRAZIL_MAP.states[code].d),
  );
const fillOf = ({ map }: ShareContent, code: StateCode) =>
  map.areas.find((a) => a.d === BRAZIL_MAP.states[code].d)?.fill;

describe('shareContentFrom', () => {
  it('summarizes the national result', () => {
    // Half the voters still to count: the race is open.
    const country = { ...data.country, electorate: 60_000, turnout: 48_000 };
    const open = resultsResponse({ country });
    const content = shareContentFrom(open, { kind: 'country' }, finalists, pt, 'example.com');
    expect(content.winner).toBeUndefined();
    expect(content.title).toBe('Brasil');
    expect(content.subtitle).toBe('Presidente 2026 · 2º turno · Apuração ao vivo');
    expect(content.badge).toBe('Lidera');
    expect(content.leaderNumber).toBe('22');
    expect(content.counted).toBe(50);
    expect(content.notes).toEqual(['Diferença: 1,64 p.p.', 'Abstenção: 20,00%']);
    expect(content.source).toBe('Atualizado às 19:42 · Fonte: TSE');
    expect(focused(content)).toHaveLength(27);
    expect(content.siteUrl).toBe('example.com');
  });

  it('colors each state by leader and margin', () => {
    const content = shareContentFrom(data, { kind: 'country' }, finalists, pt, 'example.com');
    // Bahia: Lula 70% x 30% and São Paulo: Flávio 60% x 40% are both 20+ p.p. margins.
    expect(fillOf(content, 'BA')).toBe(SHARE_PALETTE.ramps.red[4]);
    expect(fillOf(content, 'SP')).toBe(SHARE_PALETTE.ramps.blue[4]);
  });

  it('counts the states each finalist leads, naming the Federal District apart', () => {
    const content = shareContentFrom(data, { kind: 'country' }, finalists, pt, 'x');
    expect(content.leadCounts.map((c) => [c.label, c.value])).toEqual([
      ['Lula lidera em', '9 estados'],
      ['Flávio lidera em', '17 estados + DF'],
    ]);
  });

  it('focuses on the selected region or state', () => {
    const region = shareContentFrom(data, { kind: 'region', code: 'S' }, finalists, pt, 'x');
    expect(focused(region).toSorted()).toEqual(['PR', 'RS', 'SC']);
    expect(region.leadCounts[1]?.value).toBe('3 estados');
    const state = shareContentFrom(data, { kind: 'state', code: 'BA' }, finalists, pt, 'x');
    expect(state.title).toBe('Bahia');
    expect(state.leaderNumber).toBe('13');
    expect(focused(state)).toEqual(['BA']);
  });

  it('reports the others and the final time in the first round', () => {
    const country = {
      ...tally({ kind: 'country' }, 450, 470, 100),
      candidates: [
        { number: '22', name: 'FLAVIO BOLSONARO', party: 'PL', votes: 470, share: 47 },
        { number: '13', name: 'LULA', party: 'PT', votes: 450, share: 45 },
        { number: '55', name: 'RONALDO CAIADO', party: 'PSD', votes: 80, share: 8 },
      ],
    };
    const content = shareContentFrom(
      resultsResponse({ round: 1, country }),
      { kind: 'country' },
      finalistsOf(country),
      pt,
      'x',
    );
    expect(content.subtitle).toBe('Presidente 2026 · 1º turno · Resultado final');
    expect(content.othersVotes).toBe(80);
    expect(content.notes[1]).toBe('Demais candidatos: 8,00%');
    expect(content.source).toBe('Fonte: TSE · 25/10, 19:42');
  });

  it("draws a city on its state's municipal map, outlined", () => {
    const salvador = { kind: 'city', state: 'BA', ibge: '2927408' } as const;
    const map = {
      viewBox: '0 0 10 10',
      cities: { '2927408': 'M0,0L1,1Z', '2903201': 'M2,2L3,3Z', '2900108': 'M4,4L5,5Z' },
    };
    const { cities } = citiesResponse();
    const content = shareContentFrom(data, salvador, finalists, pt, 'x', { cities, map });
    expect(content.title).toBe('Salvador');
    expect(content.map.selected).toBe('M0,0L1,1Z');
    // Numeric keys come in IBGE order: a municipality without results is drawn empty.
    expect(content.map.areas.map((s) => s.fill)).toEqual([
      SHARE_PALETTE.mapEmpty,
      SHARE_PALETTE.ramps.blue[4],
      SHARE_PALETTE.ramps.red[4],
    ]);
    expect(content.leadCounts.map((c) => [c.label, c.value])).toEqual([
      ['Lula lidera em', '2 cidades'],
      ['Flávio lidera em', '1 cidade'],
    ]);
  });

  it('draws a state by municipality, and says who won once it is over', () => {
    const map = { viewBox: '0 0 10 10', cities: { '2927408': 'M0,0L1,1Z' } };
    const { cities } = citiesResponse();
    const bahia = { kind: 'state', code: 'BA' } as const;
    const live = shareContentFrom(data, bahia, finalists, pt, 'x', { cities, map });
    expect(live.map.areas).toEqual([{ d: 'M0,0L1,1Z', fill: SHARE_PALETTE.ramps.red[4] }]);
    expect(live.map.selected).toBeUndefined();
    expect(live.leadCounts[0]?.label).toBe('Lula lidera em');

    const first = shareContentFrom(resultsResponse({ round: 1 }), bahia, finalists, pt, 'x');
    expect(first.leadCounts[0]?.label).toBe('Lula venceu em');
    expect(first.badge).toBe('Mais votado');
  });

  it('shares a city like its state until its details load', () => {
    const salvador = { kind: 'city', state: 'BA', ibge: '2927408' } as const;
    const content = shareContentFrom(data, salvador, finalists, pt, 'x');
    expect(focused(content)).toEqual(['BA']);
  });

  it("draws a country abroad on its continent's map, a tiny one with a marker", () => {
    const { countries } = abroadResponse();
    const map = {
      viewBox: '0 0 1000 1000',
      countries: [
        { d: 'M0Z', name: 'Portugal', label: [1, 1] },
        { d: 'M1Z', name: 'Estados Unidos', label: [2, 2] },
        { d: 'M2Z' },
        { d: 'M3Z', brazil: true, label: [3, 3] },
        { d: 'M4Z', name: 'Haiti', label: [10, 20], tiny: true },
      ],
    } as const;
    const content = shareContentFrom(data, abroadCountry('Haiti'), finalists, pt, 'x', undefined, {
      countries,
      map,
    });
    expect(content.title).toBe('Haiti');
    expect(content.map.areas.map((s) => s.fill)).toEqual([
      SHARE_PALETTE.ramps.red[4],
      SHARE_PALETTE.ramps.blue[4],
      SHARE_PALETTE.mapOther,
      SHARE_PALETTE.mapBrazil,
      // Haiti is tied: drawn empty, and its marker too.
      SHARE_PALETTE.mapEmpty,
      SHARE_PALETTE.mapEmpty,
    ]);
    expect(content.map.selected).toBe('M1,20a9,9 0 1,0 18,0a9,9 0 1,0 -18,0Z');
    expect(content.leadCounts.map((c) => [c.label, c.value])).toEqual([
      ['Lula lidera em', '1 país'],
      ['Flávio lidera em', '1 país'],
    ]);
  });

  it('shares a country abroad on the map of Brazil until its continent loads', () => {
    const { countries } = abroadResponse();
    const content = shareContentFrom(
      data,
      abroadCountry('Portugal'),
      finalists,
      pt,
      'x',
      undefined,
      {
        countries,
        map: undefined,
      },
    );
    expect(content.title).toBe('Portugal');
    expect(focused(content)).toHaveLength(27);
  });

  it('announces the winner of Brazil once the race is decided', () => {
    const decided = resultsResponse({ country: tally({ kind: 'country' }, 550, 250, 80) });
    const finalistsNow = finalistsOf(decided.country);
    const content = shareContentFrom(decided, { kind: 'country' }, finalistsNow, pt, 'x');
    expect(content.winner?.shortName).toBe('Lula');
    expect(content.badge).toBe('Venceu');
    expect(content.title).toBe('Lula vence');

    const state = shareContentFrom(decided, { kind: 'state', code: 'BA' }, finalistsNow, pt, 'x');
    expect(state.winner).toBeUndefined();
    expect(state.title).toBe('Bahia');
  });
});
