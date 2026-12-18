import { URGE_LABELS } from "../records/labels";
import type { CounselingAnswers } from "../../../server/src/counseling/actions";

type Question = {
  key: keyof CounselingAnswers;
  label: string;
  prompt: string;
  labels: readonly string[];
};

export const counselingQuestions: readonly Question[] = [
  { key: "mood", label: "気分", prompt: "今はどんな気分？",
    labels: ["かなり沈んでる", "少し沈んでる", "ふつう", "いい気分", "とてもいい気分"] },
  { key: "sleep", label: "睡眠", prompt: "昨夜は眠れた？",
    labels: ["ほとんど眠れなかった", "あまり眠れなかった", "まあまあ", "よく眠れた", "ぐっすり眠れた"] },
  { key: "fatigue", label: "疲れ", prompt: "今日はどのくらい疲れてる？",
    labels: ["疲れはない", "少し疲れてる", "ほどほど", "けっこう疲れてる", "かなり疲れてる"] },
  { key: "condition", label: "からだの調子", prompt: "からだの調子はどう？",
    labels: ["かなりしんどい", "少ししんどい", "ふつう", "いい調子", "とてもいい調子"] },
  { key: "urge", label: "ほてほて度", prompt: "今のほてほて度は？", labels: URGE_LABELS.slice(1, 6) },
];

export const emptyCounselingAnswers: CounselingAnswers = {
  mood: null, sleep: null, fatigue: null, condition: null, urge: null,
};

export function entryAnswers({ mood, sleep, fatigue, condition, urge }: CounselingAnswers): CounselingAnswers {
  return { mood, sleep, fatigue, condition, urge };
}

export function counselingAnswerLabel(question: Question, value: number | null) {
  return value == null ? "未回答" : question.labels[value - 1] ?? "未回答";
}
