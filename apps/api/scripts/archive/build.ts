/**
 * Archives closed elections from the TSE open data, so the site never asks the TSE for
 * them again (ADR 0032):
 *
 * - `apps/web/public/data/<year>/<office>/{br,<uf>}.json`: every office but the
 *   presidency, served as static files;
 * - `apps/api/src/adapters/archive/data/<election>-{results,abroad,cities}.generated.json`:
 *   both 2026 presidential rounds, bundled with the API.
 *
 *   pnpm --filter @stb/api archive:build <folder>
 *
 * The packages (~490 MB) are downloaded to `<folder>` unless they are already there. Each
 * state is read by a process of its own. Needs `unzip`.
 */
import { execFile } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  electionOverviewSchema,
  electionStateSchema,
  encodeRace,
  encodeTurnout,
  type ElectionStateFile,
  type RaceRow,
} from '@stb/contracts';
import {
  isStateCode,
  OFFICE_INFO,
  OFFICES,
  STATE_CODES,
  sumRaces,
  type Office,
  type Round,
  type StateCode,
} from '@stb/domain';
import { mayorsSummary, PlaceTotals, toRace, unaccountedVotes } from './aggregate';
import { readRows, type Row } from './csv';
import { fetchTseFile, resultFileSchema } from './result-file';
import { createLimiter } from '../../src/adapters/tse/limiter';
import { tseResultsUrl } from '../../src/adapters/tse/http-loader';
import { TseAbroadSource } from '../../src/adapters/tse/tse-abroad-source';
import { TseResultsSource } from '../../src/adapters/tse/tse-results-source';

const OPEN_DATA = 'https://cdn.tse.jus.br/estatistica/sead/odsele';
const RESULTS = 'https://resultados.tse.jus.br/oficial';
const PACKAGES = [
  'votacao_candidato_munzona',
  'votacao_partido_munzona',
  'detalhe_votacao_munzona',
  'consulta_vagas',
] as const;
const YEARS = [2024, 2026] as const;
type Year = (typeof YEARS)[number];

/** Regular elections only: later supplementary ones share the same files. */
const ELECTIONS: Record<Year, Partial<Record<string, Round>>> = {
  2024: { '619': 1, '620': 2 },
  2026: { '6259': 1, '6260': 2 },
};
const PRESIDENTIAL: Partial<Record<string, Round>> = { '6257': 1, '6258': 2 };
/** Lists of municipalities, with the IBGE code of each TSE one. */
const MUNICIPALITIES: Record<Year, string> = {
  2024: `${RESULTS}/ele2024/619/config/mun-e000619-cm.json`,
  2026: `${RESULTS}/ele2026/6259/config/mun-e006259-cm.json`,
};
const OFFICE_BY_CODE: Partial<Record<string, Office>> = {
  '3': 'governador',
  '5': 'senador',
  '6': 'deputado-federal',
  '7': 'deputado-estadual',
  // The Federal District's own house.
  '8': 'deputado-estadual',
  '11': 'prefeito',
  '13': 'vereador',
};

const WEB_DATA = fileURLToPath(new URL('../../../web/public/data/', import.meta.url));
const API_DATA = fileURLToPath(new URL('../../src/adapters/archive/data/', import.meta.url));

