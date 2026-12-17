import { dailyCheckInDay, jstCalendarDay } from "../daily/day";
import { DEFAULT_OTOMO } from "../otomo";
import * as schema from "../schema";
import type { SupportDatabase } from "../support/database";
import { DAY_MS } from "../support/holds";
import type { PlanSetup, SessionSetup } from "../support/types";
import type { TestPresetId } from "./presets";

const minute = 60_000;
const hour = 60 * minute;
const dataset = "test" as const;
const audio = DEFAULT_OTOMO.find(({ id }) => id === "preset-audio")!;
const comic = DEFAULT_OTOMO.find(({ id }) => id === "preset-comic")!;
const soloPlan: PlanSetup = { partner: "self", method: "おてて", inspiration: null, otomoId: audio.id, otomoLabel: audio.name };
const soloSession: SessionSetup = { ...soloPlan, energy: 3, urge: 4, planName: "いつもの短めプラン" };

async function skipDailyPrompt(db: SupportDatabase, now: number) {
  await db.insert(schema.dailyCheckIns).values({
    dataset, day: dailyCheckInDay(now), claimToken: crypto.randomUUID(), claimedAt: now, status: "skipped",
  });
}

async function seedHistory(db: SupportDatabase, now: number) {
  const historyDays = [49, 55, 62, 68, 74, 80, 85, 91, 97, 104, 111, 118];
  await db.insert(schema.records).values(historyDays.map((daysAgo, i) => ({
    dataset, occurredAt: new Date(now - daysAgo * DAY_MS), partner: "self" as const,
    method: i % 3 === 0 ? "おもちゃ" : "おてて", amount: i % 5 + 1, pleasure: (i + 2) % 5 + 1,
    otomoId: i % 2 ? audio.id : comic.id, otomoLabel: i % 2 ? audio.name : comic.name,
  })));

  const shops = [
    { category: "massage", name: "サンプル店 ひだまり", area: "サンプル駅前", staffName: "みどり（例）", priceYen: 6000, durationMinutes: 60, rating: 4 },
    { category: "mens_esthe", name: "サンプル店 こもれび", area: "サンプル駅前", staffName: "あお（例）", priceYen: 10000, durationMinutes: 90, rating: 5 },
    { category: "massage", name: "サンプル店 ひだまり", area: "サンプル駅前", staffName: "みどり（例）", priceYen: 4500, durationMinutes: 45, rating: 3 },
  ] as const;
  await db.insert(schema.records).values(shops.map((shopDetails, index) => ({
    dataset, occurredAt: new Date(now - (5 + index * 10) * DAY_MS), partner: "partner" as const,
    companionKind: "shop" as const, shopDetails, memo: "履歴検索用のサンプル記録",
  })));

  await db.insert(schema.urges).values(historyDays.map((daysAgo, index) => ({
    dataset, occurredAt: new Date(now - daysAgo * DAY_MS - (index + 1) * hour), level: index % 5 + 1,
  })));
  await db.insert(schema.weights).values(historyDays.map((daysAgo, i) => ({
    dataset, date: jstCalendarDay(now - daysAgo * DAY_MS), kg: 69 + (i % 3) * 0.2,
  })));

  await db.insert(schema.counselingEntries).values([2, 9, 20, 36, 53, 78].map((daysAgo, i) => ({
    dataset, id: crypto.randomUUID(), recordedAt: now - daysAgo * DAY_MS,
    mood: (i + 2) % 5 + 1, sleep: (i + 3) % 5 + 1, fatigue: (i + 1) % 5 + 1, condition: i % 5 + 1, urge: i % 5 + 1,
  })));

  const achievedAt = now - 64 * DAY_MS;
  await db.insert(schema.supportHolds).values({
    dataset, startedAt: achievedAt - 3 * DAY_MS, deadline: achievedAt, endedAt: achievedAt,
    outcomeEnabled: true, achievementNoticeSeen: true,
  });
  const failedAt = now - 8 * DAY_MS;
  const [failedHold] = await db.insert(schema.supportHolds).values({
    dataset, startedAt: failedAt - DAY_MS, deadline: failedAt + 2 * DAY_MS, endedAt: failedAt,
    outcomeEnabled: true, failureNoticeSeen: true,
  }).returning({ id: schema.supportHolds.id });
  if (!failedHold) throw new Error("検証用のおあずけを作成できませんでした。");
  const [failureRecord] = await db.insert(schema.records).values({
    dataset, occurredAt: new Date(failedAt), partner: "self", method: "おてて", amount: 3, pleasure: 4, supportHoldId: failedHold.id,
  }).returning({ id: schema.records.id });
  if (!failureRecord) throw new Error("検証用の記録を作成できませんでした。");

  await db.insert(schema.supportPlans).values({
    dataset, id: crypto.randomUUID(), name: "いつもの短めプラン", setup: soloPlan, updatedAt: now - 4 * DAY_MS,
  });
  const savedAt = now - 4 * DAY_MS;
  await db.insert(schema.supportSessions).values([
    { dataset, id: crypto.randomUUID(), setup: soloSession, state: "saved", startedAt: failedAt - 7 * minute,
      stoppedAt: failedAt, cooldownMs: 2 * minute, recordId: failureRecord.id },
    { dataset, id: crypto.randomUUID(), setup: soloSession, state: "saved", startedAt: savedAt - 5 * minute,
      stoppedAt: savedAt, cooldownMs: minute },
  ]);
}

export async function seedScenario(db: SupportDatabase, preset: TestPresetId, now: number) {
  switch (preset) {
    case "standard":
    case "empty":
      return;
    case "daily":
      await db.insert(schema.weights).values([
        { dataset, date: jstCalendarDay(now - DAY_MS), kg: 66.8 },
        { dataset, date: jstCalendarDay(now), kg: 67.1 },
      ]);
      return;
    case "hold":
    case "hold-soon":
      await db.insert(schema.supportHolds).values({
        dataset, startedAt: now - hour,
        deadline: now + (preset === "hold" ? 3 * DAY_MS : 2 * minute), outcomeEnabled: true,
      });
      break;
    case "timer":
      await db.insert(schema.supportSessions).values({
        dataset, id: crypto.randomUUID(), setup: soloSession, state: "stopped",
        startedAt: now - 8 * minute, stoppedAt: now - minute, cooldownMs: 2 * minute,
      });
      break;
    case "history":
      await seedHistory(db, now);
      break;
  }
  await skipDailyPrompt(db, now);
}
