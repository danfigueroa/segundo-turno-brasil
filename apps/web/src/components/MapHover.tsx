import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import styles from './MapHover.module.css';

interface Props {
  readonly className?: string | undefined;
  /** What to show for a place, by its `data-place`; nothing when there is no result. */
  readonly describe: (place: string) => ReactNode;
  /** The map: shapes with `data-place` and, last in the SVG, a {@link HoverOutline}. */
  readonly children: ReactNode;
}

/** Distance from the pointer and from the edges of the window, in pixels. */
const GAP = 16;
const EDGE = 8;

const placeAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest('[data-place]') : null;

/**
 * Shows a place's result next to the pointer, and next to the shape with keyboard focus.
 * Touch is left alone: a tap opens the place. Everything is read from the DOM, so moving
 * the pointer renders only the small card, never the map's hundreds of shapes.
 */
export function MapHover({ className, describe, children }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const point = useRef({ x: 0, y: 0 });
  const [place, setPlace] = useState<string>();

  const position = useCallback(() => {
    const element = card.current;
    if (!element) return;
    const { x, y } = point.current;
    const { offsetWidth: width, offsetHeight: height } = element;
    // Beside and below the pointer, or on the other side when it would leave the window.
    const left = x + GAP + width + EDGE > window.innerWidth ? x - GAP - width : x + GAP;
    const top = y + GAP + height + EDGE > window.innerHeight ? y - GAP - height : y + GAP;
    element.style.transform = `translate(${Math.max(EDGE, left)}px, ${Math.max(EDGE, top)}px)`;
  }, []);

  const show = (shape: Element | null) => {
    // The outline is a copy drawn over the neighbors, which would hide part of a border.
    container.current
      ?.querySelector('[data-hover-outline]')
      ?.setAttribute('d', shape?.getAttribute('d') ?? '');
    setPlace(shape?.getAttribute('data-place') ?? undefined);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    point.current = { x: event.clientX, y: event.clientY };
    const shape = placeAt(event.target);
    if ((shape?.getAttribute('data-place') ?? undefined) === place) position();
    else show(shape);
  };

  const onFocus = (event: FocusEvent) => {
    const shape = placeAt(event.target);
    if (!shape?.matches(':focus-visible')) return;
    const box = shape.getBoundingClientRect();
    point.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    show(shape);
  };

  const content = place === undefined ? undefined : describe(place);
  const visible = Boolean(content);
  useLayoutEffect(position, [position, place, visible]);

  useEffect(() => {
    if (!visible) return;
    const hide = () => setPlace(undefined);
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    // The page moves under a still pointer: the card would describe another place.
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', hide);
      window.removeEventListener('keydown', onKey);
    };
  }, [visible]);

  return (
    <div
      ref={container}
      className={className}
      onPointerMove={onPointerMove}
      onPointerLeave={() => show(null)}
      onFocus={onFocus}
      onBlur={() => show(null)}
    >
      {children}
      {content && (
        // The shapes carry the same result in their labels, for screen readers.
        <div ref={card} className={styles.card} aria-hidden="true">
          {content}
        </div>
      )}
    </div>
  );
}

/** Border of the hovered shape; goes last in the map's SVG. */
export function HoverOutline({ width }: { readonly width: number }) {
  return <path data-hover-outline="" className={styles.outline} strokeWidth={width} />;
}

export interface HoverRow {
  readonly key: string;
  /** Any CSS color. */
  readonly color: string;
  readonly name: string;
  readonly value: string;
  readonly note: string;
}

interface HoverResultProps {
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly rows: readonly HoverRow[];
  readonly facts?: readonly { readonly label: string; readonly value: string }[];
}

/** The card's content: a place, who got what, and a couple of key figures. */
export function HoverResult({ title, subtitle, rows, facts = [] }: HoverResultProps) {
  return (
    <>
      <div className={styles.title}>{title}</div>
      {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      {rows.length > 0 && (
        <div className={styles.rows}>
          {rows.map((row) => (
            <div key={row.key} className={styles.row}>
              <span className={styles.dot} style={{ background: row.color }} />
              <span className={styles.name}>{row.name}</span>
              <span className={styles.value}>{row.value}</span>
              <span className={styles.note}>{row.note}</span>
            </div>
          ))}
        </div>
      )}
      {facts.length > 0 && (
        <dl className={styles.facts}>
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
