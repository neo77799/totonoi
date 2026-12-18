import { eq, inArray } from "drizzle-orm";
import { jstCalendarDay } from "../daily/day";
import * as schema from "../schema";
import type { database, SupportDatabase } from "../support/database";
import { TEST_PRESET_IDS, type TestPresetId } from "./presets";
import { seedScenario } from "./scenarios";
import { sampleShopVisits, seedTestShops } from "./shops";

/* ---------- 検証データのサンプル ---------- */
const pad = (n: number) => String(n).padStart(2, "0");
function shiftKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

type Sample = {
  offset: number;
  time: string;
  method: string;
  partner: "self" | "partner";
  amount: number | null;
  pleasure: number | null;
  memo?: string;
  shopDetails?: (typeof sampleShopVisits)[number];
};
const SAMPLE_RECORDS: Sample[] = [
  { offset: -46, time: "23:10", method: "おてて", partner: "self", amount: 3, pleasure: 4 },
  { offset: -43, time: "22:40", method: "おもちゃ", partner: "self", amount: 4, pleasure: 5 },
  { offset: -40, time: "23:30", method: "おてて", partner: "self", amount: 3, pleasure: 3 },
  { offset: -36, time: "21:15", method: "なかよし", partner: "partner", amount: 5, pleasure: 5, memo: "サンプル記録", shopDetails: sampleShopVisits[0] },
  { offset: -33, time: "23:05", method: "おてて", partner: "self", amount: 2, pleasure: 3 },
  { offset: -29, time: "22:50", method: "おもちゃ", partner: "self", amount: 4, pleasure: 4 },
  { offset: -26, time: "23:20", method: "おてて", partner: "self", amount: 3, pleasure: 4 },
  { offset: -22, time: "08:05", method: "ゆめの中で", partner: "self", amount: null, pleasure: null },
  { offset: -19, time: "23:40", method: "おてて", partner: "self", amount: 4, pleasure: 5 },
  { offset: -16, time: "22:30", method: "なかよし", partner: "partner", amount: 4, pleasure: 5, shopDetails: sampleShopVisits[1] },
  { offset: -13, time: "23:15", method: "おてて", partner: "self", amount: 3, pleasure: 3 },
  { offset: -10, time: "21:45", method: "おもちゃ", partner: "self", amount: 5, pleasure: 5 },
  { offset: -10, time: "23:55", method: "おてて", partner: "self", amount: 2, pleasure: 3 },
  { offset: -7, time: "23:00", method: "おてて", partner: "self", amount: 3, pleasure: 4 },
  { offset: -4, time: "22:20", method: "ひみつ", partner: "self", amount: 4, pleasure: 4 },
  { offset: -4, time: "23:50", method: "おてて", partner: "self", amount: 2, pleasure: 2 },
  { offset: -4, time: "23:59", method: "おてて", partner: "self", amount: 1, pleasure: 2 },
  { offset: -2, time: "23:25", method: "おてて", partner: "self", amount: 4, pleasure: 5, memo: "サンプル記録" },
];
const SAMPLE_WEIGHTS: { offset: number; kg: number }[] = [
  { offset: -46, kg: 69.2 },
  { offset: -33, kg: 68.7 },
  { offset: -22, kg: 68.9 },
  { offset: -13, kg: 68.1 },
  { offset: -4, kg: 67.8 },
];

/* ほてほてのサンプル：ブランクが続くほど度合いが上がり、翌日あたりにととのう流れ */
const SAMPLE_URGES: { offset: number; time: string; level: number }[] = [
  { offset: -45, time: "22:15", level: 2 },
  { offset: -44, time: "23:05", level: 3 },
  { offset: -38, time: "21:40", level: 3 },
  { offset: -37, time: "22:50", level: 4 },
  { offset: -31, time: "22:20", level: 2 },
  { offset: -30, time: "23:10", level: 4 },
  { offset: -24, time: "22:35", level: 3 },
  { offset: -23, time: "23:20", level: 5 },
  { offset: -18, time: "21:55", level: 3 },
  { offset: -17, time: "22:45", level: 4 },
  { offset: -11, time: "22:10", level: 4 },
  { offset: -8, time: "23:00", level: 3 },
  { offset: -5, time: "22:30", level: 4 },
  { offset: -3, time: "22:05", level: 3 },
  { offset: -1, time: "22:40", level: 4 },
];

