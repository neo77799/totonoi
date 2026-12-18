import { defineAction, z } from "@hatch/space-sdk";
import { and, desc, eq, ne } from "drizzle-orm";
import { getOtomoLabel } from "../otomo-settings";
import { allowsOtomo, emptyOtomo } from "../record-companion";
import { companionKindField, shopDetailsField } from "../record-companion-validation";
import { supportPlans, supportSessions } from "../schema";
import { database, type SupportDatabase } from "./database";
import { activeHold, DAY_MS, startHold } from "./holds";
import { claimHoldOutcome, readSupportHolds } from "./outcomes";
import { writeRecord } from "./records";
import { dataset, id, rank, type Dataset } from "../action-fields";
import { planSetup, sessionSetup, type PlanSetup } from "./types";
import { requireDataset } from "../deployment";

const ok = z.object({ ok: z.boolean() });
const outcomeKind = z.enum(["achieved", "failed"]);
const holdOut = z.object({
  id: z.number(), startedAt: z.number(), deadline: z.number(), endedAt: z.number().nullable(),
  firstRecordAt: z.number().nullable(),
  status: z.enum(["active", "achieved", "failed", "ended"]),
  outcome: z.object({ result: outcomeKind, at: z.number() }).nullable(),
});
const sessionOut = z.object({
  id: z.string(), setup: sessionSetup, state: z.enum(["running", "stopped", "saved"]),
  startedAt: z.number(), stoppedAt: z.number().nullable(), cooldownSince: z.number().nullable(),
  cooldownMs: z.number(), recordId: z.number().nullable(),
});
const planOut = z.object({ id: z.string(), name: z.string(), setup: planSetup });
const sessionId = z.object({ dataset, id });
const holdDuration = z.union([z.literal(1), z.literal(3), z.literal(7)]);

async function setupOtomo(db: SupportDatabase, mode: Dataset, setup: PlanSetup) {
  if (!allowsOtomo(setup.partner)) return emptyOtomo;
  return { otomoLabel: setup.otomoId ? await getOtomoLabel(db, mode, setup.otomoId) : null };
}

export const supportActions = {
  listSupport: defineAction({
    description: "おたのしみのプラン、おあずけ、計測と履歴を表示します。",
    request: z.object({ dataset }),
    response: z.object({ serverNow: z.number(), holds: z.array(holdOut), plans: z.array(planOut), sessions: z.array(sessionOut) }),
    async handler(ctx, { dataset }) {
      requireDataset(dataset);
      const db = database(ctx);
      const now = Date.now();
      const holds = await readSupportHolds(db, dataset, now);
      const plans = await db.select().from(supportPlans).where(eq(supportPlans.dataset, dataset)).orderBy(desc(supportPlans.updatedAt));
      const sessions = await db.select().from(supportSessions).where(eq(supportSessions.dataset, dataset)).orderBy(desc(supportSessions.startedAt));

      return {
        serverNow: now,
        holds,
        plans,
        sessions,
      };
    },
  }),

  claimSupportOutcome: defineAction({
    description: "ホームで表示するおあずけの結果を、期間と結果ごとに一度だけ取得します。",
    request: z.object({ dataset, id: z.number().int().positive(), result: outcomeKind }),
    response: z.object({ claimed: z.boolean() }),
    async handler(ctx, { dataset, id, result }) {
      requireDataset(dataset);
      const claimed = await database(ctx).transaction((tx) => claimHoldOutcome(tx, dataset, id, result, Date.now()));
      return { claimed };
    },
  }),

  startSupportHold: defineAction({
    description: "おあずけを開始します。",
    request: z.object({ dataset, days: holdDuration.optional(), deadline: z.number().int().max(8640000000000000).optional() })
      .refine(({ days, deadline }) => (days == null) !== (deadline == null)),
    response: ok,
    async handler(ctx, args) {
      requireDataset(args.dataset);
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
      requireDataset(args.dataset);
      await database(ctx).transaction(async (tx) => {
        const previous = args.setup.partner === "partner" && args.setup.companionKind === undefined
          ? (await tx.select({ setup: supportPlans.setup }).from(supportPlans).where(and(
            eq(supportPlans.dataset, args.dataset), eq(supportPlans.id, args.id),
          )).limit(1))[0]
          : undefined;
        const setup = {
          ...args.setup,
          companionKind: args.setup.partner === "partner"
            ? args.setup.companionKind === undefined ? previous?.setup.companionKind ?? null : args.setup.companionKind
            : null,
          ...await setupOtomo(tx, args.dataset, args.setup),
        };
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
      requireDataset(args.dataset);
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
      requireDataset(args.dataset);
      await database(ctx).transaction(async (tx) => {
        const pending = await tx.select({ id: supportSessions.id }).from(supportSessions)
          .where(and(eq(supportSessions.dataset, args.dataset), ne(supportSessions.state, "saved"))).limit(1);
        if (pending[0]?.id === args.id) return;
        if (pending.length > 0) throw new Error("進行中の計測か、保存前の計測があります。");
        const now = Date.now();
        if (await activeHold(tx, args.dataset, now)) throw new Error("おあずけ期間が終わってから計測できます。");
        const setup = {
          ...args.setup,
          companionKind: args.setup.partner === "partner" ? args.setup.companionKind ?? null : null,
          shopDetails: args.setup.partner === "partner" && args.setup.companionKind === "shop" ? args.setup.shopDetails : null,
          ...await setupOtomo(tx, args.dataset, args.setup),
        };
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
      requireDataset(args.dataset);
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
      partner: planSetup.shape.partner.optional(),
      companionKind: companionKindField,
      shopDetails: shopDetailsField,
      amount: rank.nullable().optional(),
      pleasure: rank.nullable().optional(),
      memo: z.string().trim().max(200).optional(),
      holdToken: z.string().optional(),
    }),
    response: ok,
    async handler(ctx, args) {
      requireDataset(args.dataset);
      await database(ctx).transaction(async (tx) => {
        const where = and(eq(supportSessions.id, args.id), eq(supportSessions.dataset, args.dataset));
        const [session] = await tx.select().from(supportSessions).where(where).limit(1);
        if (session?.state === "saved") return;
        if (!session || session.state !== "stopped" || session.stoppedAt == null) throw new Error("計測を止めてから保存してください。");
        const setup = allowsOtomo(session.setup.partner) ? session.setup : { ...session.setup, ...emptyOtomo };
        const result = args.choice === "record" ? await writeRecord(tx, {
          dataset: args.dataset,
          occurredAt: args.occurredAt ?? new Date(session.stoppedAt).toISOString(),
          partner: args.partner === undefined ? setup.partner : args.partner,
          companionKind: args.companionKind === undefined ? setup.companionKind : args.companionKind,
          shopDetails: args.shopDetails === undefined ? setup.shopDetails : args.shopDetails,
          method: args.partner === undefined || args.partner === setup.partner ? setup.method : null,
          inspiration: setup.inspiration,
          otomoId: setup.otomoId,
          sessionOtomoLabel: setup.otomoLabel ?? null,
          amount: args.amount,
          pleasure: args.pleasure,
          memo: args.memo,
          holdToken: args.holdToken,
        }, Date.now()) : null;
        await tx.update(supportSessions).set({ state: "saved", recordId: result?.record.id ?? null, setup }).where(where);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
};
