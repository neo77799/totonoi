import { defineAction, z } from "@hatch/space-sdk";
import * as schema from "../schema";
import { findRecord, recordImpact, undoHoldRecord, verifyImpact } from "../support/holds";
import { parseDate, removeRecord, writeRecord } from "../support/records";
import { dataset } from "../action-fields";
import { saveWeight } from "../weights";
import { recordFields, recordOut, recordToOut } from "./contract";
import { requireDataset } from "../deployment";

export const recordActions = {
  previewRecordImpact: defineAction({
    description: "追加・編集・削除が、おあずけ期間に与える影響を確認します。",
    request: z.object({
      dataset, id: z.number().int().positive().optional(), occurredAt: z.string().nullable(),
    }),
    response: z.object({
      message: z.string().nullable(), token: z.string().nullable(), blocked: z.boolean(),
      kind: z.enum(["current", "achieved", "previous"]).nullable(),
    }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      const before = args.id == null ? undefined : await findRecord(db, args.dataset, args.id);
      const at = args.occurredAt == null ? null : parseDate(args.occurredAt).getTime();
      const { message, token, blocked, kind } = await recordImpact(db, args.dataset, at, before, Date.now());
      return { message, token, blocked, kind };
    },
  }),

  addRecord: defineAction({
    description: "指定したデータ区分にととのい記録を1件追加します（日時必須、方法・量・気持ちよさ・体重などは任意）。",
    request: z.object({ ...recordFields, requestKey: z.string().uuid().optional() }),
    response: z.object({ record: recordOut }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      const { record } = await db.transaction(async (tx) => {
        const result = await writeRecord(tx, args, Date.now());
        if (result.created) await saveWeight(tx, args.dataset, args.weightDate, args.weightKg);
        return result;
      });
      ctx.invalidateQueries();
      return { record: recordToOut(record) };
    },
  }),

  stampRecord: defineAction({
    description: "今の時刻を1タップで記録し、進行中のおあずけがあれば終了します。",
    request: z.object({ dataset, requestKey: z.string().uuid() }),
    response: z.object({ record: recordOut, endedHold: z.boolean() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const { record, endedHold } = await ctx.db<typeof schema>().transaction(async (tx) => {
        const now = Date.now();
        return writeRecord(tx, { ...args, occurredAt: new Date(now).toISOString(), partner: "self", home: true }, now);
      });
      ctx.invalidateQueries();
      return { record: recordToOut(record), endedHold };
    },
  }),

  updateRecord: defineAction({
    description: "指定したデータ区分の既存のととのい記録を更新します。",
    request: z.object({ id: z.number().int().positive(), ...recordFields }),
    response: z.object({ record: recordOut }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const { record } = await ctx.db<typeof schema>().transaction(async (tx) => {
        const result = await writeRecord(tx, args, Date.now());
        await saveWeight(tx, args.dataset, args.weightDate, args.weightKg);
        return result;
      });
      ctx.invalidateQueries();
      return { record: recordToOut(record) };
    },
  }),

  deleteRecord: defineAction({
    description: "指定したデータ区分のととのい記録を1件削除します。",
    request: z.object({ id: z.number().int().positive(), dataset, holdToken: z.string().optional() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      await ctx.db<typeof schema>().transaction(async (tx) => {
        const record = await findRecord(tx, args.dataset, args.id);
        if (!record) return;
        const impact = await recordImpact(tx, args.dataset, null, record, Date.now());
        verifyImpact(impact, args.holdToken);
        await removeRecord(tx, record);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  undoStamp: defineAction({
    description: "直前のホーム打刻と、その打刻が終了させたおあずけを取り消します。",
    request: z.object({ id: z.number().int().positive(), dataset }),
    response: z.object({ ok: z.boolean(), restoredDeadline: z.number().nullable() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const restoredDeadline = await ctx.db<typeof schema>().transaction(async (tx) => {
        const record = await findRecord(tx, args.dataset, args.id);
        if (!record) return null;
        const restored = await undoHoldRecord(tx, record, Date.now());
        await removeRecord(tx, record);
        return restored;
      });
      ctx.invalidateQueries();
      return { ok: true, restoredDeadline };
    },
  }),
};
