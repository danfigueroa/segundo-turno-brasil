import type { ResultsResponse } from '@stb/contracts';
import {
  countedPercentage,
  STATE_CODES,
  STATES,
  type CountryResult,
  type MunicipalityResult,
  type Round,
  type StateCode,
  type Tally,
} from '@stb/domain';
import { cityRows, cityWins } from '../../lib/cities';
import { countryRows, countryStandings } from '../../lib/countries';
import {
  finalistResults,
  leadOf,
  leadOfVotes,
  type CandidateHue,
  type Finalist,
  type FinalistResult,
} from '../../lib/finalists';
import type { I18n } from '../../i18n/i18n';
import type { Messages } from '../../i18n/messages/pt-BR';
import { countryOf, resolveTally, selectionTitle, type Selection } from '../../lib/selection';
import { abstentionOf } from '../../lib/abstention';
import { BRAZIL_MAP } from '../map/brazil-map';
import type { MapArea, PictureMap } from './frame';
import type { StateMapShape } from '../state-map/state-maps';
import type { ContinentMapShape } from '../world-map/continent-maps';
import { winnerOf } from '../../lib/winner';
import { SHARE_PALETTE } from './palette';

/** "Lula lidera em" / "12 estados". */
export interface LeadCount {
  readonly hue: CandidateHue;
  readonly label: string;
  readonly value: string;
}

/** Everything the share image shows, already resolved for the current selection. */
export interface ShareContent {
  /** The language the content is written in, also for the numbers the video animates. */
  readonly i18n: I18n;
  readonly round: Round;
  /**
   * The president-elect, when sharing Brazil once the race is decided: the image then
   * reads "Lula vence" instead of "Brasil".
   */
  readonly winner: Finalist | undefined;
  /** "Presidente 2026 · 2º turno · Resultado final". */
  readonly subtitle: string;
  /** The place, or "Lula vence". */
  readonly title: string;
  /** The place, always. */
  readonly place: string;
  /** Nothing left to count. */
  readonly final: boolean;
  /** Next to whoever has more votes: "Venceu", "Mais votado" or "Lidera". */
  readonly badge: string;
  readonly results: readonly FinalistResult[];
  readonly leaderNumber: string | undefined;
  /** Votes of everyone else (first round), drawn gray in the bar. */
  readonly othersVotes: number;
  /** Bottom line of the card: margin and the others' share (first round) or the abstention. */
  readonly notes: readonly [string, string];
  /** 0–100. */
  readonly counted: number;
  /** "Fonte: TSE · 05/10, 12:51". */
  readonly source: string;
  /**
   * Brazil, with the states outside the selection faded; a state or a city on the state's
   * municipal map; a country abroad on the map of its continent.
   */
  readonly map: PictureMap;
  /**
   * How many states each finalist leads, within the region or the whole country; for a
   * state or a city, how many of the state's municipalities; for a country abroad, how many
   * countries.
   */
  readonly leadCounts: readonly LeadCount[];
  readonly siteUrl: string;
}

/** The selected state's municipalities and their map, to share the state or a city. */
export interface StateDetail {
  readonly cities: readonly MunicipalityResult[];
  readonly map: StateMapShape;
}

/** The countries abroad and the selected country's continent map, to share a country. */
export interface AbroadDetail {
  readonly countries: readonly CountryResult[];
  /** `undefined` while loading: the country is then shared on the map of Brazil. */
  readonly map: ContinentMapShape | undefined;
}

/** Radius of the marker of a country too small to see, as on the site's map. */
const MARKER_RADIUS = 9;

function statesText(count: number, withDistrict: boolean, { share }: Messages): string {
  const states = share.states(count);
  if (!withDistrict) return states;
  return count === 0 ? share.district : share.withDistrict(states);
}

/** "Lula lidera em", or "Lula venceu em" once there is nothing left to count. */
const leadLabel = (f: Finalist, final: boolean, { share }: Messages): string =>
  final ? share.wonIn(f.shortName) : share.leadsIn(f.shortName);

