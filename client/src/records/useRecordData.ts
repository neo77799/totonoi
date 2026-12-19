import { useEffect, useMemo, useReducer } from "react";
import { calculateStats } from "../stats/calculateStats";
import { dateKey } from "./dates";
import type { Data } from "./types";

export function groupByDate<T extends { occurredAt: string }>(items: T[]) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = dateKey(new Date(item.occurredAt));
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

export function useRecordData(data: Data | undefined, today: string) {
  const records = useMemo(() => data?.records ?? [], [data]);
  const urges = useMemo(() => data?.urges ?? [], [data]);
  const weights = useMemo(() => data?.weights ?? [], [data]);
  const weightByDate = useMemo(() => new Map(weights.map((w) => [w.date, w.kg])), [weights]);
  /* ホームの体重ボタン用：今日の分と、今日より前の最新（前回値の初期表示に使う） */
  const todayWeight = weightByDate.get(today);
  const previousWeight = useMemo(() => {
    const past = weights.filter((w) => w.date < today);
    return past[past.length - 1] ?? null;
  }, [weights, today]);
  const byDate = useMemo(() => groupByDate(records), [records]);
  const urgesByDate = useMemo(() => groupByDate(urges), [urges]);
  const [clockRevision, updateClock] = useReducer((revision: number) => revision + 1, 0);
  const stats = useMemo(() => calculateStats(records, urges, byDate, today), [records, urges, byDate, today, clockRevision]);
  useEffect(() => {
    if (!Number.isFinite(stats.nextWaitUpdate)) return;
    const delay = Math.min(2_147_483_647, Math.max(0, stats.nextWaitUpdate - Date.now()) + 1);
    const timer = window.setTimeout(updateClock, delay);
    return () => window.clearTimeout(timer);
  }, [stats.nextWaitUpdate, clockRevision]);

  return { records, urges, weights, weightByDate, todayWeight, previousWeight, byDate, urgesByDate, stats };
}
