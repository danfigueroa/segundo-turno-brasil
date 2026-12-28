import type { ResultsResponse } from '@stb/contracts';
import type { CountryResult } from '@stb/domain';
import type { ReactNode, Ref } from 'react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { CandidateAvatar } from '../../components/CandidateAvatar';
import { useI18n } from '../../i18n/i18n-context';
import type { Finalist } from '../../lib/finalists';
import {
  breadcrumbsOf,
  isSameSelection,
  type Municipalities,
  type Selection,
} from '../../lib/selection';
import { headlineOf, type HeadlineColumn } from './headline';
import styles from './ResultCard.module.css';

interface Props {
  readonly data: ResultsResponse;
  readonly selection: Selection;
  readonly finalists: readonly Finalist[];
  readonly onSelect: (selection: Selection) => void;
  /** Votes abroad by country, once loaded (abroad and its countries only). */
  readonly countries?: readonly CountryResult[] | undefined;
  /** Municipalities of the selected state, once loaded (city only). */
  readonly cities?: Municipalities;
  /** Actions at the bottom of the card, e.g. sharing. */
  readonly children?: ReactNode;
  readonly ref?: Ref<HTMLElement>;
}

/**
 * Headline of the selection: where we are (breadcrumbs), both finalists side by side, the
 * vote bar with the 50% marker, the key figures and the share action.
 */
export function ResultCard({
  data,
  selection,
  finalists,
  onSelect,
  countries,
  cities,
  children,
  ref,
}: Props) {
  const i18n = useI18n();
  const headline = headlineOf(data, selection, finalists, i18n, countries, cities);
  // The place on screen is the title right below: only the wider ones are links.
  const ancestors = breadcrumbsOf(selection, i18n, cities, countries).filter(
    (crumb) => !isSameSelection(crumb.target, selection),
  );
  const total = headline.bar.reduce((sum, s) => sum + s.weight, 0);

  return (
    <section ref={ref} className={`card ${styles.card}`} aria-labelledby="result-title">
      <div className={styles.heading}>
        {ancestors.length > 0 && (
          <nav aria-label={i18n.m.result.crumbs} className={styles.crumbs}>
            {ancestors.map((crumb) => (
              <button
                key={crumb.label}
                type="button"
                className={styles.crumb}
                onClick={() => onSelect(crumb.target)}
              >
                {crumb.label}
              </button>
            ))}
          </nav>
        )}
        <h1 id="result-title" className={styles.title}>
          {headline.title}
        </h1>
        <div className={styles.subtitle}>
          <span>{headline.eyebrow}</span>
          <span className={styles.counted}>
            {i18n.m.common.counted(i18n.f.counted(headline.counted))}
          </span>
        </div>
      </div>

      <div className={styles.columns}>
        {headline.columns.map((column) => (
          <Column
            key={column.finalist.number}
            column={column}
            badge={headline.badge}
            won={headline.badge === i18n.m.result.won}
          />
        ))}
      </div>

      <div className={styles.barBlock} aria-hidden="true">
        <div className={styles.barTrack}>
          <div className={styles.bar}>
            {total > 0 &&
              headline.bar.map((segment) => (
                <div
                  key={segment.key}
                  className={styles.segment}
                  data-tone={segment.tone}
                  style={{ flexGrow: segment.weight }}
                />
              ))}
          </div>
          <div className={styles.half} />
        </div>
        <div className={styles.barLabel}>{headline.barLabel}</div>
      </div>

      <dl className={styles.stats}>
        {[...headline.stats, ...headline.turnoutStats].map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt>{stat.label}</dt>
            <dd className={styles.statValue}>{stat.value}</dd>
            {stat.note && <dd className={styles.statNote}>{stat.note}</dd>}
          </div>
        ))}
      </dl>

      {headline.others.length > 0 && (
        <div className={styles.others}>
          <h2 className={styles.othersTitle}>{i18n.m.result.others}</h2>
          <ol className={styles.othersList}>
            {headline.others.map((c) => (
              <li key={c.number} className={styles.other}>
                <span className={styles.otherName}>
                  {c.name} <span className={styles.otherParty}>{c.party}</span>
                </span>
                <span className={styles.otherShare}>{i18n.f.percent(c.share)}</span>
                <span className={styles.otherVotes}>
                  {i18n.m.common.votes(c.votes, i18n.f.votes(c.votes))}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {children}
    </section>
  );
}

interface ColumnProps {
  readonly column: HeadlineColumn;
  readonly badge: string;
  /** Whether the badge announces who won the office, not just who has more votes. */
  readonly won: boolean;
}

function Column({ column, badge, won }: ColumnProps) {
  const { f } = useI18n();
  const { finalist, value, note, states, leads } = column;
  return (
    <div className={styles.column} data-hue={finalist.hue}>
      <div className={styles.identity}>
        <CandidateAvatar finalist={finalist} className={styles.avatar} />
        <span className={styles.nameBlock}>
          <span className={styles.name}>{finalist.name}</span>
          {leads && (
            <span className={styles.badge} data-won={won || undefined}>
              {badge}
            </span>
          )}
        </span>
      </div>
      <AnimatedNumber className={styles.value} value={value} format={f.percent} />
      <div className={styles.note}>{note}</div>
      {states && <div className={styles.states}>{states}</div>}
    </div>
  );
}