/** Leads per finalist; the Federal District is not a state, so it is named apart. */
function leadCountsOf(
  data: ResultsResponse,
  finalists: readonly Finalist[],
  codes: readonly StateCode[],
  { m }: I18n,
  final: boolean,
): LeadCount[] {
  const leaders = codes.map((code) => ({
    code,
    lead: leadOf(finalistResults(data.states[code], finalists)),
  }));
  return finalists.map((f) => {
    const led = leaders.filter(({ lead }) => lead?.leader.number === f.number);
    const district = led.some(({ code }) => code === 'DF');
    return {
      hue: f.hue,
      label: leadLabel(f, final, m),
      value: statesText(led.length - (district ? 1 : 0), district, m),
    };
  });
}

export function shareContentFrom(
  data: ResultsResponse,
  selection: Selection,
  finalists: readonly Finalist[],
  i18n: I18n,
  siteUrl: string,
  /** Needed for the municipal map; without it, a state or a city is drawn on Brazil's. */
  detail?: StateDetail,
  /** Needed to share a country abroad; without it, it is shared like abroad. */
  abroad?: AbroadDetail,
): ShareContent {
  const cities = detail?.cities;
  const countries = abroad?.countries;
  const tally = resolveTally(data, selection, cities, countries);
  const results = finalistResults(tally, finalists);
  const lead = leadOf(results);
  const counted = countedPercentage(tally);
  const final = data.round === 1 || counted >= 100;

  const finalistNumbers = new Set(finalists.map((f) => f.number));
  const others = tally.candidates.filter((c) => !finalistNumbers.has(c.number));
  const othersShare = others.reduce((sum, c) => sum + c.share, 0);

  const fillOfLead = (scopeLead: ReturnType<typeof leadOf>) => {
    const fill = scopeLead
      ? SHARE_PALETTE.ramps[scopeLead.hue][scopeLead.intensity - 1]
      : undefined;
    return fill ?? SHARE_PALETTE.mapEmpty;
  };
  const fillOf = (scopeTally: Tally) => fillOfLead(leadOf(finalistResults(scopeTally, finalists)));
  const focus = new Set(
    STATE_CODES.filter(
      (code) =>
        selection.kind === 'country' ||
        selection.kind === 'abroad' ||
        selection.kind === 'abroadCountry' ||
        (selection.kind === 'region' && STATES[code].region === selection.code) ||
        (selection.kind === 'state' && selection.code === code) ||
        (selection.kind === 'city' && selection.state === code),
    ),
  );
  const countScope =
    selection.kind === 'region' ? STATE_CODES.filter((code) => focus.has(code)) : STATE_CODES;

  const municipalMap =
    detail && (selection.kind === 'state' || selection.kind === 'city')
      ? municipalMapOf(detail, selection.kind === 'city' ? selection.ibge : undefined, (votes) =>
          fillOfLead(leadOfVotes(votes, finalists)),
        )
      : undefined;
  const cityLeadCounts =
    municipalMap && cities ? cityLeadCountsOf(cities, finalists, i18n, final) : undefined;

  const country = countryOf(selection, countries);
  const continentMap =
    country && abroad?.map
      ? continentMapOf(abroad.map, abroad.countries, country, (votes) =>
          fillOfLead(leadOfVotes(votes, finalists)),
        )
      : undefined;
  const countryLeadCounts =
    countries && country ? countryLeadCountsOf(countries, finalists, i18n, final) : undefined;

  const winner = selection.kind === 'country' ? winnerOf(data, finalists) : undefined;
  const { updatedAt } = tally;
  const { m, f } = i18n;
  const place = selectionTitle(selection, i18n, cities, countries);
  const abstention = abstentionOf(tally);
  const status = final ? m.share.final : m.share.live;
  const [selectedState] = focus.size === 1 ? focus : [];
  return {
    i18n,
    round: data.round,
    winner,
    subtitle: [
      `${m.elections.offices.presidente} 2026`,
      m.round.labels[data.round],
      status.charAt(0).toLocaleUpperCase(i18n.locale) + status.slice(1),
    ].join(' · '),
    title: winner ? m.share.wins(winner.shortName) : place,
    place,
    final,
    badge: winner ? m.result.won : final ? m.result.mostVoted : m.result.leads,
    results,
    leaderNumber: lead?.leader.number,
    othersVotes: others.reduce((sum, c) => sum + c.votes, 0),
    notes: [
      lead ? m.share.difference(f.points(lead.margin)) : m.common.noVotes,
      others.length > 0
        ? m.share.others(f.percent(othersShare))
        : abstention === undefined
          ? ''
          : `${m.result.abstention}: ${f.percent(abstention)}`,
    ],
    counted,
    source: final
      ? m.share.sourceFinal(f.date(updatedAt), f.time(updatedAt))
      : m.share.sourceLive(f.time(updatedAt)),
    map: municipalMap ??
      continentMap ?? {
        viewBox: BRAZIL_MAP.viewBox,
        areas: STATE_CODES.map((code) => ({
          d: BRAZIL_MAP.states[code].d,
          fill: fillOf(data.states[code]),
          alpha: focus.has(code) ? 1 : 0.25,
        })),
        selected: selectedState && BRAZIL_MAP.states[selectedState].d,
      },
    leadCounts:
      cityLeadCounts ?? countryLeadCounts ?? leadCountsOf(data, finalists, countScope, i18n, final),
    siteUrl,
  };
}

