import {
  memo,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { HoverOutline, MapHover } from '../../components/MapHover';
import { useI18n } from '../../i18n/i18n-context';
import { OTHERS, partyColor, partyGroup, partyShort } from './parties';
import styles from './PartyMap.module.css';

export interface PartyShape {
  readonly place: string;
  readonly d: string;
  /** One color, or two halves for a state whose senators are from different parties. */
  readonly parties: readonly string[];
  /** Screen reader text; its presence makes the shape reachable by keyboard. */
  readonly label?: string | undefined;
  /** Where the abbreviation goes, for shapes that have room for it. */
  readonly anchor?: readonly number[] | undefined;
}

interface Props {
  readonly title: string;
  readonly viewBox: string;
  readonly shapes: readonly PartyShape[];
  readonly selected?: string | undefined;
  readonly describe: (place: string) => ReactNode;
  readonly onOpen: (place: string) => void;
}

/** ASCII only: `url(#…)` does not find an id with accents ("UNIÃO"). */
const splitId = (parties: readonly string[]) =>
  `split-${parties.join('-').replace(/[^\w-]/g, (c) => String(c.codePointAt(0)))}`;

function fillOf(parties: readonly string[]): string {
  const [first, second] = parties;
  if (!first) return 'var(--map-empty)';
  return second ? `url("#${splitId(parties)}")` : partyColor(first);
}

interface ShapeProps {
  readonly shape: PartyShape;
  readonly index: number;
  readonly dimmed: boolean;
}

/** Memoized: only the shapes that change are drawn again among a state's hundreds. */
const Shape = memo(function Shape({ shape, index, dimmed }: ShapeProps) {
  return (
    <path
      d={shape.d}
      data-place={shape.place}
      data-dimmed={dimmed || undefined}
      className={styles.shape}
      style={{ fill: fillOf(shape.parties), transitionDelay: `${Math.min(index * 8, 240)}ms` }}
      {...(shape.label && { role: 'link', tabIndex: 0, 'aria-label': shape.label })}
    />
  );
});

/**
 * A map colored by party. Pointing shows the result, tapping opens the place, and the
 * legend isolates one party, which is how anyone can tell similar colors apart.
 */
export function PartyMap({ title, viewBox, shapes, selected, describe, onOpen }: Props) {
  const { m, f } = useI18n();
  const [focus, setFocus] = useState<string>();

  const legend = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { parties } of shapes) {
      for (const group of new Set(parties.map(partyGroup))) {
        counts.set(group, (counts.get(group) ?? 0) + 1);
      }
    }
    return [...counts].toSorted(
      ([a, x], [b, y]) => Number(a === OTHERS) - Number(b === OTHERS) || y - x,
    );
  }, [shapes]);
  const splits = useMemo(
    () =>
      new Map(
        shapes.filter((s) => s.parties.length > 1).map((s) => [splitId(s.parties), s.parties]),
      ),
    [shapes],
  );
  const active = legend.some(([group]) => group === focus) ? focus : undefined;
  const outline = shapes.find((s) => s.place === selected);

  const open = (event: MouseEvent | KeyboardEvent) => {
    const place = event.target instanceof Element && event.target.getAttribute('data-place');
    if (place) onOpen(place);
  };

  return (
    <>
      <MapHover className={styles.container} describe={describe}>
        <svg
          className={styles.map}
          viewBox={viewBox}
          role="group"
          aria-label={title}
          onClick={open}
          onKeyDown={(event) => event.key === 'Enter' && open(event)}
        >
          <defs>
            {[...splits].map(([id, [first = '', second = '']]) => (
              <linearGradient key={id} id={id} x2="1" y2="0.6">
                <stop offset="50%" stopColor={partyColor(first)} />
                <stop offset="50%" stopColor={partyColor(second)} />
              </linearGradient>
            ))}
          </defs>
          {shapes.map((shape, index) => (
            <Shape
              key={shape.place}
              shape={shape}
              index={index}
              dimmed={active !== undefined && !shape.parties.some((p) => partyGroup(p) === active)}
            />
          ))}
          {outline && <path d={outline.d} className={styles.selected} aria-hidden="true" />}
          {shapes.map(
            ({ place, anchor, parties }) =>
              anchor && (
                <text
                  key={place}
                  x={anchor[0]}
                  y={anchor[1]}
                  className={styles.label}
                  aria-hidden="true"
                >
                  {parties.length === 0
                    ? place
                    : parties.map((party, i) => (
                        <tspan
                          key={party}
                          x={anchor[0]}
                          dy={i === 0 ? `${(1 - parties.length) / 2}em` : '1em'}
                        >
                          {partyShort(party)}
                        </tspan>
                      ))}
                </text>
              ),
          )}
          <HoverOutline width={shapes.length > 30 ? 2.5 : 4} />
        </svg>
      </MapHover>
      {legend.length > 0 && (
        <div className={styles.legend} role="group" aria-label={m.elections.legend}>
          {legend.map(([group, count]) => (
            <button
              key={group}
              type="button"
              className={styles.party}
              aria-pressed={active === group}
              onClick={() => setFocus(active === group ? undefined : group)}
            >
              <span className={styles.dot} style={{ background: partyColor(group) }} />
              {group === OTHERS ? m.elections.otherParties : group}
              <span className={styles.count}>{f.votes(count)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
