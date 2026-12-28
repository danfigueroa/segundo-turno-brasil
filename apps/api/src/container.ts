import { archiveOf } from './adapters/archive/archive-files';
import {
  ArchiveAbroadSource,
  ArchiveCitiesSource,
  ArchiveResultsSource,
} from './adapters/archive/archive-sources';
import { BlobHistoryStore, type BlobCredentials } from './adapters/history/blob-history-store';
import { MemoryHistoryStore } from './adapters/history/memory-history-store';
import { SimulatedAbroadSource } from './adapters/simulation/simulated-abroad-source';
import { SimulatedCitiesSource } from './adapters/simulation/simulated-cities-source';
import { SimulatedResultsSource } from './adapters/simulation/simulated-results-source';
import { createFixtureCityFiles, createFixtureLoader } from './adapters/tse/fixture-loader';
import { createHttpCityFiles, createHttpLoader } from './adapters/tse/http-loader';
import { createLimiter } from './adapters/tse/limiter';
import { TseAbroadSource } from './adapters/tse/tse-abroad-source';
import { TseCitiesSource } from './adapters/tse/tse-cities-source';
import { TseResultsSource } from './adapters/tse/tse-results-source';
import type { Round } from '@stb/domain';
import type { Config } from './config';
import { createAbroadHandler } from './http/abroad-handler';
import { createCitiesHandler } from './http/cities-handler';
import { createHistoryHandler } from './http/history-handler';
import { currentOidcToken } from './http/request-context';
import { createResultsHandler, type Handler } from './http/results-handler';
import { waitUntil } from './http/wait-until';
import type { AbroadSource } from './ports/abroad-source';
import type { CitiesSource } from './ports/cities-source';
import type { HistoryStore } from './ports/history-store';
import type { ResultsSource } from './ports/results-source';
import { GetAbroad } from './use-cases/get-abroad';
import { GetCities } from './use-cases/get-cities';
import { GetHistory } from './use-cases/get-history';
import { GetResults } from './use-cases/get-results';
import { RecordHistory, recordingSource } from './use-cases/record-history';

/**
 * Simultaneous TSE requests of an instance, across every loader: a cold refresh of
 * several states at once queues instead of opening hundreds of connections.
 */
const TSE_REQUESTS = createLimiter(64);

function tseLoader(config: Config, electionCode: string) {
  return createHttpLoader({
    baseUrl: config.TSE_BASE_URL,
    electionCode,
    timeoutMs: config.TSE_TIMEOUT_MS,
    limit: TSE_REQUESTS,
  });
}

/** A closed election comes from the archive, any other from the TSE (ADR 0032). */
function officialResults(config: Config, electionCode: string): ResultsSource {
  const archive = archiveOf(electionCode);
  return archive
    ? new ArchiveResultsSource(archive)
    : new TseResultsSource(tseLoader(config, electionCode));
}

function officialAbroad(config: Config, electionCode: string): AbroadSource {
  const archive = archiveOf(electionCode);
  return archive
    ? new ArchiveAbroadSource(archive)
    : new TseAbroadSource(tseLoader(config, electionCode));
}

function officialCities(config: Config, electionCode: string): CitiesSource {
  const archive = archiveOf(electionCode);
  return archive
    ? new ArchiveCitiesSource(archive)
    : new TseCitiesSource(
        createHttpCityFiles({
          baseUrl: config.TSE_BASE_URL,
          electionCode,
          timeoutMs: config.TSE_TIMEOUT_MS,
          limit: TSE_REQUESTS,
        }),
      );
}

/** Rounds that no longer change: the first one, and the runoff once it is archived. */
export function finalRoundsOf(config: Config): ReadonlySet<Round> {
  const runoffClosed = config.DATA_SOURCE === 'tse' && archiveOf(config.TSE_ELECTION_CODE);
  return new Set<Round>(runoffClosed ? [1, 2] : [1]);
}

/** Where each round's results come from, according to `DATA_SOURCE`. */
export function createSources(
  config: Config,
  now: () => number = Date.now,
): Record<Round, ResultsSource> {
  if (config.DATA_SOURCE === 'tse') {
    return {
      1: officialResults(config, config.TSE_FIRST_ROUND_ELECTION_CODE),
      2: officialResults(config, config.TSE_ELECTION_CODE),
    };
  }

  const firstRound = new TseResultsSource(createFixtureLoader(config.FIXTURES_DIR));
  const runoff =
    config.DATA_SOURCE === 'simulation'
      ? new SimulatedResultsSource(firstRound, {
          durationMs: config.SIMULATION_DURATION_MINUTES * 60_000,
          startedAt: now(),
          now,
        })
      : firstRound;
  return { 1: firstRound, 2: runoff };
}

