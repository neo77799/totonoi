import { type OtomoItem, otomoLabel } from "../../otomo/model";
import { COMPANION_LABELS, SHOP_CATEGORY_LABELS } from "../../../../server/src/record-companion";
import { tokyoParts } from "../dates";
import type { RecordItem } from "../types";

export const COMPANION_FILTERS = {
  self: "じぶんで",
  ...COMPANION_LABELS,
  unspecifiedPartner: "相手と（未分類）",
  unspecified: "未入力",
};

export type HistoryFilters = {
  period: "all" | "month" | "week" | "custom";
  from: string;
  to: string;
  companion: string;
  shopCategory: string;
  otomo: string;
  name: string;
};

export const EMPTY_FILTERS: HistoryFilters = {
  period: "all", from: "", to: "", companion: "", shopCategory: "", otomo: "", name: "",
};

const nameKey = (value: string) => value.normalize("NFKC").toLocaleLowerCase("ja").trim();

function companionKey(record: RecordItem): keyof typeof COMPANION_FILTERS {
  if (record.partner === "self") return "self";
  if (record.partner === "partner") return record.companionKind ?? "unspecifiedPartner";
  return "unspecified";
}

function otomoKey(record: RecordItem) {
  if (record.otomoId) return `otomo:${record.otomoId}`;
  return record.inspiration ? `past:${record.inspiration}` : "";
}

export function historyRecords(records: readonly RecordItem[]) {
  return records.map((record) => {
    const occurredAt = new Date(record.occurredAt);
    const { date, time } = tokyoParts(occurredAt);
    const companion = companionKey(record);
    const shop = companion === "shop" ? record.shopDetails : undefined;
    return {
      record, date, time, companion, timestamp: occurredAt.getTime(), otomo: otomoKey(record),
      shopCategory: shop?.category,
      names: nameKey([shop?.name, shop?.staffName].filter(Boolean).join(" ")),
    };
  }).sort((a, b) => b.timestamp - a.timestamp || b.record.id - a.record.id);
}

type HistoryRecord = ReturnType<typeof historyRecords>[number];

export function filterHistory(records: readonly HistoryRecord[], filters: HistoryFilters, today: string) {
  let from = "";
  let to = "";
  if (filters.period === "month") {
    from = `${today.slice(0, 7)}-01`;
    to = today;
  } else if (filters.period === "week") {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 6);
    from = date.toISOString().slice(0, 10);
    to = today;
  } else if (filters.period === "custom") {
    from = filters.from;
    to = filters.to;
  }

  const invalidRange = Boolean(from && to && from > to);
  const terms = nameKey(filters.name).split(/\s+/u).filter(Boolean);
  const rows = invalidRange ? [] : records.filter((row) => (
    (!from || row.date >= from) && (!to || row.date <= to) &&
    (!filters.companion || row.companion === filters.companion) &&
    (!filters.shopCategory || row.shopCategory === filters.shopCategory) &&
    (!filters.otomo || row.otomo === filters.otomo) &&
    terms.every((term) => row.names.includes(term))
  ));
  return { rows, invalidRange };
}

export function historyOtomoOptions(records: readonly HistoryRecord[], items: readonly OtomoItem[]) {
  const labels = new Map<string, string>();
  const currentLabels = new Map(items.map(({ id, name }) => [id, name]));

  // Records are newest first; retain the latest saved label for a removed item.
  for (const { record, otomo } of records) {
    if (!otomo || labels.has(otomo)) continue;
    const current = record.otomoId ? currentLabels.get(record.otomoId) : undefined;
    labels.set(otomo, current ?? (otomoLabel(record) || "名前未入力"));
  }
  return [...labels.entries()].sort((a, b) => a[1].localeCompare(b[1], "ja"));
}

export function historyRecordLabel(row: HistoryRecord) {
  const category = row.shopCategory ? SHOP_CATEGORY_LABELS[row.shopCategory] : "";
  const estimate = row.record.estimatedMinutes == null ? "" : `目安 ${row.record.estimatedMinutes}分`;
  return [COMPANION_FILTERS[row.companion], category, estimate].filter(Boolean).join(" ・ ");
}
