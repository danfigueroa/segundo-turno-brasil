import type { ResultsResponse } from '@stb/contracts';
import { countedPercentage, STATES, type StateCode } from '@stb/domain';
import { memo, useMemo, type MouseEvent } from 'react';
import { HoverOutline, MapHover } from '../../components/MapHover';
import { useI18n } from '../../i18n/i18n-context';
import { leadOfVotes, type Finalist, type StateLead } from '../../lib/finalists';
import { formatName } from '../../lib/format';
import { useMediaQuery } from '../../lib/use-media-query';
import { resolveTally, type Municipalities, type Selection } from '../../lib/selection';
import mapStyles from '../map/BrazilMap.module.css';
import { MapLegend } from '../map/MapLegend';
import { StateSelect } from '../map/StateSelect';
import { TallyHover } from '../map/TallyHover';
import { cityLabel } from './city-label';
import { CitySelect } from './CitySelect';
import type { StateMapShape } from './state-maps';
import styles from './StateMap.module.css';

interface Props {
  readonly data: ResultsResponse;
  readonly uf: StateCode;
  /** The state's municipal map; `undefined` while loading. */
  readonly map: StateMapShape | undefined;
  readonly selection: Selection;
  /** Municipalities of the state; `undefined` while loading (drawn gray). */
  readonly cities: Municipalities;
  readonly finalists: readonly Finalist[];
  readonly onSelect: (selection: Selection) => void;
}

/** Font size of the selected city's name, in viewBox units (the maps are ~1000 wide). */
const LABEL_SIZE = { phone: 46, wide: 30 };

interface CityShapeProps {
  readonly ibge: string;
  readonly d: string;
  readonly lead: StateLead | undefined;
  readonly selected?: boolean;
}

/**
 * One municipality. Memoized and kept in a fixed order: a poll or a new selection only
 * touches the shapes whose color changed, out of hundreds (853 in Minas Gerais).
 */
const CityShape = memo(function CityShape({ ibge, d, lead, selected }: CityShapeProps) {
  return (
    <path
      d={d}
      className={`${mapStyles.state} ${styles.city}`}
      data-place={ibge}
      data-hue={lead?.hue ?? 'none'}
      data-intensity={lead?.intensity ?? 0}
      data-selected={selected || undefined}
    />
  );
}, sameShape);

/** Same shape and same color: a new lead object with the same hue and intensity counts too. */
function sameShape(a: CityShapeProps, b: CityShapeProps): boolean {
  return (
    a.ibge === b.ibge &&
    a.d === b.d &&
    a.selected === b.selected &&
    a.lead?.hue === b.lead?.hue &&
    a.lead?.intensity === b.lead?.intensity
  );
}

/**
 * The selected state's municipalities, each in the color of its leader (same margins and
 * legend as the states). Tapping one selects it; the list of cities below is the
 * keyboard and screen reader path, as hundreds of shapes cannot all take focus. The
 * selected city is named on the map, and the selects jump to another state or city.
 */
export default function StateMap({ data, uf, map, selection, cities, finalists, onSelect }: Props) {
  const { m } = useI18n();
  const wide = useMediaQuery('(min-width: 960px)');
  const byIbge = useMemo(() => new Map(cities?.map((c) => [c.ibge, c])), [cities]);
  const leads = useMemo(
    () => new Map(cities?.map((c) => [c.ibge, leadOfVotes(c.votes, finalists)])),
    [cities, finalists],
  );
  const anyLead = [...leads.values()].some(Boolean);
  const selectedIbge = selection.kind === 'city' ? selection.ibge : undefined;
  const shapes = useMemo(() => Object.entries(map?.cities ?? {}), [map]);
  // One click handler for every shape; a shape with no results is not selectable.
  const pick = (event: MouseEvent<SVGSVGElement>) => {
    const ibge = event.target instanceof Element ? event.target.getAttribute('data-place') : null;
    if (ibge && byIbge.has(ibge)) onSelect({ kind: 'city', state: uf, ibge });
  };
  const selectedCity = selectedIbge ? byIbge.get(selectedIbge) : undefined;
  const selectedShape = selectedIbge ? map?.cities[selectedIbge] : undefined;
  const fontSize = wide ? LABEL_SIZE.wide : LABEL_SIZE.phone;
  const label =
    map && selectedCity && selectedShape
      ? cityLabel(selectedShape, map.viewBox, fontSize)
      : undefined;

  const hover = (ibge: string) => {
    const city = byIbge.get(ibge);
    const tally = city && resolveTally(data, { kind: 'city', state: uf, ibge }, cities);
    return tally && <TallyHover name={formatName(city.name)} tally={tally} finalists={finalists} />;
  };

  return (
    <section className={`card ${mapStyles.card} ${styles.layout}`} aria-labelledby="map-title">
      <div className={mapStyles.head}>
        <h2 id="map-title" className={mapStyles.title}>
          {countedPercentage(data.country) >= 100 ? m.elections.mapCityVotes : m.map.leadByCity}
        </h2>
        <p className={mapStyles.subtitle}>
          {!anyLead
            ? m.map.citiesFill(STATES[uf].name)
            : wide
              ? m.elections.hover
              : m.elections.tap}
        </p>
      </div>

      <MapHover className={mapStyles.container} describe={hover}>
        {map ? (
          <svg
            className={mapStyles.map}
            viewBox={map.viewBox}
            role="img"
            aria-label={m.map.citiesOf(STATES[uf].name)}
            onClick={pick}
          >
            {shapes.map(([ibge, d]) => (
              <CityShape key={ibge} ibge={ibge} d={d} lead={leads.get(ibge)} />
            ))}
            {/* The selected municipality again, on top, so its outline covers its neighbors'. */}
            {selectedIbge && selectedShape && (
              <g className={styles.outline} aria-hidden="true">
                <CityShape
                  ibge={selectedIbge}
                  d={selectedShape}
                  lead={leads.get(selectedIbge)}
                  selected
                />
              </g>
            )}
            {label && selectedCity && (
              <text
                className={styles.cityLabel}
                x={label.x}
                y={label.y}
                fontSize={fontSize}
                dominantBaseline={label.side === 'above' ? 'auto' : 'hanging'}
                aria-hidden="true"
              >
                {formatName(selectedCity.name)}
              </text>
            )}
            <HoverOutline width={2.5} />
          </svg>
        ) : (
          <div className={styles.placeholder} aria-hidden="true" />
        )}
      </MapHover>

      <div className={`${mapStyles.select} ${styles.selects}`}>
        <StateSelect
          label={wide ? m.map.goToState : m.map.pickState}
          selection={selection}
          onSelect={onSelect}
        />
        <CitySelect
          uf={uf}
          label={wide ? m.map.goToCity : m.map.pickCity}
          selection={selection}
          cities={cities}
          onSelect={onSelect}
        />
      </div>
      <MapLegend
        className={mapStyles.legend}
        finalists={anyLead ? finalists : []}
        showEmpty={!anyLead || [...leads.values()].some((lead) => !lead)}
      />
    </section>
  );
}
