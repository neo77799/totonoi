import { z } from "@hatch/space-sdk";
import { adviceIntent, evidenceFact, evidenceId, qualityVersion, ratingReason, reuseReason, sectionId } from "./quality-contract";
export { sectionId, type SectionId } from "./quality-contract";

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
  evidenceIds: z.array(evidenceId).max(3).optional(),
  ratingReason: ratingReason.optional(),
  adviceIntent: adviceIntent.optional(),
  reuseReason: reuseReason.optional(),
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
  qualityVersion: qualityVersion.optional(),
  evidence: z.array(evidenceFact).max(45).optional(),
});
export type StructuredReview = z.infer<typeof structuredReview>;
export const structuredWrite = z.object({
  qualityVersion,
  basisId: chartCatalog.shape.basisId,
  sections: z.array(section.extend({ evidenceIds: z.array(evidenceId).max(3), adviceIntent }))
    .length(sectionId.options.length),
}).strict();
