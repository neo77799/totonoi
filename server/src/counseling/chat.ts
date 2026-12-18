import { defineAction, z } from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import { dataset } from "../action-fields";
import { dailyCheckInDay } from "../daily/day";
import { requireDataset } from "../deployment";
import { counselingChatDays } from "../schema";
import { database } from "../support/database";

const key = z.object({ dataset }).strict();
const dayKey = z.iso.date();

export const counselingChatActions = {
  getCounselingChat: defineAction({
    description: "ととまるとの雑談の会話日と、その日の利用状況を表示します。",
    request: key,
    response: z.object({ day: dayKey, used: z.boolean() }),
    async handler(ctx, { dataset }) {
      requireDataset(dataset);
      const day = dailyCheckInDay(Date.now());
      const [entry] = await database(ctx).select({ day: counselingChatDays.day }).from(counselingChatDays)
        .where(and(eq(counselingChatDays.dataset, dataset), eq(counselingChatDays.day, day))).limit(1);
      return { day, used: entry != null };
    },
  }),

  useCounselingChat: defineAction({
    description: "最初の回答が選ばれた会話日に、雑談の利用印だけを残します。",
    request: key.extend({ day: dayKey }),
    response: z.object({ day: dayKey, status: z.enum(["started", "used", "changed"]) }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const day = dailyCheckInDay(Date.now());
      if (args.day !== day) return { day, status: "changed" } as const;

      const [entry] = await database(ctx).insert(counselingChatDays).values({ dataset: args.dataset, day })
        .onConflictDoNothing({ target: [counselingChatDays.dataset, counselingChatDays.day] })
        .returning({ day: counselingChatDays.day });
      return { day, status: entry ? "started" : "used" } as const;
    },
  }),
};
