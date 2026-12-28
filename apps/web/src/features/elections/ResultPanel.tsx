import {
  abstentionShare,
  OFFICE_INFO,
  shareOf,
  type Office,
  type PartyResult,
  type Race,
  type RaceCandidate,
} from '@stb/domain';
import { useState } from 'react';
import { useI18n } from '../../i18n/i18n-context';
import { formatName } from '../../lib/format';
import { hemicycle, isProportional } from './model';
import { partyColor } from './parties';
import styles from './ElectionsPage.module.css';

/** Rows before "see all": the top of a list that can have hundreds of candidates. */
const COLLAPSED = 6;

/** First rows of a long list, with a button for the rest. */
function useCollapsed<T>(items: readonly T[], always = 0) {
  const { m, f } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const limit = Math.max(COLLAPSED, always);
  const toggle = items.length > limit && (
    <button
      type="button"
      className={styles.more}
      aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}
    >
      {expanded ? m.lists.showLess : m.elections.seeAll(f.votes(items.length))}
    </button>
  );
  return [expanded ? items : items.slice(0, limit), toggle] as const;
}

/** The chamber drawn seat by seat; the list next to it has the same numbers in text. */
function Chamber({ parties }: { readonly parties: readonly PartyResult[] }) {
  const { f } = useI18n();
  const { seats, radius } = hemicycle(parties);
  return (
    <svg viewBox="0 0 200 104" className={styles.chamber} aria-hidden="true">
      {seats.map(({ x, y, party }, i) => (
        <circle key={i} cx={x} cy={y} r={radius} fill={partyColor(party)} />
      ))}
      <text x="100" y="96" className={styles.chamberTotal}>
        {f.votes(seats.length)}
      </text>
    </svg>
  );
}

function Bar({ share, color }: { readonly share: number; readonly color: string }) {
  return (
    <span className={styles.track}>
      <span className={styles.fill} style={{ width: `${share}%`, background: color }} />
    </span>
  );
}

function Parties({ race }: { readonly race: Race }) {
  const { m, f } = useI18n();
  const anySeat = race.parties.some((p) => p.seats > 0);
  const listed = race.parties.filter((p) => p.votes > 0 || p.seats > 0);
  const [shown, toggle] = useCollapsed(listed, 8);
  const most = Math.max(...race.parties.map((p) => (anySeat ? p.seats : p.votes)), 1);
  return (
    <>
      <h3 className={styles.heading}>{anySeat ? m.elections.byParty : m.elections.votesByParty}</h3>
      <ul className={styles.list}>
        {shown.map((p) => (
          <li key={p.party} className={styles.entry}>
            <span className={styles.name}>{p.party}</span>
            <span className={styles.value}>
              {anySeat
                ? m.elections.elected(p.seats, f.votes(p.seats))
                : f.percent(shareOf(p.votes, race))}
            </span>
            <Bar share={((anySeat ? p.seats : p.votes) / most) * 100} color={partyColor(p.party)} />
            <span className={styles.note}>
              {anySeat && `${f.percent(shareOf(p.votes, race))} · `}
              {m.common.votes(p.votes, f.votes(p.votes))}
            </span>
          </li>
        ))}
      </ul>
      {toggle}
    </>
  );
}