function municipalMapOf(
  { cities, map }: StateDetail,
  selected: string | undefined,
  fillOf: (votes: MunicipalityResult['votes']) => string,
): PictureMap {
  const byIbge = new Map(cities.map((c) => [c.ibge, c]));
  return {
    viewBox: map.viewBox,
    areas: Object.entries(map.cities).map(([ibge, d]): MapArea => {
      const city = byIbge.get(ibge);
      return { d, fill: city ? fillOf(city.votes) : SHARE_PALETTE.mapEmpty };
    }),
    selected: selected && map.cities[selected],
  };
}

function cityLeadCountsOf(
  cities: readonly MunicipalityResult[],
  finalists: readonly Finalist[],
  { m }: I18n,
  final: boolean,
): LeadCount[] {
  const wins = cityWins(cityRows(cities, finalists), finalists);
  return finalists.map((f) => ({
    hue: f.hue,
    label: leadLabel(f, final, m),
    value: m.lists.cities(wins[f.number] ?? 0),
  }));
}

/**
 * The continent of the selected country, as on the site: countries with polling stations
 * colored by leader, the others lighter, Brazil darker and tiny countries of the continent
 * with a round marker.
 */
function continentMapOf(
  map: ContinentMapShape,
  countries: readonly CountryResult[],
  selected: CountryResult,
  fillOf: (votes: CountryResult['votes']) => string,
): PictureMap {
  const byName = new Map(countries.map((c) => [c.name, c]));
  const fill = (name: string | undefined, brazil: boolean | undefined) => {
    const country = name ? byName.get(name) : undefined;
    if (country) return fillOf(country.votes);
    return brazil ? SHARE_PALETTE.mapBrazil : SHARE_PALETTE.mapOther;
  };
  const markers = map.countries.flatMap((shape) => {
    const country = shape.name ? byName.get(shape.name) : undefined;
    const [x, y] = shape.label ?? [];
    if (!shape.tiny || !country || country.continent !== selected.continent) return [];
    if (x === undefined || y === undefined) return [];
    return [{ name: country.name, d: circle(x, y, MARKER_RADIUS), fill: fillOf(country.votes) }];
  });
  const shapes = [
    ...map.countries.map((shape) => ({
      name: shape.name,
      d: shape.d,
      fill: fill(shape.name, shape.brazil),
    })),
    ...markers,
  ];
  // A tiny country is outlined by its marker, the others by their shape.
  const outline =
    markers.find((m) => m.name === selected.name) ?? shapes.find((s) => s.name === selected.name);
  return {
    viewBox: map.viewBox,
    areas: shapes.map(({ d, fill }) => ({ d, fill })),
    selected: outline?.d,
  };
}

/** SVG path of a circle, for `Path2D`. */
function circle(x: number, y: number, r: number): string {
  return `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
}

function countryLeadCountsOf(
  countries: readonly CountryResult[],
  finalists: readonly Finalist[],
  { m }: I18n,
  final: boolean,
): LeadCount[] {
  const { wins } = countryStandings(countryRows(countries, finalists), finalists);
  return finalists.map((f) => ({
    hue: f.hue,
    label: leadLabel(f, final, m),
    value: m.lists.countries(wins[f.number] ?? 0),
  }));
}
