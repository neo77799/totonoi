import { FlameIcon } from "../components/markers";
import { dateKey, fmtDate, fmtTime } from "./dates";
import { URGE_LABELS } from "./labels";
import type { UrgeItem } from "./types";

/* ---------- ほてほて記録の1行 ---------- */
export function UrgeRow({
  urge,
  showDate,
  onEdit,
}: {
  urge: UrgeItem;
  showDate?: boolean;
  onEdit: (u: UrgeItem) => void;
}) {
  const key = dateKey(new Date(urge.occurredAt));
  return (
    <button
      type="button"
      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3 text-left"
      aria-label={`${showDate ? `${fmtDate(key)} ` : ""}${fmtTime(urge.occurredAt)}のほてほて記録（度合い${urge.level}）を編集`}
      onClick={() => onEdit(urge)}
    >
      {showDate && <span className="font-bold">{fmtDate(key)}</span>}
      <span className={showDate ? "text-sm text-[var(--dim)]" : "text-base font-bold"}>{fmtTime(urge.occurredAt)}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--flame-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--flame-deep)]">
        <FlameIcon size={13} />
        ほてほて Lv{urge.level}（{URGE_LABELS[urge.level] ?? ""}）
      </span>
      {urge.memo && <span className="w-full text-sm text-[var(--dim)]">{urge.memo}</span>}
    </button>
  );
}
