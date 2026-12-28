import { decodeRace } from '@stb/contracts';
import {
  abstentionShare,
  isStateCode,
  OFFICE_INFO,
  shareOf,
  STATES,
  type Race,
  type Round,
} from '@stb/domain';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useElectionOverview, useElectionState } from '../../api/elections';
import { HoverResult } from '../../components/MapHover';
import { useI18n } from '../../i18n/i18n-context';
import { ElectionNav } from '../../layout/ElectionNav';
import { Footer } from '../../layout/Footer';
import { Header } from '../../layout/Header';
import { electionHash, parseElectionHash, type ElectionView } from '../../lib/election-view';
import { formatName } from '../../lib/format';
import { useMediaQuery } from '../../lib/use-media-query';
import appStyles from '../../App.module.css';
import { fullSiteUrl } from '../../lib/embed';
import { SITE_HOST } from '../../lib/site';
import { BRAZIL_MAP } from '../map/brazil-map';
import { ShareButton } from '../share/ShareButton';
import { loadStateMap } from '../state-map/state-maps';
import {
  cityPlaces,
  countrySummary,
  isProportional,
  leadersOf,
  leadingParties,
  raceOf,
  statePlaces,
  type Place,
} from './model';
import { partyColor } from './parties';
import { PartyMap, type PartyShape } from './PartyMap';
import { PlacesList } from './PlacesList';
import { ResultPanel } from './ResultPanel';
import styles from './ElectionsPage.module.css';

/** States with room for an abbreviation on the map; the list has the others. */
const UNLABELED = new Set(['DF', 'SE', 'AL', 'PB', 'PE', 'RN', 'ES', 'RJ']);

/** Middle of a state, where the colors of its two senators meet. */
const centerOf = (place: string) =>
  isStateCode(place) ? BRAZIL_MAP.states[place].label : undefined;

/** Result under the pointer: who won, or the parties with most seats. */
function PlaceHover({
  place,
  round,
}: {
  readonly place: Place;
  readonly round?: Round | undefined;
}) {
  const { m, f } = useI18n();
  const race = raceOf(place.races, round);
  if (!race) return <HoverResult title={place.name} subtitle={m.elections.noResult} rows={[]} />;
  const votes = (n: number) => m.common.votes(n, f.votes(n));
  const [first, second] = race.candidates;
  return (
    <HoverResult
      title={place.name}
      subtitle={
        place.own &&
        race.candidates.length > 0 &&
        leadersOf(race, true).length === 0 &&
        race.seats > 0
          ? m.elections.nobody
          : undefined
      }
      rows={
        race.parties.length > 0
          ? race.parties.slice(0, 4).map((p) => ({
              key: p.party,
              color: partyColor(p.party),
              name: p.party,
              value:
                p.seats > 0
                  ? m.elections.elected(p.seats, f.votes(p.seats))
                  : f.percent(shareOf(p.votes, race)),
              note: `${p.seats > 0 ? `${f.percent(shareOf(p.votes, race))} · ` : ''}${votes(p.votes)}`,
            }))
          : race.candidates.slice(0, race.seats + 2).map((c) => ({
              key: c.number,
              color: partyColor(c.party),
              name: formatName(c.name),
              value: c.annulled ? '—' : f.percent(shareOf(c.votes, race)),
              note: [
                c.party,
                votes(c.votes),
                c.annulled ? m.elections.annulled : c.status === 'elected' && m.result.won,
              ]
                .filter(Boolean)
                .join(' · '),
            }))
      }
      facts={[
        ...(race.seats === 1 && first && second && !first.annulled && !second.annulled
          ? [
              {
                label: m.result.difference,
                value: f.points(shareOf(first.votes - second.votes, race)),
              },
            ]
          : []),
        { label: m.result.abstention, value: f.percent(abstentionShare(race)) },
      ]}
    />
  );
}

