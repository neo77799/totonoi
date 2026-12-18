import { useCallback, useSyncExternalStore } from "react";
import type { Mode } from "../records/types";
import type { ShopDetails } from "../records/companion/model";
import type { Setup } from "./model";
import type { PausedSurvey } from "./surveyFlow";

export type Timing = "timer" | "estimate" | "none";
export const timingLabels: Record<Timing, string> = {
  timer: "タイマーではかる", estimate: "あとで目安を入れる", none: "時間は残さない",
};

export type RecordDraft = {
  datetime: string | null;
  amount: number | null;
  pleasure: number | null;
  memo: string;
  partner: Setup["partner"];
  companionKind: Setup["companionKind"];
  shopDetails: ShopDetails | null;
  estimatedMinutes: string;
  expanded: boolean;
};

export type UntimedDraft = {
  id: string;
  setup: Setup;
  timing: "estimate" | "none";
  startedAt: number;
  record: RecordDraft;
};

type Drafts = {
  survey?: PausedSurvey;
  stopped?: { id: string; record: RecordDraft };
  untimed?: UntimedDraft;
};

const storageKey = (mode: Mode) => `totonoi:support-drafts:v1:${mode}`;
const cache = new Map<Mode, Drafts>();
const subscribers = new Set<() => void>();
function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}

export function resetSupportDrafts(mode: Mode) {
  cache.set(mode, {});
  try { localStorage.removeItem(storageKey(mode)); } catch { /* ストレージを使えない場合は画面内だけで保持する */ }
  for (const listener of subscribers) listener();
}

function readDrafts(mode: Mode): Drafts {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(mode)) ?? "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function useSupportDrafts(mode: Mode) {
  const get = useCallback(() => {
    let drafts = cache.get(mode);
    if (!drafts) {
      drafts = readDrafts(mode);
      cache.set(mode, drafts);
    }
    return drafts;
  }, [mode]);
  const drafts = useSyncExternalStore(subscribe, get);
  const setDrafts = useCallback((update: (previous: Drafts) => Drafts) => {
    const previous = get();
    const next = update(previous);
    if (next === previous) return;
    cache.set(mode, next);
    try { localStorage.setItem(storageKey(mode), JSON.stringify(next)); } catch { /* 画面内の入力を維持する */ }
    for (const listener of subscribers) listener();
  }, [get, mode]);
  return [drafts, setDrafts] as const;
}

export function recordDraft(setup: Setup, shopDetails: ShopDetails | null = null): RecordDraft {
  return {
    datetime: null, amount: null, pleasure: null, memo: "", partner: setup.partner,
    companionKind: setup.companionKind ?? null, shopDetails, estimatedMinutes: "", expanded: false,
  };
}
