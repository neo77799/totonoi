import { defineAction, z } from "@hatch/space-sdk";
import { and, eq, isNotNull, lte, or } from "drizzle-orm";
import { dailyCheckIns, urges, weights } from "../schema";
import { database, type SupportDatabase } from "../support/database";
import { dataset, id, rank, type Dataset } from "../action-fields";
import { DAILY_CLAIM_LEASE_MS, DAILY_INTENTIONS, dailyCheckInDay, jstCalendarDay } from "./day";
import { requireDataset } from "../deployment";
import { initializeGraphStartDate } from "../graph-settings";

const dayKey = z.iso.date();
const intention = z.enum(DAILY_INTENTIONS);
const weightKg = z.number().min(20).max(300);
const base = z.object({ dataset, day: dayKey });
const claimKey = base.extend({ token: id });
const weightAnswer = z.object({ date: dayKey, kg: weightKg, expectedKg: weightKg.nullable() });
const ok = z.object({ ok: z.literal(true) });

const dailyRow = (mode: Dataset, day: string) => and(eq(dailyCheckIns.dataset, mode), eq(dailyCheckIns.day, day));
const ownedClaim = ({ dataset, day, token }: z.infer<typeof claimKey>) => and(dailyRow(dataset, day), eq(dailyCheckIns.claimToken, token));

async function saveMeasuredWeight(tx: SupportDatabase, mode: Dataset, answer: z.infer<typeof weightAnswer>) {
  const { date, kg, expectedKg } = answer;
  const [saved] = expectedKg === null
    ? await tx.insert(weights).values({ dataset: mode, date, kg }).onConflictDoNothing({
      target: [weights.dataset, weights.date],
    }).returning({ id: weights.id })
    : await tx.update(weights).set({ kg, updatedAt: new Date() }).where(and(
      eq(weights.dataset, mode), eq(weights.date, date), eq(weights.kg, expectedKg),
    )).returning({ id: weights.id });
  if (!saved) throw new Error("体重の記録が変わりました。現在の値を確認してから、もう一度保存してください。");
}