/** Results of an office other than the presidency: the country, a state or a city. */
export default function ElectionsPage({ view }: { readonly view: ElectionView }) {
  const { office, uf } = view;
  const i18n = useI18n();
  const { m } = i18n;
  const wide = useMediaQuery('(min-width: 960px)');
  const resultRef = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState<{ readonly key: string; readonly round: Round }>();

  const overview = useElectionOverview(office);
  const state = useElectionState(office, uf);
  const stateMap = useQuery({
    queryKey: ['state-map', uf],
    queryFn: () => (uf ? loadStateMap(uf) : Promise.reject(new Error('No state selected'))),
    enabled: uf !== undefined,
    staleTime: Infinity,
  });

  const states = useMemo(() => (overview.data ? statePlaces(overview.data) : []), [overview.data]);
  const cities = useMemo(() => (state.data ? cityPlaces(state.data) : []), [state.data]);
  const places = uf ? cities : states;
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);

  const stateName = uf && STATES[uf].name;
  // A city that does not exist in the state shows the state.
  const city = uf && view.ibge ? byId.get(view.ibge) : undefined;
  // The state's own file also names its deputies, which the country's leaves out.
  const wholeState = useMemo<Place | undefined>(
    () =>
      state.data && {
        id: state.data.uf,
        name: STATES[state.data.uf].name,
        races: state.data.races.map(decodeRace),
        own: true,
      },
    [state.data],
  );
  const current = city ?? (uf ? wholeState : undefined);
  const title = city?.name ?? stateName ?? m.places.brazil;

  // The round picked holds for the place where it was picked; each place opens on the
  // round that decided it.
  const roundKey = `${office}/${uf ?? ''}/${city?.own ? city.id : ''}`;
  const race: Race | undefined = useMemo(() => {
    if (!uf) return states.length > 0 ? countrySummary(states) : undefined;
    return current && raceOf(current.races, chosen?.key === roundKey ? chosen.round : undefined);
  }, [uf, states, current, chosen, roundKey]);
  // The cities of a state race follow its round; the cities' own races, each its last one.
  const mapRound = OFFICE_INFO[office].district === 'state' && uf ? race?.round : undefined;

  const officeName = m.elections.offices[office];
  const { year } = OFFICE_INFO[office];
  useEffect(() => {
    document.title = `${title}: ${officeName} ${year} · ${m.site.name}`;
  }, [title, officeName, year, m]);

  // Opening a place from the map or the list brings its result into view.
  const placeKey = `${uf ?? ''}/${view.ibge ?? ''}`;
  const shownPlace = useRef(placeKey);
  useEffect(() => {
    if (shownPlace.current === placeKey) return;
    shownPlace.current = placeKey;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    resultRef.current?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [placeKey]);

  const shapes = useMemo<PartyShape[]>(() => {
    if (uf) {
      return Object.entries(stateMap.data?.cities ?? {}).map(([place, d]) => {
        const found = byId.get(place);
        return { place, d, parties: found ? leadingParties(found, mapRound) : [] };
      });
    }
    return Object.entries(BRAZIL_MAP.states).map(([place, { d, label }]) => {
      const found = byId.get(place);
      const parties = found ? leadingParties(found) : [];
      return {
        place,
        d,
        parties,
        anchor: UNLABELED.has(place) ? undefined : label,
        label: found && `${found.name}: ${parties.join(', ')}`,
      };
    });
  }, [uf, stateMap.data, byId, mapRound]);

  const hrefOf = (place: string) =>
    uf ? electionHash({ office, uf, ibge: place }) : (parseHref(place) ?? electionHash({ office }));
  const parseHref = (place: string) => {
    const target = parseElectionHash(`#/${year}/${office}/${place}`);
    return target && electionHash(target);
  };

  const loading = uf ? state.isPending : overview.isPending;
  const failed = uf ? state.isError : overview.isError;
  const { mapStates, mapStateSeats, mapCities, mapCitySeats, mapCityVotes } = m.elections;
  const { district } = OFFICE_INFO[office];
  const mapTitle = !uf
    ? district === 'state' && !isProportional(office)
      ? mapStates
      : mapStateSeats
    : district === 'state'
      ? mapCityVotes
      : isProportional(office)
        ? mapCitySeats
        : mapCities;

  const viewBox = uf ? stateMap.data?.viewBox : BRAZIL_MAP.viewBox;
  // Loaded on tap, with the data on screen at that moment.
  const getSharePicture = async (shown: Race) => {
    const [{ officeContentFrom }, { officePicture }] = await Promise.all([
      import('../share/office-content'),
      import('../share/office-picture'),
    ]);
    const content = officeContentFrom(
      {
        office,
        title,
        race: shown,
        country: !uf,
        rounds: current?.races.length ?? 1,
        viewBox,
        shapes: shapes.map((shape) => ({ ...shape, center: centerOf(shape.place) })),
        selected: city?.id,
        mapTitle,
        siteUrl: SITE_HOST,
      },
      i18n,
    );
    return officePicture(content, fullSiteUrl(i18n.locale));
  };

  return (
    <>
      <Header subtitle={`${officeName} · ${year}`} />
      <ElectionNav office={office} uf={uf} ibge={view.ibge} />
      <main className={appStyles.main}>
        <div className={appStyles.top}>
          <section ref={resultRef} className={`card ${styles.card}`} aria-labelledby="result-title">
            <div className={styles.top}>
              {uf && (
                <nav className={styles.crumbs} aria-label={m.result.crumbs}>
                  <a href={electionHash({ office })}>{m.places.brazil}</a>
                  {city && <a href={electionHash({ office, uf })}>{stateName}</a>}
                </nav>
              )}
              <h1 id="result-title" className={styles.title}>
                {title}
              </h1>
              <p className={styles.small}>
                {officeName}, {year}. {m.elections.source}
              </p>
            </div>
            {uf && current && current.races.length > 1 && (
              <div className={styles.rounds} role="group" aria-label={m.round.tabs}>
                {current.races
                  .toSorted((a, b) => b.round - a.round)
                  .map(({ round }) => (
                    <button
                      key={round}
                      type="button"
                      aria-pressed={race?.round === round}
                      onClick={() => setChosen({ key: roundKey, round })}
                    >
                      {m.round.labels[round]}
                    </button>
                  ))}
              </div>
            )}
            {failed ? (
              <div className={styles.notice}>
                <p>{m.site.error}</p>
                <button
                  type="button"
                  className={appStyles.retry}
                  onClick={() => void Promise.all([overview.refetch(), uf && state.refetch()])}
                >
                  {m.site.retry}
                </button>
              </div>
            ) : race ? (
              <>
                <ResultPanel
                  key={`${roundKey}/${placeKey}/${race.round}`}
                  office={office}
                  race={race}
                  own={current?.own ?? true}
                  country={!uf || race.candidates.length + race.parties.length === 0}
                />
                {race.candidates.length + race.parties.length > 0 && (
                  <ShareButton
                    getPicture={() => getSharePicture(race)}
                    label={m.share.place(title)}
                  />
                )}
              </>
            ) : (
              <p className={styles.notice} aria-busy={loading}>
                {loading ? m.site.loading : m.elections.noResult}
              </p>
            )}
          </section>

          <section className={`card ${styles.card}`} aria-labelledby="map-title">
            <div>
              <h2 id="map-title" className={styles.mapTitle}>
                {mapTitle}
              </h2>
              <p className={styles.small}>{wide ? m.elections.hover : m.elections.tap}</p>
            </div>
            {uf && !stateMap.data ? (
              <div className={styles.placeholder} aria-hidden="true" />
            ) : (
              <PartyMap
                key={uf ?? 'br'}
                title={mapTitle}
                viewBox={viewBox ?? BRAZIL_MAP.viewBox}
                shapes={shapes}
                selected={city?.id}
                describe={(id) => {
                  const place = byId.get(id);
                  return place && <PlaceHover place={place} round={mapRound} />;
                }}
                onOpen={(id) => {
                  if (byId.has(id)) window.location.hash = hrefOf(id);
                }}
              />
            )}
          </section>
        </div>
        {places.length > 0 && (
          <PlacesList
            key={`${office}/${uf ?? ''}`}
            places={places}
            round={mapRound}
            state={stateName}
            selected={city?.id}
            hrefOf={hrefOf}
          />
        )}
      </main>
      <Footer>
        <p>{m.elections.source}</p>
      </Footer>
    </>
  );
}
