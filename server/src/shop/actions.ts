import { defineAction, z } from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import { dataset } from "../action-fields";
import { requireDataset } from "../deployment";
import { SHOP_CATEGORIES } from "../record-companion";
import { shopBook } from "../schema";
import { database } from "../support/database";
import { shopPhoneNumber, shopWebUrl, type ShopProfile } from "./model";

const id = z.string().uuid();
const name = z.string().trim().min(1).max(100);
const short = z.string().trim().max(100).nullable();
const webUrl = z.string().trim().max(500);
const profile = z.object({
  name, category: z.enum(SHOP_CATEGORIES).nullable(), area: short,
  url: webUrl.nullable(), phone: z.string().trim().max(40).nullable(),
  memo: z.string().trim().max(200).nullable(), favorite: z.boolean(), hidden: z.boolean(),
  staff: z.array(z.object({ id, name, url: webUrl.optional() })).max(100),
  presets: z.array(z.object({
    id, name, staffId: id.nullable(), course: short,
    durationMinutes: z.number().int().positive().nullable(),
    priceYen: z.number().int().nonnegative().nullable(),
  })).max(100),
}) satisfies z.ZodType<ShopProfile>;

const entry = z.object({ id, revision: z.number().int().positive(), profile });

export const shopActions = {
  listShopBook: defineAction({
    description: "指定したデータ区分のおみせ帳を読み込みます。",
    request: z.object({ dataset }),
    response: z.object({ shops: z.array(entry) }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const shops = await database(ctx).select({ id: shopBook.id, revision: shopBook.revision, profile: shopBook.profile })
        .from(shopBook).where(eq(shopBook.dataset, args.dataset));
      return { shops };
    },
  }),
  saveShopEntry: defineAction({
    description: "指定したデータ区分のおみせとおもてなし係・コースを保存します。",
    request: z.object({ dataset, id, revision: z.number().int().nonnegative(), profile }),
    response: entry,
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const { profile, revision, id, dataset } = args;
      const url = profile.url ? shopWebUrl(profile.url) : null;
      const phone = profile.phone ? shopPhoneNumber(profile.phone) : null;
      if (profile.url && !url) throw new Error("Webページは http または https のURLを入力してください。");
      if (profile.phone && !phone) throw new Error("電話番号の形式を確認してください。");
      const staffIds = new Set(profile.staff.map((item) => item.id));
      const presetIds = new Set(profile.presets.map((item) => item.id));
      if (staffIds.size !== profile.staff.length || presetIds.size !== profile.presets.length ||
        profile.presets.some((item) => item.staffId && !staffIds.has(item.staffId))) {
        throw new Error("おもてなし係とプリセットを確認してください。");
      }
      const staff = profile.staff.map(({ url: source, ...person }) => {
        if (!source) return person;
        const url = shopWebUrl(source);
        if (!url) throw new Error("おもてなし係のWebページは http または https のURLを入力してください。");
        if (url.length > 500) throw new Error("おもてなし係のWebページのURLは500文字以内で入力してください。");
        return { ...person, url };
      });
      const db = database(ctx);
      const values = { profile: { ...profile, url, phone, staff }, revision: revision + 1 };
      const sameShop = and(eq(shopBook.dataset, dataset), eq(shopBook.id, id));
      let [saved] = revision === 0
        ? await db.insert(shopBook).values({ ...values, dataset, id }).onConflictDoNothing().returning()
        : await db.update(shopBook).set(values).where(and(sameShop, eq(shopBook.revision, revision))).returning();
      // 保存後に応答が届かなかった場合、同じID・版・内容での再試行を受け付ける。
      if (!saved) {
        [saved] = await db.select().from(shopBook).where(and(
          sameShop, eq(shopBook.revision, values.revision), eq(shopBook.profile, values.profile),
        )).limit(1);
      }
      if (!saved) throw new Error("別の画面でおみせ帳が変わりました。開き直してください。");
      ctx.invalidateQueries();
      return { id: saved.id, revision: saved.revision, profile: saved.profile };
    },
  }),
};
