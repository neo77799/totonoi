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

export function counselingAnswerLabel(question: Question, value: number | null) {
  return value == null ? "未回答" : question.labels[value - 1] ?? "未回答";
}

export function counselingReply(answers: CounselingAnswers) {
  if ((answers.fatigue ?? 0) >= 4 || (answers.sleep ?? 5) <= 2 || (answers.condition ?? 5) <= 2) {
    return "今日はからだを休める時間があってもよさそう。ひと息ついてから決めてもいいよ。";
  }
  if ((answers.urge ?? 0) >= 4) return "ほてほてが強いんだね。まず少し待ってみてもいいし、このあとどうしたいか一緒に考えようか。";
  if ((answers.mood ?? 5) <= 2) return "気分が沈んでるって教えてくれたね。このあとは、楽にできそうなことをひとつ選んでみる？";
  return "ここまで教えてくれてありがとう。今日はこのまま閉じても、もう少し一緒に考えてもいいよ。";
}
