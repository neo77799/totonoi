import { z } from "@hatch/space-sdk";

export const sectionId = z.enum([
  "overall", "pace", "hot", "ratings", "methods", "duration", "holds",
  "mood", "rest", "weight", "intention", "counseling", "comparison", "highlight", "reflection",
]);
export type SectionId = z.infer<typeof sectionId>;

const chartId = z.string().max(32);
const chart = z.object({
  id: chartId,
  title: z.string().max(80),
  kind: z.enum(["bar", "line", "dot"]),
  unit: z.string().max(10),
  labels: z.array(z.string().max(24)).min(1).max(10),
  series: z.array(z.object({
    label: z.string().max(24),
    values: z.array(z.number().nullable()).min(1).max(10),
  })).min(1).max(5),
  domain: z.tuple([z.number(), z.number()]).optional(),
});
export type ReviewChart = z.infer<typeof chart>;

const section = z.object({
  id: sectionId,
  stars: z.number().int().min(1).max(5).nullable(),
  evaluation: z.string().trim().min(1).max(240),
  advice: z.string().trim().min(1).max(160),
  chartIds: z.array(chartId).max(5),
}).strict();
export type ReviewSection = z.infer<typeof section>;

export const chartCatalog = z.object({
  charts: z.array(chart).max(24),
  catalog: z.array(z.object({ id: sectionId, chartIds: z.array(chartId), canRate: z.boolean() })),
  basisId: z.string().regex(/^[a-f0-9]{64}$/),
});

export const structuredReview = z.object({
  version: z.literal(1),
  sections: z.array(section).length(sectionId.options.length),
  charts: chartCatalog.shape.charts,
});
export type StructuredReview = z.infer<typeof structuredReview>;
export const structuredWrite = z.object({
  basisId: chartCatalog.shape.basisId,
  sections: structuredReview.shape.sections,
}).strict();

export function buildStructuredReview(
  request: z.infer<typeof structuredWrite>,
  data: z.infer<typeof chartCatalog>,
): StructuredReview {
  if (request.basisId !== data.basisId) {
    throw new Error("週間総評の集計が変わりました。最新の集計から作り直してください。");
  }
  const sectionsById = new Map(request.sections.map((entry) => [entry.id, entry]));
  const referenced = new Set<string>();
  const sections = data.catalog.map(({ id, chartIds, canRate }) => {
    const entry = sectionsById.get(id);
    if (!entry) throw new Error("週間総評のカテゴリーを一つずつ指定してください。");
    if ((!canRate && entry.stars != null) || (entry.stars != null && entry.chartIds.length === 0)) {
      throw new Error(`${id} の星は、選んだ指標に根拠がある場合だけ付けてください。`);
    }
    const uniqueIds = new Set(entry.chartIds);
    if (uniqueIds.size !== entry.chartIds.length || entry.chartIds.some((chart) => !chartIds.includes(chart))) {
      throw new Error(`${id} のグラフは、このカテゴリーの集計にあるものを指定してください。`);
    }
    for (const chart of uniqueIds) referenced.add(chart);
    return entry;
  });
  return { version: 1, sections, charts: data.charts.filter(({ id }) => referenced.has(id)) };
}
