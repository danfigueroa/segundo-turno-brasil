import { countedPercentage, type Tally } from '@stb/domain';
import { HoverResult } from '../../components/MapHover';
import { useI18n } from '../../i18n/i18n-context';
import { abstentionOf } from '../../lib/abstention';
import { finalistResults, leadOf, type Finalist } from '../../lib/finalists';

interface Props {
  readonly name: string;
  readonly tally: Tally;
  readonly finalists: readonly Finalist[];
}

/** A state, city or country under the pointer: both finalists, the lead and abstention. */
export function TallyHover({ name, tally, finalists }: Props) {
  const { m, f } = useI18n();
  const counted = countedPercentage(tally);
  if (tally.votes.valid === 0)
    return <HoverResult title={name} subtitle={m.common.noVotes} rows={[]} />;

  const results = finalistResults(tally, finalists);
  const lead = leadOf(results);
  const abstention = abstentionOf(tally);
  const others = tally.votes.valid - results.reduce((sum, r) => sum + r.votes, 0);
  const row = (votes: number) => ({
    value: f.percent((votes / tally.votes.valid) * 100),
    note: m.common.votes(votes, f.votes(votes)),
  });
  return (
    <HoverResult
      title={name}
      subtitle={counted < 100 ? m.common.counted(f.counted(counted)) : undefined}
      rows={[
        ...results.map((r) => ({
          key: r.number,
          color: `var(--cand-${r.hue})`,
          name: r.name,
          ...row(r.votes),
        })),
        ...(others > 0
          ? [{ key: 'others', color: 'var(--others)', name: m.result.others, ...row(others) }]
          : []),
      ]}
      facts={[
        ...(lead
          ? [{ label: m.lists.lead, value: `${lead.leader.shortName} ${f.lead(lead.margin, 2)}` }]
          : []),
        ...(abstention === undefined
          ? []
          : [{ label: m.map.abstention, value: f.percent(abstention) }]),
      ]}
    />
  );
}
