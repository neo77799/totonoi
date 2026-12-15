import type { DailyIntention } from "../../../server/src/daily/day";

export { DAILY_INTENTIONS } from "../../../server/src/daily/day";
export type { DailyIntention } from "../../../server/src/daily/day";

export type DailyAnswers = {
  intention?: DailyIntention;
  urge?: { level: number; occurredAt: string };
  weight?: { date: string; kg: number; expectedKg: number | null };
};

export const intentionLabels = {
  yes: "あり",
  no: "なし",
  undecided: "未定",
} satisfies Record<DailyIntention, string>;

export const intentionAnswers = {
  yes: "ある",
  no: "ない",
  undecided: "まだ決めてない",
} satisfies Record<DailyIntention, string>;

export function parseWeight(input: string) {
  const kg = Number(input);
  return input.trim() !== "" && Number.isFinite(kg) && kg >= 20 && kg <= 300 ? Math.round(kg * 10) / 10 : null;
}
