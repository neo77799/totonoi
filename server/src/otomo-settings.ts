import { defineAction, z } from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import { DEFAULT_OTOMO, OTOMO_REACTIONS } from "./otomo";
import { otomoSettings } from "./schema";
import { database, type SupportDatabase } from "./support/database";
import { dataset, otomoId, type Dataset } from "./action-fields";
import { requireDataset } from "./deployment";

const item = z.object({ id: otomoId, name: z.string().trim().min(1).max(40), reaction: z.enum(OTOMO_REACTIONS), hidden: z.boolean() });
const revision = z.number().int().nonnegative();
const settings = z.object({ revision, items: z.array(item).max(100) });

export async function getOtomo(db: SupportDatabase, mode: Dataset) {
  const [saved] = await db.select().from(otomoSettings).where(eq(otomoSettings.dataset, mode)).limit(1);
  return { revision: saved?.revision ?? 0, items: saved?.items ?? [...DEFAULT_OTOMO] };
}

export async function getOtomoLabel(db: SupportDatabase, mode: Dataset, id: string) {
  const { items } = await getOtomo(db, mode);
  const entry = items.find((candidate) => candidate.id === id);
  if (!entry) throw new Error("おともが見つかりません。選び直してください。");
  return entry.name;
}

export const otomoActions = {
  listOtomo: defineAction({
    description: "指定したデータ区分のおとも設定を読み込みます。",
    request: z.object({ dataset }),
    response: settings,
    async handler(ctx, args) {
      requireDataset(args.dataset);
      return getOtomo(database(ctx), args.dataset);
    },
  }),
  saveOtomo: defineAction({
    description: "指定したデータ区分のおとも設定を保存します。",
    request: settings.extend({ dataset }),
    response: settings,
    async handler(ctx, { dataset, revision, items }) {
      requireDataset(dataset);
      const saved = await database(ctx).transaction(async (tx) => {
        const current = await getOtomo(tx, dataset);
        const byId = new Map(items.map((entry) => [entry.id, entry]));
        if (byId.size !== items.length || current.items.some((entry) => !byId.has(entry.id))) {
          throw new Error("おともは削除できません。使わないものは非表示にできます。");
        }
        const normalized = items.map((entry) => {
          const preset = DEFAULT_OTOMO.find((candidate) => candidate.id === entry.id);
          if (!preset && entry.id.startsWith("preset-")) throw new Error("無効なおともの項目です。");
          return { ...entry, reaction: preset?.reaction ?? "custom" as const };
        });
        const values = { dataset, revision: revision + 1, items: normalized };
        const [next] = revision === 0
          ? await tx.insert(otomoSettings).values(values).onConflictDoNothing().returning()
          : await tx.update(otomoSettings).set(values)
            .where(and(eq(otomoSettings.dataset, dataset), eq(otomoSettings.revision, revision))).returning();
        if (!next) throw new Error("別の画面でおとも設定が変わりました。開き直してください。");
        return next;
      });
      ctx.invalidateQueries();
      return saved;
    },
  }),
};