const recordFlag = "test_seeded";
const urgeFlag = "test_urges_seeded";
const shopFlag = "test_shop_book_seeded";
const testPresetKey = "test_preset";
const seedKeys = [recordFlag, urgeFlag, shopFlag];
const seedFlags = seedKeys.map((key) => ({ key, value: "1" }));

async function seedTestRecords(db: SupportDatabase, today: string) {
  for (const s of SAMPLE_RECORDS) {
    await db.insert(schema.records).values({
      dataset: "test",
      occurredAt: new Date(`${shiftKey(today, s.offset)}T${s.time}:00+09:00`),
      method: s.method,
      partner: s.partner,
      companionKind: s.shopDetails ? "shop" : null,
      shopDetails: s.shopDetails,
      amount: s.amount,
      pleasure: s.pleasure,
      memo: s.memo ?? null,
    });
  }
  for (const w of SAMPLE_WEIGHTS) {
    await db.insert(schema.weights).values({ dataset: "test", date: shiftKey(today, w.offset), kg: w.kg })
      .onConflictDoNothing({ target: [schema.weights.dataset, schema.weights.date] });
  }
}

async function seedTestUrges(db: SupportDatabase, today: string) {
  for (const u of SAMPLE_URGES) {
    await db.insert(schema.urges).values({
      dataset: "test",
      occurredAt: new Date(`${shiftKey(today, u.offset)}T${u.time}:00+09:00`),
      level: u.level,
    });
  }
}

async function seedMissingTestData(tx: SupportDatabase) {
  const created = await tx.insert(schema.meta).values(seedFlags).onConflictDoNothing().returning({ key: schema.meta.key });
  if (!created.length) return false;

  const today = jstCalendarDay(Date.now());
  if (created.some(({ key }) => key === recordFlag)) await seedTestRecords(tx, today);
  if (created.some(({ key }) => key === urgeFlag)) await seedTestUrges(tx, today);
  if (created.some(({ key }) => key === shopFlag)) await seedTestShops(tx);
  return true;
}

function isDatabaseBusy(error: unknown) {
  if (!(error instanceof Error)) return false;
  const cause = error.cause ?? error;
  return cause instanceof Error && "code" in cause && (cause.code === "SQLITE_BUSY" || cause.code === "SQLITE_LOCKED");
}

export async function initializeTestSamples(db: ReturnType<typeof database>) {
  const flags = await db.select({ key: schema.meta.key }).from(schema.meta).where(inArray(schema.meta.key, seedKeys));
  if (flags.length === seedFlags.length) return false;

  // Two first visits can start before either has committed the seed flags.
  const retryDelays = [25, 75, 150];
  for (const delay of retryDelays) {
    try {
      return await db.transaction(seedMissingTestData);
    } catch (error) {
      if (!isDatabaseBusy(error)) throw error;
      await new Promise<void>((resolve) => setTimeout(resolve, delay));
    }
  }
  return db.transaction(seedMissingTestData);
}

export async function readTestPreset(db: SupportDatabase): Promise<TestPresetId> {
  const [saved] = await db.select({ value: schema.meta.value }).from(schema.meta).where(eq(schema.meta.key, testPresetKey));
  return TEST_PRESET_IDS.find((id) => id === saved?.value) ?? "standard";
}

export async function restoreTestSamples(tx: SupportDatabase, preset: TestPresetId) {
  const now = Date.now();
  await seedTestShops(tx);
  if (preset === "standard" || preset === "history") {
    const today = jstCalendarDay(now);
    await seedTestRecords(tx, today);
    await seedTestUrges(tx, today);
  }
  await seedScenario(tx, preset, now);
  await tx.insert(schema.meta).values(seedFlags).onConflictDoNothing();
  await tx.insert(schema.meta).values({ key: testPresetKey, value: preset })
    .onConflictDoUpdate({ target: schema.meta.key, set: { value: preset } });
}
