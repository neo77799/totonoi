import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { SHOP_CATEGORY_LABELS } from "../../../../server/src/record-companion";
import { useOtomo } from "../../otomo/OtomoProvider";
import { fmtDate } from "../dates";
import type { RecordItem } from "../types";
import { COMPANION_FILTERS, EMPTY_FILTERS, filterHistory, historyOtomoOptions, historyRecordLabel, historyRecords, type HistoryFilters } from "./searchRecords";

const pageSize = 30;
const field = "w-full min-w-0 min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";
const label = "grid min-w-0 gap-1 text-sm font-bold";

export function HistorySheet({ records, today, onSelect, onClose, active = true }: {
  records: readonly RecordItem[];
  today: string;
  onSelect: (record: RecordItem) => void;
  onClose: () => void;
  active?: boolean;
}) {
  const { items: otomoItems } = useOtomo();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [limit, setLimit] = useState(pageSize);
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const lastRecord = useRef<number | null>(null);
  const titleId = useId();
  const rangeErrorId = useId();
  const indexed = useMemo(() => historyRecords(records), [records]);
  const otomoOptions = useMemo(() => historyOtomoOptions(indexed, otomoItems), [indexed, otomoItems]);
  const { rows, invalidRange } = useMemo(() => filterHistory(indexed, filters, today), [indexed, filters, today]);
  const changed = Object.entries(EMPTY_FILTERS).some(([key, value]) => filters[key as keyof HistoryFilters] !== value);

  useEffect(() => {
    const trigger = document.activeElement;
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  useEffect(() => {
    if (active) {
      const id = lastRecord.current;
      const row = id == null ? undefined : panel.current?.querySelector<HTMLButtonElement>(`button[data-history-record="${id}"]`);
      (row?.dataset.historyRecord === String(id) ? row : closeButton.current)?.focus();
    }
  }, [active]);

  function setFilter<K extends keyof HistoryFilters>(key: K, value: HistoryFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
    setLimit(pageSize);
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
    } else if (event.key === "Tab") {
      const controls = panel.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input, select");
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center"
      aria-hidden={!active || undefined} inert={!active}>
      <button type="button" aria-hidden="true" tabIndex={-1} className="absolute inset-0 h-full w-full" onClick={onClose} />
      <section ref={panel} role="dialog" aria-modal={active || undefined} aria-labelledby={titleId} onKeyDown={handleKeys}
        className="sheet-up relative flex max-h-[92dvh] w-full min-w-0 max-w-md flex-col rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
          <h2 id={titleId} className="text-lg font-bold">ととのい履歴を探す</h2>
          <button ref={closeButton} type="button" aria-label="履歴検索を閉じる" onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--surface-soft)] text-lg">×</button>
        </header>
        <div className="pb-safe overflow-y-auto overscroll-contain px-4 pt-3">
          <div className="grid gap-3 rounded-2xl bg-[var(--surface-soft)] p-3">
            <label className={label}>
              店名・おもてなし係の名前
              <input type="search" value={filters.name} autoComplete="off" spellCheck={false} placeholder="名前の一部を入力"
                className={field} onChange={(event) => setFilter("name", event.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={label}>
                期間
                <select value={filters.period} className={field} onChange={(event) => setFilter("period", event.target.value as HistoryFilters["period"])}>
                  <option value="all">すべて</option>
                  <option value="week">直近7日</option>
                  <option value="month">今月</option>
                  <option value="custom">日付を指定</option>
                </select>
              </label>
              <label className={label}>
                相手の区分
                <select value={filters.companion} className={field} onChange={(event) => setFilter("companion", event.target.value)}>
                  <option value="">すべて</option>
                  {Object.entries(COMPANION_FILTERS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <label className={label}>
                おみせの種類
                <select value={filters.shopCategory} className={field} onChange={(event) => setFilter("shopCategory", event.target.value)}>
                  <option value="">すべて</option>
                  {Object.entries(SHOP_CATEGORY_LABELS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <label className={label}>
                おとも
                <select value={filters.otomo} className={field} onChange={(event) => setFilter("otomo", event.target.value)}>
                  <option value="">すべて</option>
                  {filters.otomo && !otomoOptions.some(([value]) => value === filters.otomo) && (
                    <option value={filters.otomo}>選択中のおとも（記録なし）</option>
                  )}
                  {otomoOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
            </div>
            {filters.period === "custom" && (
              <div className="grid gap-3 min-[400px]:grid-cols-2">
                <label className={label}>
                  開始日
                  <input type="date" value={filters.from} className={field} aria-invalid={invalidRange} aria-describedby={invalidRange ? rangeErrorId : undefined}
                    onChange={(event) => setFilter("from", event.target.value)} />
                </label>
                <label className={label}>
                  終了日
                  <input type="date" value={filters.to} className={field} aria-invalid={invalidRange} aria-describedby={invalidRange ? rangeErrorId : undefined}
                    onChange={(event) => setFilter("to", event.target.value)} />
                </label>
              </div>
            )}
            {invalidRange && <p id={rangeErrorId} role="alert" className="text-sm font-bold">終了日は開始日以降にしてください。</p>}
          </div>
          <div className="my-2 flex min-h-11 items-center justify-between gap-2">
            <p role="status" className="text-sm font-bold">{invalidRange ? "期間を確認してください" : `${rows.length}件の記録`}</p>
            {changed && (
              <button type="button" className="min-h-11 rounded-full bg-[var(--surface-soft)] px-3 text-xs font-bold"
                onClick={() => { setFilters(EMPTY_FILTERS); setLimit(pageSize); }}>条件をクリア</button>
            )}
          </div>
          {rows.length > 0 ? (
            <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
              {rows.slice(0, limit).map((row) => (
                <li key={row.record.id}>
                  <button type="button" data-history-record={row.record.id} className="flex w-full min-h-11 items-center justify-between gap-2 px-3 py-2 text-left"
                    onClick={() => { lastRecord.current = row.record.id; onSelect(row.record); }}>
                    <span className="grid min-w-0 gap-0.5">
                      <span className="text-sm font-bold">{row.date.slice(0, 4)}年{fmtDate(row.date)} {row.time}</span>
                      <span className="text-xs text-[var(--dim)]">{historyRecordLabel(row)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-bold">詳細<span aria-hidden="true"> ›</span></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : !invalidRange && (
            <p className="rounded-2xl border border-[var(--border)] p-4 text-sm text-[var(--dim)]">
              {records.length ? "条件に合う記録がありません。" : "ととのい記録はまだありません。"}
            </p>
          )}
          {rows.length > limit && (
            <button type="button" className="mt-3 min-h-11 w-full rounded-full bg-[var(--surface-soft)] text-sm font-bold"
              onClick={() => setLimit((current) => current + pageSize)}>さらに表示</button>
          )}
          <div aria-hidden="true" className="h-4" />
        </div>
      </section>
    </div>
  );
}
