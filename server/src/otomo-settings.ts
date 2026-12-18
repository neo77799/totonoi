import { defineAction, z } from "@hatch/space-sdk";
import { and, eq, sql } from "drizzle-orm";
import { DEFAULT_OTOMO, OTOMO_REACTIONS } from "./otomo";
import { otomoSettings, supportPlans } from "./schema";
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

export async function getOtomoLabel(db: SupportDatabase, mode: Dataset, id: string, savedLabel?: string | null) {
  const { items } = await getOtomo(db, mode);
  const entry = items.find((candidate) => candidate.id === id);
  if (entry) return entry.name;
  if (savedLabel !== undefined) return savedLabel;
  throw new Error("おともが見つかりません。選び直してください。");
}

async function writeOtomo(db: SupportDatabase, dataset: Dataset, revision: number, items: z.infer<typeof item>[]) {
  const values = { dataset, revision: revision + 1, items };
  const [next] = revision === 0
    ? await db.insert(otomoSettings).values(values).onConflictDoNothing().returning()
    : await db.update(otomoSettings).set(values)
      .where(and(eq(otomoSettings.dataset, dataset), eq(otomoSettings.revision, revision))).returning();
  if (!next) throw new Error("別の画面でおとも設定が変わりました。開き直してください。");
  return next;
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
        if (current.revision !== revision) throw new Error("別の画面でおとも設定が変わりました。開き直してください。");
        const byId = new Map(items.map((entry) => [entry.id, entry]));
        if (byId.size !== items.length || current.items.some((entry) => !byId.has(entry.id))) {
          throw new Error("おともの一覧が一致しません。開き直してください。");
        }
        const normalized = items.map((entry) => {
          const preset = DEFAULT_OTOMO.find((candidate) => candidate.id === entry.id);
          if (!preset && entry.id.startsWith("preset-")) throw new Error("無効なおともの項目です。");
          return { ...entry, reaction: preset?.reaction ?? "custom" as const };
        });
        return writeOtomo(tx, dataset, revision, normalized);
      });
      ctx.invalidateQueries();
      return saved;
    },
  }),
  deleteOtomo: defineAction({
    description: "おともの選択肢から1件削除します。保存済みの記録は保持します。",
    request: z.object({ dataset, revision, id: otomoId }),
    response: settings,
    async handler(ctx, { dataset, revision, id }) {
      requireDataset(dataset);
      const saved = await database(ctx).transaction(async (tx) => {
        const current = await getOtomo(tx, dataset);
        const remaining = current.items.filter((entry) => entry.id !== id);
        if (remaining.length === current.items.length) return current;
        if (current.revision !== revision) throw new Error("別の画面でおとも設定が変わりました。開き直してください。");
        const next = await writeOtomo(tx, dataset, revision, remaining);
        await tx.update(supportPlans).set({
          setup: sql`json_set(${supportPlans.setup}, '$.otomoId', null, '$.otomoLabel', null, '$.inspiration', null)`,
        }).where(and(eq(supportPlans.dataset, dataset), sql`json_extract(${supportPlans.setup}, '$.otomoId') = ${id}`));
        return next;
      });
      ctx.invalidateQueries();
      return saved;
    },
  }),
};