export const dailyActions = {
  getDailyCheckIn: defineAction({
    description: "現在の相談日と、その日の案内・予定の状態を表示します。",
    request: z.object({ dataset }),
    response: z.object({
      serverNow: z.number(), day: dayKey, calendarDay: dayKey,
      status: z.enum(["available", "claimed", "skipped", "saved"]), intention: intention.nullable(),
      claimAvailableAt: z.number().nullable(),
    }),
    async handler(ctx, { dataset }) {
      requireDataset(dataset);
      const serverNow = Date.now();
      const day = dailyCheckInDay(serverNow);
      const [current] = await database(ctx).select({
        status: dailyCheckIns.status, intention: dailyCheckIns.intention, claimedAt: dailyCheckIns.claimedAt,
      }).from(dailyCheckIns).where(dailyRow(dataset, day)).limit(1);
      const claimAvailableAt = current?.status === "claimed" ? current.claimedAt + DAILY_CLAIM_LEASE_MS : null;
      const status: typeof dailyCheckIns.$inferSelect.status | "available" =
        claimAvailableAt != null && claimAvailableAt <= serverNow ? "available" : current?.status ?? "available";
      return { serverNow, day, calendarDay: jstCalendarDay(serverNow), status, intention: current?.intention ?? null, claimAvailableAt };
    },
  }),

  claimDailyCheckIn: defineAction({
    description: "毎日の案内を表示する権利を取得、または更新します。",
    request: claimKey,
    response: z.object({ claimed: z.boolean(), day: dayKey, calendarDay: dayKey }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = database(ctx);
      const now = Date.now();
      const day = dailyCheckInDay(now);
      const [claim] = args.day === day
        ? await db.insert(dailyCheckIns).values({
          dataset: args.dataset, day, claimToken: args.token, claimedAt: now, status: "claimed",
        }).onConflictDoUpdate({
          target: [dailyCheckIns.dataset, dailyCheckIns.day],
          set: { claimToken: args.token, claimedAt: now },
          setWhere: and(eq(dailyCheckIns.status, "claimed"), or(
            eq(dailyCheckIns.claimToken, args.token), lte(dailyCheckIns.claimedAt, now - DAILY_CLAIM_LEASE_MS),
          )),
        }).returning({ day: dailyCheckIns.day })
        // A consultation already in progress can continue after the day rolls over.
        : await db.update(dailyCheckIns).set({ claimedAt: now })
          .where(and(ownedClaim(args), eq(dailyCheckIns.status, "claimed"))).returning({ day: dailyCheckIns.day });
      return { claimed: claim != null, day: claim?.day ?? day, calendarDay: jstCalendarDay(now) };
    },
  }),

  skipDailyCheckIn: defineAction({
    description: "その相談日をスキップします。予定や測定値は保存しません。",
    request: claimKey,
    response: ok,
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = database(ctx);
      const [skipped] = await db.update(dailyCheckIns).set({ status: "skipped" })
        .where(and(ownedClaim(args), eq(dailyCheckIns.status, "claimed"))).returning({ day: dailyCheckIns.day });
      if (!skipped) {
        const [previous] = await db.select({ day: dailyCheckIns.day }).from(dailyCheckIns)
          .where(and(ownedClaim(args), eq(dailyCheckIns.status, "skipped"))).limit(1);
        if (!previous) throw new Error("この日の相談はすでに終了しています。");
      }
      return { ok: true as const };
    },
  }),

  saveDailyCheckIn: defineAction({
    description: "その日の相談の予定と、答えた測定値をまとめて保存します。",
    request: claimKey.extend({
      intention: intention.nullable().optional(),
      urge: z.object({ level: rank, occurredAt: z.iso.datetime() }).optional(),
      weight: weightAnswer.optional(),
    }),
    response: ok,
    async handler(ctx, args) {
      requireDataset(args.dataset);
      await database(ctx).transaction(async (tx) => {
        const [saved] = await tx.update(dailyCheckIns).set({ status: "saved", intention: args.intention ?? null })
          .where(and(ownedClaim(args), eq(dailyCheckIns.status, "claimed"))).returning({ day: dailyCheckIns.day });
        if (!saved) {
          const [previous] = await tx.select({ day: dailyCheckIns.day }).from(dailyCheckIns)
            .where(and(ownedClaim(args), eq(dailyCheckIns.status, "saved"))).limit(1);
          if (!previous) throw new Error("この日の相談はすでに終了しています。");
          return;
        }

        const now = Date.now();
        if (args.urge) {
          const dayStart = Date.parse(`${saved.day}T06:00:00+09:00`);
          const time = Math.max(dayStart, Math.min(now, Date.parse(args.urge.occurredAt)));
          await tx.insert(urges).values({ dataset: args.dataset, occurredAt: new Date(time), level: args.urge.level });
          await initializeGraphStartDate(tx, args.dataset, new Date(time), now);
        }
        if (args.weight) {
          if (args.weight.date < saved.day || args.weight.date > jstCalendarDay(now)) {
            throw new Error("体重の測定日を確認してください。");
          }
          await saveMeasuredWeight(tx, args.dataset, args.weight);
        }
      });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  updateDailyIntention: defineAction({
    description: "保存済みの今日の予定だけを変更します。",
    request: base.extend({ intention }),
    response: ok,
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const [updated] = await database(ctx).update(dailyCheckIns).set({ intention: args.intention }).where(and(
        dailyRow(args.dataset, args.day), eq(dailyCheckIns.status, "saved"), isNotNull(dailyCheckIns.intention),
      )).returning({ day: dailyCheckIns.day });
      if (!updated) throw new Error("変更する予定が見つかりませんでした。");
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
};
