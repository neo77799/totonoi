import { allowsOtomo, emptyOtomo } from "../../../server/src/record-companion";
import type { api, ApiResponse } from "../api";
import { COMPANION_LABELS } from "../records/companion/model";
import { localInputValue } from "../records/dates";
import { otomoLabel } from "../otomo/model";
import type { SessionSetup } from "../../../server/src/support/types";

export type SupportData = ApiResponse<typeof api, "listSupport">;
export type Hold = SupportData["holds"][number];
export const visibleHoldEnd = (hold: Hold) => Math.min(hold.deadline, hold.endedAt ?? Infinity, hold.firstRecordAt ?? Infinity);
export function holdPhase(hold: Pick<Hold, "startedAt" | "deadline">, now: number) {
  const hour = 3_600_000;
  if (hold.deadline - now <= hour) return "holdSoon";
  return hold.deadline - hold.startedAt >= 72 * hour ? "holdLong" : "holdActive";
}
export type Session = SupportData["sessions"][number];
export type Setup = SessionSetup;

export const emptySetup: Setup = {
  partner: null, companionKind: null, method: null, inspiration: null, planName: null, energy: null, urge: null,
};

export function setupWithApplicableOtomo(setup: Setup): Setup {
  return allowsOtomo(setup.partner) ? setup : { ...setup, ...emptyOtomo };
}

export const primaryButton = "min-h-11 rounded-2xl bg-[var(--action)] px-5 py-2.5 text-sm font-bold text-[var(--action-ink)] transition active:scale-[0.98] disabled:opacity-50";
export const secondaryButton = "min-h-11 rounded-full bg-[var(--surface-soft)] px-4 py-2.5 text-sm font-bold transition active:scale-[0.98] disabled:opacity-50";
export const card = "rounded-[28px] bg-[var(--surface)] p-4 shadow-sm";
export const field = "w-full rounded-xl border border-[var(--control-border)] bg-[var(--field-bg)] px-3 py-2.5";

const japaneseDate = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export const formatSupportDate = (time: number) => japaneseDate.format(new Date(time));
export const inputDate = (time: number) => localInputValue(new Date(time));

export function duration(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = seconds % 60;
  return [hours, minutes, rest].slice(hours ? 0 : 1).map((n) => String(n).padStart(2, "0")).join(":");
}

export function remaining(ms: number) {
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  return (days ? days + "日" : "") + (hours || days ? hours + "時間" : "") + (minutes % 60) + "分";
}

export function setupSummary(setup: Setup) {
  return [
    setup.partner === "self" ? "ひとり" : setup.partner === "partner" ? "相手と" : null,
    setup.partner === "partner" && setup.companionKind ? COMPANION_LABELS[setup.companionKind] : null,
    setup.method,
    otomoLabel(setup),
  ].filter(Boolean).join(" × ");
}
