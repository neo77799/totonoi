import { z } from "@hatch/space-sdk";
export const sectionId = z.enum([
  "overall", "pace", "hot", "ratings", "methods", "duration", "holds",
  "mood", "rest", "weight", "intention", "counseling", "comparison", "highlight", "reflection",
]);
export type SectionId = z.infer<typeof sectionId>;

export const qualityVersion = z.literal(1);
export const editorialVersion = z.literal(1);
export const evidenceId = z.string().min(1).max(64);
export const ratingReason = z.string().trim().min(1).max(180);
export const reuseReason = z.string().trim().min(10).max(180);
export const adviceIntent = z.enum([
  "observe-pattern", "compare-days", "keep-current-pace", "try-small-adjustment", "check-plan",
  "leave-option-open", "make-time-for-rest", "record-an-example", "record-rating", "measure-if-useful",
  "reflect-on-trigger", "revisit-summary", "no-suggestion",
]);
export const evidenceFact = z.object({
  id: evidenceId, label: z.string(), values: z.array(z.number()).min(1).max(6),
  valueLabels: z.array(z.string()).min(1).max(6), unit: z.string(), chartId: z.string().optional(),
  summary: z.string().max(240).optional(),
});
export const rubricEntry = z.object({
  id: sectionId, evidenceIds: z.array(evidenceId),
  ratings: z.array(z.object({ evidenceId, stars: z.array(z.number().int().min(1).max(5)) })),
});
export const qualityCatalog = z.object({
  qualityVersion,
  facts: z.array(evidenceFact),
  rubric: z.array(rubricEntry),
});
export const editorialCatalog = z.object({
  editorialVersion,
  editorialBasisId: z.string().regex(/^[a-f0-9]{64}$/),
  editorialFacts: z.array(evidenceFact),
  editorialRubric: z.array(rubricEntry),
});
export const draftIssue = z.object({
  code: z.enum([
    "stale_basis", "stale_generation", "invalid_category", "invalid_chart", "missing_evidence",
    "invalid_evidence", "unsupported_stars", "missing_rating_reason", "invalid_advice_intent", "repeated_advice",
  ]),
  sectionId: sectionId.nullable(),
  priorWeek: z.iso.date().optional(),
  message: z.string(),
});
export type EvidenceFact = z.infer<typeof evidenceFact>;
export type DraftIssue = z.infer<typeof draftIssue>;
