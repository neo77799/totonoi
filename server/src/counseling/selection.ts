import catalog from "./catalog.json";

export const counselingTopics = ["BODY", "MIND", "URGE", "HOLD", "TODAY"] as const;
export type CounselingTopic = (typeof counselingTopics)[number];
export const counselingMemoLimit = 200;

const ratingFields = ["mood", "sleep", "fatigue", "condition", "urge"];

// Ratings have their own columns and navigation controls are not answers.
export function isCounselingSelectionField(field: string) {
  return !ratingFields.includes(field) && !["hold_state", "after_rest_urge", "after_rest_intent"].includes(field);
}

const questions: Readonly<Record<string, {
  topic: string;
  field: string;
  choices: ReadonlyArray<{ id: string }>;
}>> = catalog.questions;

export function validCounselingSelections(topic: CounselingTopic | null, selections: Record<string, string>) {
  return Object.entries(selections).every(([questionId, choice]) => {
    if (!Object.hasOwn(questions, questionId) || topic === null || choice === "skip") return false;
    const question = questions[questionId];
    return question?.topic === topic && isCounselingSelectionField(question.field)
      && question.choices.some(({ id }) => id === choice);
  });
}

export function hasCounselingContent(answers: Record<string, number | null>, selections: Record<string, string>, memo: string | null) {
  return Object.values(answers).some((answer) => answer != null)
    || Object.keys(selections).some((id) => questions[id]?.field !== "detail_topic")
    || Boolean(memo?.trim());
}
