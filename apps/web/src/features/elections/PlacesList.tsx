import { shareOf, type Round } from '@stb/domain';
import { useDeferredValue, useMemo, useState } from 'react';
import { useI18n } from '../../i18n/i18n-context';
import { matchesSearch } from '../../lib/countries';
import { formatName } from '../../lib/format';
import listStyles from '../countries/CountriesList.module.css';
import { leadersOf, raceOf, type Place } from './model';
import { partyColor } from './parties';
import styles from './ElectionsPage.module.css';

interface Props {
  readonly places: readonly Place[];
  readonly round?: Round | undefined;
  /** The state's name on a page of cities, which can be searched. */
  readonly state?: string | undefined;
  readonly selected?: string | undefined;
  readonly hrefOf: (place: string) => string;
}

const LIMIT = 12;

/** One row per state or city with who won there: the maps in text, reachable by keyboard. */
export function PlacesList({ places, round, state, selected, hrefOf }: Props) {
  const { m, f } = useI18n();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const searching = deferredQuery.trim() !== '';

  const rows = useMemo(
    () =>
      places
        .map((place) => ({ place, race: raceOf(place.races, round) }))
        .toSorted((a, b) => (b.race?.electorate ?? 0) - (a.race?.electorate ?? 0)),
    [places, round],
  );
  const found = searching
    ? rows.filter(({ place }) => matchesSearch(place.name, deferredQuery))
    : rows;
  const shown = expanded || searching ? found : found.slice(0, LIMIT);

  return (
    <section className={`card ${listStyles.card}`} aria-labelledby="places-title">
      <div className={listStyles.head}>
        <h2 id="places-title" className={listStyles.title}>
          {state ? m.lists.byCity : m.lists.byState}
        </h2>
        {state && (
          <label className={listStyles.search}>
            <span className={listStyles.searchLabel}>{m.lists.searchCity(state)}</span>
            <input
              type="search"
              className={listStyles.searchInput}
              value={query}
              placeholder={m.lists.cityPlaceholder}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
      </div>
      <ul className={styles.places}>
        {shown.map(({ place, race }) => {
          const parties = race?.parties.slice(0, 3) ?? [];
          // A council's row has its parties: the names, up to 55, are on the city's page.
          const leaders = race && parties.length === 0 ? leadersOf(race, place.own) : [];
          return (
            <li key={place.id}>
              <a
                href={hrefOf(place.id)}
                className={styles.place}
                aria-current={place.id === selected ? 'location' : undefined}
              >
                <span className={styles.placeName}>{place.name}</span>
                <span className={styles.winners}>
                  {race &&
                    leaders.map((c) => (
                      <span key={c.number} className={styles.winner}>
                        <span className={styles.dot} style={{ background: partyColor(c.party) }} />
                        <span>
                          <strong>{formatName(c.name)}</strong> {c.party}
                        </span>
                        <span className={styles.winnerVotes}>
                          <strong>{f.percent(shareOf(c.votes, race))}</strong>{' '}
                          {m.common.votes(c.votes, f.votes(c.votes))}
                        </span>
                      </span>
                    ))}
                  {race &&
                    parties.map((p) => (
                      <span key={p.party} className={styles.winner}>
                        <span className={styles.dot} style={{ background: partyColor(p.party) }} />
                        <span>
                          <strong>{p.party}</strong>{' '}
                          {p.seats > 0 && m.elections.elected(p.seats, f.votes(p.seats))}
                        </span>
                        <span className={styles.winnerVotes}>
                          <strong>{f.percent(shareOf(p.votes, race))}</strong>{' '}
                          {m.common.votes(p.votes, f.votes(p.votes))}
                        </span>
                      </span>
                    ))}
                  {leaders.length + parties.length === 0 && (
                    <span className={styles.small}>
                      {race ? m.elections.nobody : m.elections.noResult}
                    </span>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className={listStyles.empty}>{m.lists.noCity}</p>}
      {!searching && found.length > LIMIT && (
        <button
          type="button"
          className={listStyles.more}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? m.lists.showLess
            : state
              ? m.lists.seeCities(found.length)
              : m.lists.seeStates(found.length)}
        </button>
      )}
    </section>
  );
}
