import { abroadResponseSchema, resultsResponseSchema } from '@stb/contracts';
import type { AbroadBreakdown, MunicipalityResult, StateCode } from '@stb/domain';
import { z } from 'zod';
import type { AbroadSource } from '../../ports/abroad-source';
import type { CitiesSource } from '../../ports/cities-source';
import type { ElectionSnapshot, ResultsSource } from '../../ports/results-source';
import type { ArchiveFiles } from './archive-files';

/** What the API adds to a snapshot, so the archive is checked by the same contract. */
const ENVELOPE = { round: 1, fetchedAt: '2026-01-01T00:00:00Z', stale: false } as const;

/** National, state and abroad results of a closed election. */
export class ArchiveResultsSource implements ResultsSource {
  constructor(private readonly files: ArchiveFiles) {}

  async fetchSnapshot(): Promise<ElectionSnapshot> {
    const file = z.record(z.string(), z.unknown()).parse(await this.files.results());
    const { country, states, abroad } = resultsResponseSchema.parse({ ...file, ...ENVELOPE });
    return { country, states, abroad };
  }
}

/** Votes abroad of a closed election. */
export class ArchiveAbroadSource implements AbroadSource {
  constructor(private readonly files: ArchiveFiles) {}

  async fetchAbroad(): Promise<AbroadBreakdown> {
    const file = z.record(z.string(), z.unknown()).parse(await this.files.abroad());
    const { countries, cities } = abroadResponseSchema.parse({ ...file, ...ENVELOPE });
    return { countries, cities };
  }
}

/** IBGE code, name, sections, last totalization, turnout and votes by ballot number. */
const cityRowSchema = z.tuple([
  z.string(),
  z.string(),
  z.number(),
  z.string(),
  z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()]),
  z.record(z.string(), z.number()),
]);
const citiesFileSchema = z.record(z.string(), z.unknown());

/** How each municipality voted in a closed election, all sections counted. */
export class ArchiveCitiesSource implements CitiesSource {
  constructor(private readonly files: ArchiveFiles) {}

  async fetchCities(uf: StateCode): Promise<MunicipalityResult[]> {
    // Only the state asked for is checked: the file has the whole country.
    const file = citiesFileSchema.parse(await this.files.cities());
    return z
      .array(cityRowSchema)
      .parse(file[uf])
      .map(([ibge, name, sections, updatedAt, ballots, votes]) => {
        const [electorate, turnout, valid, blank, nullVotes] = ballots;
        return {
          ibge,
          name,
          electorate,
          turnout,
          votes,
          ballots: { valid, blank, null: nullVotes },
          sections: { total: sections, counted: sections },
          updatedAt,
        };
      });
  }
}
