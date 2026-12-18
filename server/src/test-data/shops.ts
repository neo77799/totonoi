import type { ShopDetails } from "../record-companion";
import { shopBook } from "../schema";
import type { ShopEntry } from "../shop/model";
import type { SupportDatabase } from "../support/database";

const hidamari = {
  name: "サンプル店 ひだまり", category: "massage", area: "サンプル駅前",
  url: "https://example.com/", phone: null, memo: "検証用のおみせです。", favorite: true, hidden: false,
  staff: [
    { id: "ec8d6002-16ce-4c02-9c42-9b9c00000001", name: "みどり（例）" },
    { id: "ec8d6002-16ce-4c02-9c42-9b9c00000002", name: "こはる（例）" },
  ],
  presets: [
    { id: "ec8d6003-16ce-4c02-9c42-9b9c00000001", name: "いつもの60分",
      staffId: "ec8d6002-16ce-4c02-9c42-9b9c00000001", course: "ゆったり60分", durationMinutes: 60, priceYen: 6000 },
    { id: "ec8d6003-16ce-4c02-9c42-9b9c00000002", name: "短め45分",
      staffId: "ec8d6002-16ce-4c02-9c42-9b9c00000002", course: "さくっと45分", durationMinutes: 45, priceYen: 4500 },
  ],
} satisfies ShopEntry["profile"];

const [station, grove, riverside, hidden] = [
  { id: "ec8d6001-16ce-4c02-9c42-9b9c00000001", revision: 1, profile: hidamari },
  { id: "ec8d6001-16ce-4c02-9c42-9b9c00000002", revision: 1, profile: {
    ...hidamari, name: "サンプル店 こもれび", category: "mens_esthe", favorite: false, url: null,
    staff: [{ id: "ec8d6002-16ce-4c02-9c42-9b9c00000003", name: "あお（例）" }],
    presets: [{ id: "ec8d6003-16ce-4c02-9c42-9b9c00000003", name: "のんびり90分",
      staffId: "ec8d6002-16ce-4c02-9c42-9b9c00000003", course: "ゆったり90分", durationMinutes: 90, priceYen: 10000 }],
  } },
  { id: "ec8d6001-16ce-4c02-9c42-9b9c00000003", revision: 1, profile: {
    ...hidamari, area: "サンプル川沿い", favorite: false, url: null, staff: [], presets: [],
  } },
  { id: "ec8d6001-16ce-4c02-9c42-9b9c00000004", revision: 1, profile: {
    ...hidamari, name: "サンプル店 夕やけ", favorite: false, hidden: true, url: null, staff: [], presets: [],
  } },
] satisfies [ShopEntry, ShopEntry, ShopEntry, ShopEntry];

export async function seedTestShops(db: SupportDatabase) {
  await db.insert(shopBook).values([station, grove, riverside, hidden].map((shop) => ({ ...shop, dataset: "test" as const })))
    .onConflictDoNothing();
}

function visit(entry: ShopEntry, rating: number, presetIndex = 0): ShopDetails {
  const { name, category, area, presets, staff } = entry.profile;
  const preset = presets[presetIndex];
  return {
    shopId: entry.id, name, category, area, rating,
    staffName: staff.find((person) => person.id === preset?.staffId)?.name,
    course: preset?.course, durationMinutes: preset?.durationMinutes, priceYen: preset?.priceYen,
  };
}

export const sampleShopVisits = [visit(station, 4), visit(grove, 5), visit(station, 3, 1), visit(riverside, 4)];
