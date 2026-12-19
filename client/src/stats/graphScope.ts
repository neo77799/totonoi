import { dateKey } from "../records/dates";
import type { RecordItem, UrgeItem } from "../records/types";
import { groupByDate } from "../records/useRecordData";
import { calculateStats } from "./calculateStats";

export function graphScope(records: RecordItem[], urges: UrgeItem[], today: string, startDate: string | null, now?: number) {
  const included = (entry: { occurredAt: string }) => startDate == null || dateKey(new Date(entry.occurredAt)) >= startDate;
  const scopedRecords = records.filter(included);
  const scopedUrges = urges.filter(included);
  return {
    records: scopedRecords,
    urges: scopedUrges,
    stats: calculateStats(scopedRecords, scopedUrges, groupByDate(scopedRecords), today, now, startDate ?? undefined),
  };
}
