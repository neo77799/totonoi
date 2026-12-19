import { defineAction, z } from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import * as schema from "../schema";
import { parseDate } from "../support/records";
import { dataset, rank } from "../action-fields";
import { urgeOut, urgeToOut } from "./contract";
import { requireDataset } from "../deployment";
import { initializeGraphStartDate } from "../graph-settings";

export const urgeActions = {
  addUrge: defineAction({
    description: "指定したデータ区分にほてほて記録を1件追加します（日時とほてほて度1〜5）。",
    request: z.object({
      dataset,
      occurredAt: z.string().min(1),
      level: rank,
      memo: z.string().trim().max(200).nullable().optional(),
    }),
    response: z.object({ urge: urgeOut }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      const inserted = await db.transaction(async (tx) => {
        const now = Date.now();
        const occurredAt = parseDate(args.occurredAt);
        const [urge] = await tx
          .insert(schema.urges)
          .values({ dataset: args.dataset, occurredAt, level: args.level, memo: args.memo || null })
          .returning();
        if (!urge) throw new Error("記録の保存に失敗しました");
        await initializeGraphStartDate(tx, args.dataset, occurredAt, now);
        return urge;
      });
      ctx.invalidateQueries();
      return { urge: urgeToOut(inserted) };
    },
  }),

  updateUrge: defineAction({
    description: "指定したデータ区分の既存のほてほて記録（日時・度合い）を更新します。",
    request: z.object({
      id: z.number().int().positive(),
      dataset,
      occurredAt: z.string().min(1),
      level: rank,
    }),
    response: z.object({ urge: urgeOut }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      const [updated] = await db
        .update(schema.urges)
        .set({ occurredAt: parseDate(args.occurredAt), level: args.level })
        .where(and(eq(schema.urges.id, args.id), eq(schema.urges.dataset, args.dataset)))
        .returning();
      if (!updated) throw new Error("その記録は見つかりませんでした");
      ctx.invalidateQueries();
      return { urge: urgeToOut(updated) };
    },
  }),

  deleteUrge: defineAction({
    description: "指定したデータ区分のほてほて記録を1件削除します。",
    request: z.object({ id: z.number().int().positive(), dataset }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.urges)
        .where(and(eq(schema.urges.id, args.id), eq(schema.urges.dataset, args.dataset)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
};
