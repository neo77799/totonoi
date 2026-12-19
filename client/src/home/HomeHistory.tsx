import { useId, useState } from "react";
import { dateKey, fmtDate } from "../records/dates";
import { TimelineList } from "../records/TimelineList";
import { buildTimeline, type TimelineItem } from "../records/timeline";
import type { RecordItem, UrgeItem } from "../records/types";

const PREVIEW_COUNT = 3;

export function HomeHistory({ today, now, records, urges, onOpenHistory, onEdit, onEditUrge }: {
  today: string;
  now: number;
  records: RecordItem[];
  urges: UrgeItem[];
  onOpenHistory: () => void;
  onEdit: (record: RecordItem) => void;
  onEditUrge: (urge: UrgeItem) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const timeline = buildTimeline(records, urges).filter(({ at }) => Date.parse(at) <= now)
    .map((item) => ({ item, day: dateKey(new Date(item.at)) })).filter(({ day }) => day <= today);
  const moreToday = timeline.slice(PREVIEW_COUNT).some(({ day }) => day === today);
  const groups = new Map<string, TimelineItem[]>();
  for (const [index, { day, item }] of timeline.entries()) {
    if (index >= PREVIEW_COUNT && !(expanded && day === today)) break;
    const entries = groups.get(day);
    if (entries) entries.push(item);
    else groups.set(day, [item]);
  }
  return (
    <section aria-labelledby="home-history-title" className="px-1">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 id="home-history-title" className="font-bold">最近の記録</h2>
        <button type="button" onClick={onOpenHistory} className="min-h-11 rounded-xl px-2 text-sm font-bold text-[var(--accent-deep)]">
          履歴を探す
        </button>
      </div>
      <div id={listId}>
        {[...groups].map(([day, items]) => (
          <section key={day} aria-label={day === today ? "今日の記録" : fmtDate(day)} className="py-1">
            <h3 className="text-xs font-bold text-[var(--dim)]">
              <time dateTime={day}>{day === today ? "今日" : fmtDate(day)}</time>
            </h3>
            <TimelineList items={items} onEdit={onEdit} onEditUrge={onEditUrge} />
          </section>
        ))}
        {groups.size === 0 && <p className="py-1 text-sm text-[var(--dim)]">まだ記録はありません。</p>}
      </div>
      {moreToday && (
        <button type="button" aria-controls={listId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="min-h-11 rounded-xl bg-[var(--surface-soft)] px-3 text-sm font-bold">
          {expanded ? "閉じる" : "もっと見る"}
        </button>
      )}
    </section>
  );
}
