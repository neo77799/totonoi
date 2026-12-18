import { RankDots } from "../components/ranks";
import { dateKey, fmtDate, fmtTime } from "./dates";
import { otomoLabel } from "../otomo/model";
import type { RecordItem } from "./types";
import { duration } from "../support/model";

/* ---------- 記録の1行 ---------- */
export function RecordRow({
  record,
  showDate,
  onEdit,
}: {
  record: RecordItem;
  showDate?: boolean;
  onEdit: (r: RecordItem) => void;
}) {
  const key = dateKey(new Date(record.occurredAt));
  const name = otomoLabel(record);
  const inspiration = name && `おとも ${name}`;
  return (
    <button
      type="button"
      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3 text-left"
      aria-label={`${showDate ? `${fmtDate(key)} ` : ""}${fmtTime(record.occurredAt)}の記録を編集${inspiration ? `、${inspiration}` : ""}`}
      onClick={() => onEdit(record)}
    >
      {showDate && <span className="font-bold">{fmtDate(key)}</span>}
      <span className={showDate ? "text-sm text-[var(--dim)]" : "text-base font-bold"}>{fmtTime(record.occurredAt)}</span>
      {record.method && <span className="rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-bold">{record.method}</span>}
      {record.partner && (
        <span className="rounded-full bg-[var(--mint-soft)] px-2.5 py-0.5 text-xs font-bold">
          {record.partner === "self" ? "じぶんで" : "あいてと"}
        </span>
      )}
      <RankDots value={record.amount} kind="drop" />
      <RankDots value={record.pleasure} kind="heart" />
      {name && <span className="min-w-0 break-words rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-bold">{name}</span>}
      {record.measurement && (
        <span className="text-xs text-[var(--dim)]">
          計測 {duration(record.measurement.totalMs)}
          {record.measurement.cooldownMs > 0 && "（うちクールダウン " + duration(record.measurement.cooldownMs) + "）"}
        </span>
      )}
      {record.estimatedMinutes != null && <span className="text-xs text-[var(--dim)]">目安 {record.estimatedMinutes}分</span>}
      {record.memo && <span className="w-full text-sm text-[var(--dim)]">{record.memo}</span>}
    </button>
  );
}