function Candidates({ office, race }: { readonly office: Office; readonly race: Race }) {
  const { m, f } = useI18n();
  const proportional = isProportional(office);
  const ranked = race.candidates.toSorted(
    (a, b) => Number(b.status === 'elected') - Number(a.status === 'elected') || b.votes - a.votes,
  );
  // In a city of a state race, the order is the city's own.
  const list = race.seats > 0 ? ranked : race.candidates;
  const [shown, toggle] = useCollapsed(list);
  const tagOf = (c: RaceCandidate) =>
    c.annulled
      ? m.elections.annulled
      : c.status === 'elected'
        ? proportional
          ? undefined
          : m.result.won
        : c.status === 'runoff'
          ? m.elections.runoff
          : c.status === 'alternate'
            ? m.elections.alternate
            : undefined;
  const allElected = list.every((c) => c.status === 'elected');
  return (
    <>
      <h3 className={styles.heading}>
        {proportional && allElected ? m.elections.whoWon : m.elections.result}
      </h3>
      <ul className={styles.list}>
        {shown.map((c) => {
          const tag = tagOf(c);
          const share = shareOf(c.votes, race);
          return (
            <li
              key={c.number}
              className={styles.entry}
              data-elected={c.status === 'elected' || undefined}
            >
              <span className={styles.name}>
                {formatName(c.name)} <span className={styles.party}>{c.party}</span>
                {tag && (
                  <span className={styles.tag} data-status={c.annulled ? 'annulled' : c.status}>
                    {tag}
                  </span>
                )}
              </span>
              <span className={styles.value}>{c.annulled ? '—' : f.percent(share)}</span>
              {!proportional && <Bar share={c.annulled ? 0 : share} color={partyColor(c.party)} />}
              <span className={styles.note}>{m.common.votes(c.votes, f.votes(c.votes))}</span>
            </li>
          );
        })}
      </ul>
      {toggle}
    </>
  );
}

function Stats({ race }: { readonly race: Race }) {
  const { m, f } = useI18n();
  const of = (part: number, whole: number) => (whole === 0 ? '—' : f.percent((part / whole) * 100));
  const [first, second] = race.candidates.filter((c) => !c.annulled);
  const blankAndNull = race.blank + race.null;
  const stats = [
    // Between the two most voted; with two seats, that is not who won from who lost.
    ...(first && second && race.seats === 1
      ? [
          {
            label: m.result.difference,
            value: f.points(shareOf(first.votes - second.votes, race)),
            note: m.common.votes(first.votes - second.votes, f.votes(first.votes - second.votes)),
          },
        ]
      : []),
    {
      label: m.result.turnout,
      value: of(race.turnout, race.electorate),
      note: m.result.voters(f.votes(race.turnout)),
    },
    {
      label: m.result.abstention,
      value: f.percent(abstentionShare(race)),
      note: m.result.voters(f.votes(Math.max(race.electorate - race.turnout, 0))),
    },
    {
      label: m.result.validVotes,
      value: f.compactVotes(race.valid),
      note: f.votes(race.valid),
    },
    {
      label: m.result.blankAndNull,
      value: of(blankAndNull, race.valid + blankAndNull),
      note: m.common.votes(blankAndNull, f.votes(blankAndNull)),
    },
  ];
  return (
    <dl className={styles.stats}>
      {stats.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd>
            <strong>{s.value}</strong>
            <span>{s.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface Props {
  readonly office: Office;
  readonly race: Race;
  /** Whether the office was decided in this place. */
  readonly own: boolean;
  readonly country: boolean;
}

/** Who won in the place on screen, by candidate and by party, and who turned out. */
export function ResultPanel({ office, race, own, country }: Props) {
  const { m } = useI18n();
  const seats = race.parties.reduce((sum, p) => sum + p.seats, 0);
  // Drawn only for a body that sits together: not for mayors, nor 27 assemblies at once.
  const chamber =
    seats > 1 &&
    (country
      ? office === 'deputado-federal' || office === 'senador'
      : isProportional(office) && race.candidates.length > 0);
  const nobody =
    own &&
    !country &&
    race.candidates.length > 0 &&
    !race.candidates.some((c) => c.status === 'elected' || c.status === 'runoff');
  return (
    <>
      {chamber && <Chamber parties={race.parties} />}
      {nobody && <p className={styles.notice}>{m.elections.nobody}</p>}
      {race.parties.length > 0 && <Parties race={race} />}
      {race.candidates.length > 0 && <Candidates office={office} race={race} />}
      {country && OFFICE_INFO[office].system === 'majority' && office !== 'senador' && (
        <p className={styles.small}>{m.elections.firstRoundVotes}</p>
      )}
      <Stats race={race} />
    </>
  );
}
