import { WEEKDAYS } from "./labels";

export const pad = (n: number) => String(n).padStart(2, "0");
/* 日付・時刻はすべて日本時間（Asia/Tokyo）基準で統一する */
const tokyoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export const tokyoParts = (d: Date) => {
  const parts = Object.fromEntries(tokyoFmt.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
};
export const dateKey = (d: Date) => tokyoParts(d).date;
const keyToDate = (key: string) => new Date(`${key}T00:00:00`);
export const diffDays = (a: string, b: string) =>
  Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86400000);
export const localInputValue = (d: Date) => {
  const t = tokyoParts(d);
  return `${t.date}T${t.time}`;
};
export const fmtDate = (key: string) => {
  const d = keyToDate(key);
  return `${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()] ?? ""}）`;
};
export const fmtTime = (iso: string) => tokyoParts(new Date(iso)).time;

export const fmtShortDate = (key: string) => fmtDate(key).replace(/（.）/, "");

export const toOccurredAt = (datetime: string) => new Date(datetime + "+09:00").toISOString();
