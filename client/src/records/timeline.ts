import type { RecordItem, UrgeItem } from "./types";

export type TimelineItem =
  | { kind: "record"; at: string; record: RecordItem }
  | { kind: "urge"; at: string; urge: UrgeItem };
export const buildTimeline = (records: RecordItem[], urges: UrgeItem[]): TimelineItem[] => [
  ...records.map((r): TimelineItem => ({ kind: "record", at: r.occurredAt, record: r })),
  ...urges.map((u): TimelineItem => ({ kind: "urge", at: u.occurredAt, urge: u })),
].sort((a, b) => b.at.localeCompare(a.at));
