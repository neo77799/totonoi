import { defineAction, z } from "@hatch/space-sdk";
import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import { getOtomoLabel } from "../otomo-settings";
import { records, supportHolds, supportPlans, supportSessions } from "../schema";
import { database } from "./database";
import { activeHold, DAY_MS, startHold } from "./holds";
import { writeRecord } from "./records";
import { dataset, id, planSetup, rank, sessionSetup } from "./types";

const ok = z.object({ ok: z.boolean() });
const holdOut = z.object({
  id: z.number(), startedAt: z.number(), deadline: z.number(), endedAt: z.number().nullable(),
  firstRecordAt: z.number().nullable(),
  status: z.enum(["active", "achieved", "failed", "ended"]),
});
const sessionOut = z.object({
  id: z.string(), setup: sessionSetup, state: z.enum(["running", "stopped", "saved"]),
  startedAt: z.number(), stoppedAt: z.number().nullable(), cooldownSince: z.number().nullable(),
  cooldownMs: z.number(), recordId: z.number().nullable(),
});
const planOut = z.object({ id: z.string(), name: z.string(), setup: planSetup });
const sessionId = z.object({ dataset, id });
const holdDuration = z.union([z.literal(1), z.literal(3), z.literal(7)]);

export const supportActions = {
  listSupport: defineAction({
    description: "おたのしみのプラン、おあずけ、計測と履歴を表示します。",
    request: z.object({ dataset }),
    response: z.object({ serverNow: z.number(), holds: z.array(holdOut), plans: z.array(planOut), sessions: z.array(sessionOut) }),
    async handler(ctx, { dataset }) {
      const db = database(ctx);
      const now = Date.now();
      const holds = await db.select({
        id: supportHolds.id, startedAt: supportHolds.startedAt, deadline: supportHolds.deadline,
        endedAt: supportHolds.endedAt, recordCount: count(records.id),
        firstRecordAt: sql<number | null>`min(${records.occurredAt})`,
      }).from(supportHolds)
        .leftJoin(records, and(eq(records.supportHoldId, supportHolds.id), eq(records.dataset, dataset)))
        .where(eq(supportHolds.dataset, dataset))
        .groupBy(supportHolds.id).orderBy(desc(supportHolds.id));
      const plans = await db.select().from(supportPlans).where(eq(supportPlans.dataset, dataset)).orderBy(desc(supportPlans.updatedAt));
      const sessions = await db.select().from(supportSessions).where(eq(supportSessions.dataset, dataset)).orderBy(desc(supportSessions.startedAt));

      return {
        serverNow: now,
        holds: holds.map(({ recordCount, ...hold }): z.infer<typeof holdOut> => {
          if (recordCount > 0) return { ...hold, status: "failed" };
          if (hold.endedAt != null && hold.endedAt < hold.deadline) return { ...hold, status: "ended" };
          return { ...hold, status: hold.deadline <= now ? "achieved" : "active" };
        }),
        plans,
        sessions,
      };
    },
  }),

  startSupportHold: defineAction({
    description: "おあずけを開始します。",
    request: z.object({ dataset, days: holdDuration.optional(), deadline: z.number().int().max(8640000000000000).optional() })
      .refine(({ days, deadline }) => (days == null) !== (deadline == null)),
    response: ok,
    async handler(ctx, args) {
      await database(ctx).transaction(async (tx) => {
        const now = Date.now();
        await startHold(tx, args.dataset, args.days != null ? now + args.days * DAY_MS : args.deadline!, now);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSupportPlan: defineAction({
    description: "ととのいサポートのプランを保存します。",
    request: z.object({ dataset, id, name: z.string().trim().min(1).max(60), setup: planSetup }),
    response: ok,
    async handler(ctx, args) {
      await database(ctx).transaction(async (tx) => {
        const setup = { ...args.setup, otomoLabel: args.setup.otomoId ? await getOtomoLabel(tx, args.dataset, args.setup.otomoId) : null };
        const updatedAt = Date.now();
        const [saved] = await tx.insert(supportPlans).values({ ...args, setup, updatedAt })
          .onConflictDoUpdate({
            target: supportPlans.id,
            set: { name: args.name, setup, updatedAt },
            setWhere: eq(supportPlans.dataset, args.dataset),
          }).returning({ id: supportPlans.id });
        if (!saved) throw new Error("プランを保存できませんでした。");
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteSupportPlan: defineAction({
    description: "保存したととのいサポートのプランを削除します。",
    request: sessionId,
    response: ok,
    async handler(ctx, args) {
      await database(ctx).delete(supportPlans).where(and(eq(supportPlans.dataset, args.dataset), eq(supportPlans.id, args.id)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  startSupportSession: defineAction({
    description: "ストップウォッチを開始します。",
    request: sessionId.extend({ setup: sessionSetup }),
    response: ok,
    async handler(ctx, args) {
      await database(ctx).transaction(async (tx) => {
        const pending = await tx.select({ id: supportSessions.id }).from(supportSessions)
          .where(and(eq(supportSessions.dataset, args.dataset), ne(supportSessions.state, "saved"))).limit(1);
        if (pending[0]?.id === args.id) return;
        if (pending.length > 0) throw new Error("進行中の計測か、保存前の計測があります。");
        const now = Date.now();
        if (await activeHold(tx, args.dataset, now)) throw new Error("おあずけ期間が終わってから計測できます。");
        const setup = { ...args.setup, otomoLabel: args.setup.otomoId ? await getOtomoLabel(tx, args.dataset, args.setup.otomoId) : null };
        await tx.insert(supportSessions).values({ ...args, setup, state: "running", startedAt: now });
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  changeSupportSession: defineAction({
    description: "クールダウンの開始・終了、計測の停止、未保存の計測の破棄を行います。",
    request: sessionId.extend({ command: z.enum(["cooldownStart", "cooldownEnd", "stop", "discard"]) }),
    response: ok,
    async handler(ctx, args) {
      await database(ctx).transaction(async (tx) => {
        const where = and(eq(supportSessions.id, args.id), eq(supportSessions.dataset, args.dataset));
        const [session] = await tx.select().from(supportSessions).where(where).limit(1);
        if (!session || session.state === "saved") return;
        if (args.command === "discard") {
          await tx.delete(supportSessions).where(where);
          return;
        }
        if (session.state !== "running") return;
        const now = Math.max(session.startedAt, Date.now());
        const cooldownMs = session.cooldownMs + (session.cooldownSince == null ? 0 : Math.max(0, now - session.cooldownSince));
        if (args.command === "cooldownStart" && session.cooldownSince == null) {
          await tx.update(supportSessions).set({ cooldownSince: now }).where(where);
        } else if (args.command === "cooldownEnd" && session.cooldownSince != null) {
          await tx.update(supportSessions).set({ cooldownSince: null, cooldownMs }).where(where);
        } else if (args.command === "stop") {
          await tx.update(supportSessions).set({ state: "stopped", stoppedAt: now, cooldownSince: null, cooldownMs }).where(where);
        }
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSupportSession: defineAction({
    description: "計測だけを保存、または計測とカレンダーの記録を一緒に保存します。",
    request: sessionId.extend({
      choice: z.enum(["record", "measurement"]),
      occurredAt: z.string().optional(),
      amount: rank.nullable().optional(),
      pleasure: rank.nullable().optional(),
      memo: z.string().trim().max(200).optional(),
      holdToken: z.string().optional(),
    }),
    response: ok,
    async handler(ctx, args) {
      await database(ctx).transaction(async (tx) => {
        const where = and(eq(supportSessions.id, args.id), eq(supportSessions.dataset, args.dataset));
        const [session] = await tx.select().from(supportSessions).where(where).limit(1);
        if (session?.state === "saved") return;
        if (!session || session.state !== "stopped" || session.stoppedAt == null) throw new Error("計測を止めてから保存してください。");
        const result = args.choice === "record" ? await writeRecord(tx, {
          dataset: args.dataset,
          occurredAt: args.occurredAt ?? new Date(session.stoppedAt).toISOString(),
          partner: session.setup.partner,
          method: session.setup.method,
          inspiration: session.setup.inspiration,
          otomoId: session.setup.otomoId,
          amount: args.amount,
          pleasure: args.pleasure,
          memo: args.memo,
          holdToken: args.holdToken,
        }, Date.now()) : null;
        await tx.update(supportSessions).set({ state: "saved", recordId: result?.record.id ?? null }).where(where);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
};