async function download(url: string, target: string): Promise<void> {
  if (existsSync(target)) return;
  console.log(`Downloading ${url}`);
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`);
  // Renamed once complete, so an interrupted download is not taken for a whole one.
  await pipeline(Readable.fromWeb(response.body), createWriteStream(`${target}.part`));
  await rename(`${target}.part`, target);
}

const zipOf = (folder: string, name: string, year: Year) =>
  path.join(folder, `${name}_${year}.zip`);
const citiesFile = (folder: string, year: Year) => path.join(folder, `cities_${year}.json`);

interface City {
  readonly ibge: string;
  readonly name: string;
}

/** TSE code → IBGE code and name, for the municipalities of a state. */
async function readCities(folder: string, year: Year, uf: string): Promise<Map<string, City>> {
  const file = JSON.parse(await readFile(citiesFile(folder, year), 'utf8')) as {
    abr: { cd: string; mu: { cd: string; cdi: string; nm: string }[] }[];
  };
  const state = file.abr.find((s) => s.cd === uf.toLowerCase());
  return new Map((state?.mu ?? []).map((m) => [m.cd, { ibge: m.cdi, name: m.nm }]));
}

/** Results file of a 2024 municipal race. */
function cityResultUrl(office: 'prefeito' | 'vereador', round: Round, uf: string, code: string) {
  const election = round === 1 ? '619' : '620';
  const officeCode = office === 'prefeito' ? '0011' : '0013';
  const state = uf.toLowerCase();
  return `${RESULTS}/ele2024/${election}/dados/${state}/${state}${code}-c${officeCode}-e000${election}-u.json`;
}

/** Totals by office (or presidential election), round and place, created when asked for. */
class Places<Kind extends string> {
  private readonly places = new Map<
    string,
    { readonly key: readonly [Kind, Round, string]; readonly place: PlaceTotals }
  >();

  at(...key: [Kind, Round, string]): PlaceTotals {
    const id = key.join('|');
    let entry = this.places.get(id);
    if (!entry) this.places.set(id, (entry = { key, place: new PlaceTotals() }));
    return entry.place;
  }

  has(...key: [Kind, Round, string]): boolean {
    return this.places.has(key.join('|'));
  }

  forEach(use: (place: PlaceTotals, ...key: [Kind, Round, string]) => void): void {
    for (const { key, place } of this.places.values()) use(place, ...key);
  }
}

const cityCode = (row: Row) => row('CD_MUNICIPIO').padStart(5, '0');

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value)}\n`);
}

