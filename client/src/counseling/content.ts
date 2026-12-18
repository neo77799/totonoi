import catalog from "../../../server/src/counseling/catalog.json";
import type { CounselingTopic } from "../../../server/src/counseling/selection";
import type { Mood } from "../mascot/types";

export type VoiceLine = { text: string; mood: Mood };
export type CounselingChoice = {
  id: string;
  label: string;
  next: string;
  reply: string;
  mood: Mood | null;
  intent?: string;
};
export type CounselingQuestion = {
  topic: CounselingTopic | "COMMON";
  field: string;
  prompts: string[];
  mood: Mood;
  choices: CounselingChoice[];
};
type CounselingResult = {
  label: string;
  button: string;
  next: string;
  lines: VoiceLine[];
};
type Topic = { label: string; start: string; description: string };

export const counselingContent = catalog as {
  topics: Record<CounselingTopic | "CHAT", Topic>;
  questions: Record<string, CounselingQuestion | undefined>;
  results: Record<string, CounselingResult | undefined>;
  lines: Record<string, VoiceLine[] | undefined>;
};

export function varied<T>(variants: readonly T[], visit: number): T | undefined {
  return variants[visit % variants.length];
}

export function commonLine(id: string, visit: number) {
  return varied(counselingContent.lines[id] ?? [], visit);
}

export function selectionDetails(selections: Record<string, string>) {
  return Object.entries(selections).flatMap(([id, choiceId]) => {
    const question = counselingContent.questions[id];
    const choice = question?.choices.find(({ id }) => id === choiceId);
    return question && choice ? [{ id, question, choice }] : [];
  });
}
