import { STATE_CODES } from '@stb/domain';
import { describe, expect, it } from 'vitest';
import { archiveOf, type ArchiveFiles } from '../../src/adapters/archive/archive-files';
import {
  ArchiveAbroadSource,
  ArchiveCitiesSource,
  ArchiveResultsSource,
} from '../../src/adapters/archive/archive-sources';

function filesOf(code: string): ArchiveFiles {
  const files = archiveOf(code);
  if (!files) throw new Error(`Election ${code} is not archived`);
  return files;
}

describe.each(['6257', '6258'])('archived election %s', (code) => {
  const files = filesOf(code);

  it('has every state fully counted, adding up to the national total', async () => {
    const { country, states, abroad } = await new ArchiveResultsSource(files).fetchSnapshot();
    expect(country.sections.counted).toBe(country.sections.total);
    const valid = STATE_CODES.reduce((sum, uf) => sum + states[uf].votes.valid, 0);
    expect(valid + abroad.votes.valid).toBe(country.votes.valid);
  });

  it('has cities that add up to their state, even the biggest ones', async () => {
    const { states } = await new ArchiveResultsSource(files).fetchSnapshot();
    const source = new ArchiveCitiesSource(files);
    for (const uf of STATE_CODES) {
      const cities = await source.fetchCities(uf);
      const total = (of: (city: (typeof cities)[number]) => number) =>
        cities.reduce((sum, city) => sum + of(city), 0);
      expect(
        total((c) => c.ballots.valid),
        uf,
      ).toBe(states[uf].votes.valid);
      expect(
        total((c) => c.turnout),
        uf,
      ).toBe(states[uf].turnout);
      const [leader] = states[uf].candidates;
      expect(
        total((c) => c.votes[leader?.number ?? ''] ?? 0),
        uf,
      ).toBe(leader?.votes);
    }
    expect(await source.fetchCities('MG')).toHaveLength(853);
  });

  it('has the votes abroad by country', async () => {
    const { countries } = await new ArchiveAbroadSource(files).fetchAbroad();
    expect(countries.length).toBeGreaterThan(100);
  });
});

it('knows nothing of an election still to be counted', () => {
  expect(archiveOf('7001')).toBeUndefined();
});
