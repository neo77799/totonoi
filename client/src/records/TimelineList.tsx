import { RecordRow } from "./RecordRow";
import type { TimelineItem } from "./timeline";
import type { RecordItem, UrgeItem } from "./types";
import { UrgeRow } from "./UrgeRow";

export function TimelineList({ items, showDate, onEdit, onEditUrge }: {
  items: TimelineItem[];
  showDate?: boolean;
  onEdit: (record: RecordItem) => void;
  onEditUrge: (urge: UrgeItem) => void;
}) {
  return (
    <ul className="divide-y divide-[var(--border)]">
      {items.map((item) =>
        item.kind === "record" ? (
          <li key={`r-${item.record.id}`}><RecordRow record={item.record} showDate={showDate} onEdit={onEdit} /></li>
        ) : (
          <li key={`u-${item.urge.id}`}><UrgeRow urge={item.urge} showDate={showDate} onEdit={onEditUrge} /></li>
        ),
      )}
    </ul>
  );
}