/** Where each round's breakdown by country comes from, according to `DATA_SOURCE`. */
export function createAbroadSources(
  config: Config,
  now: () => number = Date.now,
): Record<Round, AbroadSource> {
  if (config.DATA_SOURCE === 'tse') {
    return {
      1: officialAbroad(config, config.TSE_FIRST_ROUND_ELECTION_CODE),
      2: officialAbroad(config, config.TSE_ELECTION_CODE),
    };
  }

  const firstRound = new TseAbroadSource(createFixtureLoader(config.FIXTURES_DIR));
  const runoff =
    config.DATA_SOURCE === 'simulation'
      ? new SimulatedAbroadSource(firstRound, {
          durationMs: config.SIMULATION_DURATION_MINUTES * 60_000,
          startedAt: now(),
          now,
        })
      : firstRound;
  return { 1: firstRound, 2: runoff };
}

/** Where each round's breakdown by municipality comes from, according to `DATA_SOURCE`. */
export function createCitiesSources(
  config: Config,
  now: () => number = Date.now,
): Record<Round, CitiesSource> {
  if (config.DATA_SOURCE === 'tse') {
    return {
      1: officialCities(config, config.TSE_FIRST_ROUND_ELECTION_CODE),
      2: officialCities(config, config.TSE_ELECTION_CODE),
    };
  }

  const firstRound = new TseCitiesSource(createFixtureCityFiles(config.FIXTURES_DIR));
  const runoff =
    config.DATA_SOURCE === 'simulation'
      ? new SimulatedCitiesSource(firstRound, {
          durationMs: config.SIMULATION_DURATION_MINUTES * 60_000,
          startedAt: now(),
          now,
        })
      : firstRound;
  return { 1: firstRound, 2: runoff };
}

/** Blob credentials from the environment: the static token wins over OIDC. */
function blobCredentials(config: Config): (() => BlobCredentials) | undefined {
  const { BLOB_READ_WRITE_TOKEN: token, BLOB_STORE_ID: storeId } = config;
  if (token) return () => ({ token });
  if (!storeId) return undefined;
  return () => {
    const oidcToken = currentOidcToken();
    return oidcToken ? { storeId, oidcToken } : { storeId };
  };
}

/**
 * Where the runoff count history lives: Vercel Blob for the live TSE count when Blob
 * credentials are set, memory otherwise (so simulations never touch the real history).
 */
export function createHistoryStore(config: Config): HistoryStore {
  const credentials = blobCredentials(config);
  if (config.DATA_SOURCE === 'tse' && credentials) {
    return new BlobHistoryStore({
      pathname: `history/${config.TSE_ELECTION_CODE}.json`,
      credentials,
    });
  }
  return new MemoryHistoryStore();
}

export interface Routes {
  readonly '/api/results': Handler;
  readonly '/api/abroad': Handler;
  readonly '/api/cities': Handler;
  readonly '/api/history': Handler;
}

/** Composition root: wires adapters, use cases and HTTP handlers. */
export function createRoutes(config: Config): Routes {
  const sources = createSources(config);
  const abroadSources = createAbroadSources(config);
  const citiesSources = createCitiesSources(config);
  const historyStore = createHistoryStore(config);
  const finalRounds = finalRoundsOf(config);
  const logError = (event: string, round: Round) => (error: unknown) =>
    console.error(JSON.stringify({ event, round, error: String(error) }));
  const recorder = new RecordHistory(historyStore, {
    onError: logError('history_write_failed', 2),
  });
  const resultSources: Record<Round, ResultsSource> = {
    1: sources[1],
    // A closed count has nothing left to record.
    2: finalRounds.has(2) ? sources[2] : recordingSource(sources[2], recorder, waitUntil),
  };
  // How long an instance reuses what it fetched: below each endpoint's CDN cache (ADR 0031).
  const results = (round: Round) =>
    new GetResults(resultSources[round], {
      onError: logError('results_fetch_failed', round),
      reuseForMs: 10_000,
    });
  const abroad = (round: Round) =>
    new GetAbroad(abroadSources[round], {
      onError: logError('abroad_fetch_failed', round),
      reuseForMs: 20_000,
    });
  const cities = (round: Round) =>
    new GetCities(citiesSources[round], {
      onError: logError('cities_fetch_failed', round),
      reuseForMs: 20_000,
    });
  return {
    '/api/results': createResultsHandler({ 1: results(1), 2: results(2) }, finalRounds),
    '/api/abroad': createAbroadHandler({ 1: abroad(1), 2: abroad(2) }, finalRounds),
    '/api/cities': createCitiesHandler({ 1: cities(1), 2: cities(2) }, finalRounds),
    '/api/history': createHistoryHandler(
      new GetHistory(historyStore, {
        onError: logError('history_read_failed', 2),
        reuseForMs: 30_000,
      }),
    ),
  };
}
