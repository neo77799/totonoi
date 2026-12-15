import type { Mood } from "../mascot/types";
import { INSPIRATIONS, INSPIRATION_LABELS, METHODS_PARTNER, METHODS_SELF, URGE_LABELS } from "../records/labels";
import type { Setup } from "./model";

export type Step = "mood" | "time" | "unsure" | "partner" | "method" | "inspiration" | "energy" | "urge";
export type Preferences = { pace: "slow" | "short" | "unsure" | "any" | null; minutes: number | null };
export type PausedSurvey = { setup: Setup; preferences: Preferences; planId?: string };
export const emptyPreferences: Preferences = { pace: null, minutes: null };

export const paceLabels = { slow: "のんびり", short: "短めに", unsure: "まだ迷ってる", any: "おまかせ" } as const;
const energyLabels = ["", "まだ", "ほんのり", "ほどほど", "しっかり", "カチカチ"];
const levels = [1, 2, 3, 4, 5];

export type Choice = {
  label: string;
  setup?: Partial<Setup>;
  preferences?: Partial<Preferences>;
  selected?: boolean;
  next?: Step | "review" | "pause" | "home";
  reply?: string;
  mood?: Mood;
};

const skip = (setup: Partial<Setup>, label = "決めずに進む"): Choice => ({ label, setup });

export function methodsFor(partner: Setup["partner"]) {
  return partner === "self" ? METHODS_SELF.filter((method) => method !== "ゆめの中で") : partner === "partner" ? METHODS_PARTNER : [];
}

export function questionFor(step: Step, setup: Setup, preferences: Preferences): { prompt: string; choices: Choice[] } {
  switch (step) {
    case "mood": {
      const choices: Choice[] = [
        { label: paceLabels.slow, preferences: { pace: "slow", minutes: preferences.minutes === 5 || preferences.minutes === 10 ? null : preferences.minutes }, next: "time", reply: "のんびりできるといいね。", mood: "happy" },
        { label: paceLabels.short, preferences: { pace: "short", minutes: preferences.minutes === 30 || preferences.minutes === 60 ? null : preferences.minutes }, next: "time", reply: "今日は短めね。", mood: "happy" },
        { label: paceLabels.unsure, preferences: { pace: "unsure", minutes: null }, next: "unsure", reply: "そっか。今すぐ決めなくていいよ。" },
        { label: paceLabels.any, preferences: { pace: "any", minutes: null }, next: "partner", reply: "うん、わかるところから聞くね。" },
      ];
      return { prompt: "今日はどんなふうに過ごしたい？", choices: choices.map((choice) => ({
        ...choice, selected: choice.preferences?.pace === preferences.pace,
      })) };
    }
    case "time": {
      const short = preferences.pace === "short";
      const options = short ? [5, 10, 15] : [15, 30, 60];
      return { prompt: short ? "終わりの目安を決めておく？" : "時間はどれくらいありそう？", choices: [
        ...options.map((minutes): Choice => ({ label: `${minutes}分くらい`, preferences: { minutes }, selected: preferences.minutes === minutes, reply: `${minutes}分くらいを目安にしようね。` })),
        { label: "目安は決めない", preferences: { minutes: null }, reply: "うん、時間は決めずにいこう。" },
      ] };
    }
    case "unsure":
      return { prompt: "何から考えようか？", choices: [
        { label: "おともだけ決める", next: "inspiration", reply: "うん、ひとつだけ決めよ。" },
        { label: "少し様子を見る", next: "pause", reply: "そうしよう。準備はここから再開できるよ。" },
        { label: "今日はやめとく", next: "home", reply: "うん、今日はここまで。来てくれてありがとう。", mood: "happy" },
      ] };
    case "partner":
      return { prompt: "今日はひとり？ 相手と？", choices: [
        ...(["self", "partner"] as const).map((partner): Choice => ({
          label: partner === "self" ? "ひとり" : "相手と",
          setup: { partner, method: methodsFor(partner).includes(setup.method ?? "") ? setup.method : null },
          selected: setup.partner === partner,
          reply: partner === "self" ? "ひとりの時間にするんだね。" : "ふたりで過ごす予定なんだね。",
        })),
        { ...skip({ partner: null, method: null }), next: "inspiration" },
      ] };
    case "method":
      return { prompt: "どうやってととのう予定？", choices: [
        ...methodsFor(setup.partner).map((method) => ({ label: method, setup: { method }, selected: setup.method === method, reply: "うん、その予定で覚えておくね。" })),
        skip({ method: null }),
      ] };
    case "inspiration":
      return { prompt: "今日はどれをおともにする？", choices: [
        ...INSPIRATIONS.map((inspiration): Choice => ({
          label: INSPIRATION_LABELS[inspiration], setup: { inspiration }, selected: setup.inspiration === inspiration,
          reply: `今日は「${INSPIRATION_LABELS[inspiration]}」がおともね。`,
          mood: inspiration === "audio" || inspiration === "comic" ? "shy" : "happy",
        })),
        skip({ inspiration: null }),
      ] };
    case "energy":
    case "urge": {
      const labels = step === "energy" ? energyLabels : URGE_LABELS;
      return { prompt: step === "energy" ? "いま、どのくらいカチカチ？" : "いまのほてほて度はどのくらい？", choices: [
        ...levels.map((level): Choice => ({
          label: `${level}　${labels[level]}`, setup: { [step]: level }, selected: setup[step] === level,
          reply: "今のようす、教えてくれてありがとう。", mood: "happy",
        })),
        skip({ [step]: null }, "答えずに進む"),
      ] };
    }
  }
}

export const followingStep: Partial<Record<Step, Step>> = {
  time: "partner", partner: "method", method: "inspiration", inspiration: "energy", energy: "urge",
};
