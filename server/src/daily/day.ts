const HOUR = 60 * 60 * 1000;
const JST_OFFSET = 9 * HOUR;
const DAILY_CHECK_IN_CUTOFF = 6 * HOUR;

export const DAILY_INTENTIONS = ["yes", "no", "undecided"] as const;
export const DAILY_CLAIM_LEASE_MS = 2 * 60 * 1000;
export type DailyIntention = (typeof DAILY_INTENTIONS)[number];

export function jstCalendarDay(timestamp: number) {
  return new Date(timestamp + JST_OFFSET).toISOString().slice(0, 10);
}

export function dailyCheckInDay(timestamp: number) {
  return jstCalendarDay(timestamp - DAILY_CHECK_IN_CUTOFF);
}
