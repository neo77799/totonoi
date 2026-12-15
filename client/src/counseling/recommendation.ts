import type { Preferences } from "../support/surveyFlow";
import { counselingAnswerLabel, counselingQuestions } from "./questions";
import type { CounselingAnswers } from "./useCounseling";

export type CounselingIntent = "warm" | "plan" | "rest" | "close";
export type CounselingRecommendation = {
  label: string;
  reason: string;
  action: "rest" | "warm" | "plan" | "close" | null;
  preferences: Preferences;
};

export type CounselingHandoff = {
  recommendation: CounselingRecommendation;
  urge: number | null;
  rechecked: boolean;
  otomoId?: string | null;
};

export const counselingIntents: { value: CounselingIntent; label: string }[] = [
  { value: "warm", label: "気分をつくりたい" },
  { value: "plan", label: "プランを見たい" },
  { value: "rest", label: "ひと息つきたい" },
  { value: "close", label: "今日はここまで" },
];

function quotedAnswer(answers: CounselingAnswers, key: keyof CounselingAnswers) {
  const question = counselingQuestions.find((entry) => entry.key === key)!;
  return `「${counselingAnswerLabel(question, answers[key])}」なんだね。`;
}

export function recommendCounseling(answers: CounselingAnswers, intent: CounselingIntent | null): CounselingRecommendation {
  const { fatigue, condition, sleep, mood } = answers;
  const noTiming: Preferences = { pace: null, minutes: null };
  if (intent === "close") {
    return { label: "今日はここまで", reason: "教えてくれてありがとう。今日はここでひと区切りにしよっか。", action: "close", preferences: noTiming };
  }

  const restReason = fatigue != null && fatigue >= 4 ? quotedAnswer(answers, "fatigue")
    : condition != null && condition <= 2 ? quotedAnswer(answers, "condition") : "";
  if (restReason || intent === "rest") {
    return { label: "ひと息", reason: restReason + "まず1分だけ休んでみる？", action: "rest", preferences: { pace: "short", minutes: 5 } };
  }

  const slowReason = sleep != null && sleep <= 2 ? quotedAnswer(answers, "sleep")
    : fatigue === 2 || fatigue === 3 ? quotedAnswer(answers, "fatigue")
      : condition === 3 ? quotedAnswer(answers, "condition")
        : mood != null && mood <= 2 ? quotedAnswer(answers, "mood") : "";
  if (slowReason) {
    return { label: "ゆっくり", reason: slowReason + "今日は短めを目安に、様子を見ながらいこっか。",
      action: intent === "warm" ? "warm" : "plan", preferences: { pace: "short", minutes: 10 } };
  }

  const enoughAnswers = [sleep, fatigue, condition].filter((value) => value != null).length >= 2;
  if (enoughAnswers && (intent === "warm" || intent === "plan")) {
    return { label: "いつものペース", reason: "今日のようす、教えてくれてありがとう。いつものペースから考えてみよっか。",
      action: intent, preferences: { pace: "any", minutes: null } };
  }

  return { label: "気分で選ぶ", reason: intent === "warm" ? "今の気分に合うおともから選ぼっか。" : "今日は何から始めたいか、今の気分で選んでね。",
    action: intent, preferences: noTiming };
}
