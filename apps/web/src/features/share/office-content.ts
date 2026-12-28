import { abstentionShare, OFFICE_INFO, shareOf, type Office, type Race } from '@stb/domain';
import type { I18n } from '../../i18n/i18n';
import { formatName } from '../../lib/format';
import { candidateTag, rankedCandidates } from '../elections/model';
import { OTHERS, partyColor, partyGroup } from '../elections/parties';
import type { MapArea, PictureMap } from './frame';
import { SHARE_PALETTE } from './palette';

/** A candidate, or a party where seats go to parties. */
export interface OfficeRow {
  readonly key: string;
  readonly name: string;
  /** The candidate's party; a party's row has none. */
  readonly party: string | undefined;
  readonly tag: string | undefined;
  readonly won: boolean;
  readonly color: string;
  /** Percentage of the valid votes, 0–100; `undefined` for annulled votes. */
  readonly share: number | undefined;
  readonly seats: number | undefined;
  readonly votes: number;
  /** Length of the bar, 0–1. */
  readonly bar: number;
}

/** Everything the image of an office shows. */
export interface OfficeContent {
  readonly i18n: I18n;
  readonly title: string;
  /** "Governadores 2026 · 2º turno". */
  readonly subtitle: string;
  /** Title of the rows, for parties: "Eleitos por partido". */
  readonly heading: string | undefined;
  readonly rows: readonly OfficeRow[];
  readonly notes: readonly string[];
  readonly map: PictureMap | undefined;
  readonly mapTitle: string;
  /** Places per party on the map, most first. */
  readonly legend: readonly { readonly name: string; readonly color: string; count: string }[];
  readonly source: string;
  readonly siteUrl: string;
}

/** A place on the page's map and the parties that color it. */
export interface OfficeShape {
  readonly place: string;
  readonly d: string;
  readonly parties: readonly string[];
  /** Middle of the place, where the halves of two parties meet. */
  readonly center?: readonly number[] | undefined;
}

export interface OfficeSource {
  readonly office: Office;
  readonly title: string;
  readonly race: Race;
  /** The whole country, which adds up the states or cities. */
  readonly country: boolean;
  /** Names the round when the office had a runoff here. */
  readonly rounds: number;
  readonly viewBox: string | undefined;
  readonly shapes: readonly OfficeShape[];
  readonly selected: string | undefined;
  readonly mapTitle: string;
  readonly siteUrl: string;
}

/** Rows and legend entries that fit the image. */
const MAX_ROWS = 4;

function partyRows(race: Race): OfficeRow[] {
  const anySeat = race.parties.some((p) => p.seats > 0);
  const most = Math.max(...race.parties.map((p) => (anySeat ? p.seats : p.votes)), 1);
  return race.parties
    .filter((p) => p.votes > 0 || p.seats > 0)
    .map((p) => ({
      key: p.party,
      name: p.party,
      party: undefined,
      tag: undefined,
      won: false,
      color: partyColor(p.party),
      share: shareOf(p.votes, race),
      seats: anySeat ? p.seats : undefined,
      votes: p.votes,
      bar: (anySeat ? p.seats : p.votes) / most,
    }));
}

function candidateRows(race: Race, i18n: I18n): OfficeRow[] {
  return rankedCandidates(race).map((c) => {
    const share = shareOf(c.votes, race);
    return {
      key: c.number,
      name: formatName(c.name),
      party: c.party,
      tag: candidateTag(c, false, i18n.m),
      won: c.status === 'elected' && !c.annulled,
      color: partyColor(c.party),
      share: c.annulled ? undefined : share,
      seats: undefined,
      votes: c.votes,
      bar: c.annulled ? 0 : share / 100,
    };
  });
}

function areaOf({ d, parties: [first, second], center }: OfficeShape): MapArea {
  if (!first) return { d, fill: SHARE_PALETTE.mapEmpty };
  return {
    d,
    fill: partyColor(first),
    second: second && center ? { fill: partyColor(second), at: center } : undefined,
  };
}

/** The same legend as the page's map: places per party, the ones without a color together. */
function legendOf(shapes: readonly OfficeShape[], { m, f }: I18n): OfficeContent['legend'] {
  const counts = new Map<string, number>();
  for (const { parties } of shapes) {
    for (const group of new Set(parties.map(partyGroup))) {
      counts.set(group, (counts.get(group) ?? 0) + 1);
    }
  }
  const colored = [...counts].filter(([group]) => group !== OTHERS);
  return colored
    .toSorted(([, a], [, b]) => b - a)
    .slice(0, MAX_ROWS)
    .map(([name, count]) => ({
      name: name === OTHERS ? m.elections.otherParties : name,
      color: partyColor(name),
      count: f.votes(count),
    }));
}

/** The office page's result for the share image. */
export function officeContentFrom(source: OfficeSource, i18n: I18n): OfficeContent {
  const { m, f } = i18n;
  const { office, race, country } = source;
  const byParty = race.parties.length > 0;
  const anySeat = race.parties.some((p) => p.seats > 0);
  const { year, system } = OFFICE_INFO[office];
  const blankAndNull = race.blank + race.null;
  const ballots = race.valid + blankAndNull;
  const firstRoundOnly = country && system === 'majority' && office !== 'senador';
  return {
    i18n,
    title: source.title,
    subtitle: [
      `${m.elections.offices[office]} ${year}`,
      source.rounds > 1 && m.round.labels[race.round],
    ]
      .filter(Boolean)
      .join(' · '),
    heading: byParty ? (anySeat ? m.elections.byParty : m.elections.votesByParty) : undefined,
    rows: (byParty ? partyRows(race) : candidateRows(race, i18n)).slice(0, MAX_ROWS),
    notes: [
      `${m.result.abstention}: ${f.percent(abstentionShare(race))}`,
      firstRoundOnly
        ? m.elections.firstRoundVotes.replace(/[.。]$/, '')
        : ballots > 0
          ? `${m.result.blankAndNull}: ${f.percent((blankAndNull / ballots) * 100)}`
          : '',
    ],
    map: source.viewBox
      ? {
          viewBox: source.viewBox,
          areas: source.shapes.map(areaOf),
          selected: source.shapes.find((s) => s.place === source.selected)?.d,
        }
      : undefined,
    mapTitle: source.mapTitle,
    legend: legendOf(source.shapes, i18n),
    source: m.elections.source,
    siteUrl: source.siteUrl,
  };
}