/** Writes the files of every office of one state in one year. */
async function buildState(folder: string, year: Year, uf: StateCode): Promise<void> {
  const cities = await readCities(folder, year, uf);
  const places = new Places<Office>();
  const seats = new Map<string, number>();
  const member = (name: string) => `${name}_${year}_${uf}.csv`;

  const inRace = (row: Row, use: (office: Office, round: Round, city: string) => void) => {
    const round = ELECTIONS[year][row('CD_ELEICAO')];
    const office = OFFICE_BY_CODE[row('CD_CARGO')];
    if (round && office && OFFICE_INFO[office].year === year) use(office, round, cityCode(row));
  };
  const read = (name: (typeof PACKAGES)[number], add: (place: PlaceTotals, row: Row) => void) =>
    readRows(zipOf(folder, name, year), member(name), (row) =>
      inRace(row, (office, round, city) => {
        add(places.at(office, round, city), row);
        if (OFFICE_INFO[office].district === 'state') add(places.at(office, round, uf), row);
      }),
    );

  await Promise.all([
    read('votacao_candidato_munzona', (place, row) => place.addCandidate(row)),
    read('votacao_partido_munzona', (place, row) => place.addParty(row)),
    read('detalhe_votacao_munzona', (place, row) => place.addTurnout(row)),
    readRows(zipOf(folder, 'consulta_vagas', year), member('consulta_vagas'), (row) => {
      const office = OFFICE_BY_CODE[row('CD_CARGO')];
      if (office && ELECTIONS[year][row('CD_ELEICAO')]) {
        seats.set(`${office}|${row('SG_UE')}`, Number(row('QT_VAGA')));
      }
    }),
  ]);

  // The open data has the turnout but not the candidates of a few cities.
  for (const office of year === 2024 ? (['prefeito', 'vereador'] as const) : []) {
    for (const round of [1, 2] as const) {
      for (const code of cities.keys()) {
        if (!places.has(office, round, code)) continue;
        const place = places.at(office, round, code);
        if (place.candidates.size === 0) {
          const file = await fetchTseFile(cityResultUrl(office, round, uf, code), folder);
          place.addResultFile(resultFileSchema.parse(file));
        }
      }
    }
  }
  const mismatches: string[] = [];
  places.forEach((place, office, round, unit) => {
    const { system } = OFFICE_INFO[office];
    const missing = unaccountedVotes(place, system);
    if (missing !== 0)
      mismatches.push(
        `${office} ${round} ${uf} ${unit}: ${missing} of ${place.turnout.valid} votes`,
      );
  });
  if (mismatches.length > 0) throw new Error(`Votes missing:\n${mismatches.join('\n')}`);

  for (const office of OFFICES) {
    const { system, district, year: officeYear } = OFFICE_INFO[office];
    if (officeYear !== year) continue;
    const rounds = ([1, 2] as const).filter(
      (round) => district === 'city' || places.has(office, round, uf),
    );
    const seatsOf = (unit: string) => {
      const value = seats.get(`${office}|${unit}`);
      if (value === undefined) throw new Error(`${office} ${unit}: no number of seats`);
      return value;
    };
    const names: Record<string, string> = {};
    const file: ElectionStateFile = { year, office, uf, races: [], names };

    if (district === 'state') {
      file.races = rounds.map((round) =>
        encodeRace(toRace(places.at(office, round, uf), { round, seats: seatsOf(uf), system })),
      );
      const votesByRound: NonNullable<ElectionStateFile['votes']> = {};
      for (const round of rounds) {
        const votes: NonNullable<(typeof votesByRound)[Round]> = {};
        for (const [code, city] of cities) {
          if (!places.has(office, round, code)) continue;
          const place = places.at(office, round, code);
          names[city.ibge] = city.name;
          votes[city.ibge] = [
            encodeTurnout(place.turnout),
            system === 'majority' ? place.votesByNumber() : place.votesByParty(),
          ];
        }
        votesByRound[round] = votes;
      }
      file.votes = votesByRound;
    } else {
      const byCity = [...cities].flatMap(([code, city]) => {
        const races = rounds
          .filter((round) => places.has(office, round, code))
          .map((round) =>
            toRace(places.at(office, round, code), {
              round,
              seats: seatsOf(code),
              system,
              electedOnly: system === 'proportional',
            }),
          );
        return races.length > 0 ? [{ city, races }] : [];
      });
      if (byCity.length === 0) continue; // The Federal District has neither.
      const cityRaces: Record<string, RaceRow[]> = {};
      for (const { city, races } of byCity) {
        names[city.ibge] = city.name;
        cityRaces[city.ibge] = races.map(encodeRace);
      }
      file.cityRaces = cityRaces;
      const all = byCity.map((c) => c.races);
      file.races = [encodeRace(system === 'majority' ? mayorsSummary(all) : sumRaces(all.flat()))];
    }
    await writeJson(
      path.join(WEB_DATA, String(year), office, `${uf.toLowerCase()}.json`),
      electionStateSchema.parse(file),
    );
  }
}

/** Presidential votes by municipality, in the compact form the API archive reads. */
async function buildPresidential(folder: string): Promise<void> {
  const places = new Places<'presidente'>();
  const inRace = (add: (place: PlaceTotals, row: Row) => void) => (row: Row) => {
    const round = PRESIDENTIAL[row('CD_ELEICAO')];
    if (round && row('CD_CARGO') === '1') add(places.at('presidente', round, cityCode(row)), row);
  };
  await Promise.all([
    readRows(
      zipOf(folder, 'votacao_candidato_munzona', 2026),
      'votacao_candidato_munzona_2026_BR.csv',
      inRace((place, row) => place.addCandidate(row)),
    ),
    readRows(
      zipOf(folder, 'detalhe_votacao_munzona', 2026),
      'detalhe_votacao_munzona_2026_BR.csv',
      inRace((place, row) => place.addTurnout(row)),
    ),
  ]);
  for (const [election, round = 1] of Object.entries(PRESIDENTIAL)) {
    const states: Record<string, unknown[]> = {};
    for (const uf of STATE_CODES) {
      states[uf] = [...(await readCities(folder, 2026, uf))].map(([code, { ibge, name }]) => {
        if (!places.has('presidente', round, code))
          throw new Error(`${election} ${uf} ${name}: no votes`);
        const place = places.at('presidente', round, code);
        if (unaccountedVotes(place, 'majority') !== 0)
          throw new Error(`${uf} ${name}: votes missing`);
        return [
          ibge,
          name,
          place.sections,
          place.updatedAt,
          encodeTurnout(place.turnout),
          place.votesByNumber(),
        ];
      });
    }
    await writeJson(path.join(API_DATA, `${election}-cities.generated.json`), states);
  }
}

