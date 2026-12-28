import { describe, expect, it } from 'vitest';
import { electionHash, parseElectionHash, presidentHash } from './election-view';

describe('parseElectionHash', () => {
  it('reads the office and the place', () => {
    expect(parseElectionHash('#/2026/governador')).toEqual({ office: 'governador' });
    expect(parseElectionHash('#/2026/senador/SP')).toEqual({ office: 'senador', uf: 'SP' });
    expect(parseElectionHash('#/2024/prefeito/sp/3550308')).toEqual({
      office: 'prefeito',
      uf: 'SP',
      ibge: '3550308',
    });
  });

  it('leaves every presidential address alone', () => {
    for (const hash of ['', '#/', '#/sp', '#/1turno/regiao/ne', '#/sp/3550308', '#/exterior']) {
      expect(parseElectionHash(hash), hash).toBeUndefined();
    }
  });

  it('falls back on addresses that do not exist', () => {
    expect(parseElectionHash('#/2020/prefeito')).toBeUndefined();
    expect(parseElectionHash('#/2026/sindico')).toBeUndefined();
    expect(parseElectionHash('#/2026/governador/xx')).toEqual({ office: 'governador' });
    expect(parseElectionHash('#/2026/governador/sp/abc')).toEqual({
      office: 'governador',
      uf: 'SP',
    });
    // The Federal District elects no mayor.
    expect(parseElectionHash('#/2024/prefeito/df')).toEqual({ office: 'prefeito' });
  });
});

it('keeps the place when the office changes', () => {
  const place = { uf: 'SP', ibge: '3550308' } as const;
  expect(electionHash({ office: 'vereador', ...place })).toBe('#/2024/vereador/sp/3550308');
  expect(electionHash({ office: 'prefeito', uf: 'DF' })).toBe('#/2024/prefeito');
  expect(presidentHash(place)).toBe('#/sp/3550308');
  expect(presidentHash({})).toBe('#/');
});