/** National, state and abroad results of the presidential rounds, from the TSE files. */
async function buildPresidentialSnapshots(folder: string): Promise<void> {
  const limit = createLimiter(4);
  for (const election of Object.keys(PRESIDENTIAL)) {
    const load = (scope: string) =>
      limit(() => fetchTseFile(tseResultsUrl(`${RESULTS}/ele2026`, election, scope), folder));
    const target = (name: string) => path.join(API_DATA, `${election}-${name}.generated.json`);
    await writeJson(target('results'), await new TseResultsSource(load).fetchSnapshot());
    await writeJson(target('abroad'), await new TseAbroadSource(load).fetchAbroad());
  }
}

/** Gathers the races of every state into the national file of each office. */
async function buildOverviews(): Promise<void> {
  for (const office of OFFICES) {
    const { year, system } = OFFICE_INFO[office];
    const folder = path.join(WEB_DATA, String(year), office);
    const states: Partial<Record<StateCode, RaceRow[]>> = {};
    for (const uf of STATE_CODES) {
      const file = path.join(folder, `${uf.toLowerCase()}.json`);
      if (!existsSync(file)) continue;
      const { races } = electionStateSchema.parse(JSON.parse(await readFile(file, 'utf8')));
      // Hundreds of deputy candidates per state: the national page only needs the parties.
      states[uf] = system === 'majority' ? races : races.map(({ candidates: _, ...race }) => race);
    }
    await writeJson(
      path.join(folder, 'br.json'),
      electionOverviewSchema.parse({ year, office, states }),
    );
  }
}

/** Runs this script again for each job, a few at a time. */
async function runJobs(folder: string, jobs: readonly string[]): Promise<void> {
  const run = promisify(execFile);
  const queue = [...jobs];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const args = [...process.execArgv, fileURLToPath(import.meta.url), folder, job];
      await run(process.execPath, args);
      console.log(`Done: ${job}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, worker));
}

const [folder, job] = process.argv.slice(2);
if (!folder) throw new Error('Usage: archive:build <folder for the TSE packages>');

if (job === 'presidential') {
  await buildPresidential(folder);
  await buildPresidentialSnapshots(folder);
} else if (job) {
  const [year, uf = ''] = job.split('-');
  if (!isStateCode(uf)) throw new Error(`Unknown state "${uf}"`);
  await buildState(folder, year === '2024' ? 2024 : 2026, uf);
} else {
  await mkdir(folder, { recursive: true });
  for (const year of YEARS) {
    await download(MUNICIPALITIES[year], citiesFile(folder, year));
    for (const name of PACKAGES) {
      await download(`${OPEN_DATA}/${name}/${name}_${year}.zip`, zipOf(folder, name, year));
    }
  }
  // Biggest first, so a long one does not start last.
  const ufs = ['SP', 'MG', 'RS', 'RJ', 'BA', 'PR', ...STATE_CODES].filter(
    (uf, at, all) => all.indexOf(uf) === at,
  );
  await runJobs(folder, [
    'presidential',
    ...ufs.map((uf) => `2026-${uf}`),
    // The Federal District votes in no municipal election.
    ...ufs.filter((uf) => uf !== 'DF').map((uf) => `2024-${uf}`),
  ]);
  await buildOverviews();
}
