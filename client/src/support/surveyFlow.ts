import { allowsOtomo, emptyOtomo } from "../../../server/src/record-companion";
import type { Mood } from "../mascot/types";
import type { Profile } from "../profile/model";
import { currentOtomo, otomoLabel, type OtomoItem } from "../otomo/model";
import { COMPANION_KINDS, COMPANION_LABELS } from "../records/companion/model";
import { METHODS_PARTNER, METHODS_SELF, URGE_LABELS } from "../records/labels";
import type { Setup } from "./model";
import { timingLabels, type Timing } from "./drafts";
import type { ShopDetails } from "../records/companion/model";

export type Step = "mood" | "time" | "unsure" | "partner" | "companion" | "shop" | "timing" | "method" | "inspiration" | "energy" | "urge";
export type Preferences = { pace: "slow" | "short" | "unsure" | "any" | null; minutes: number | null };
export type Turn = { step: Step; text: string; mood: Mood };
export type SurveyOrigin = "new" | "single";
export type PausedSurvey = {
  id: string;
  setup: Setup;
  preferences: Preferences;
  planId?: string;
  view: "survey" | "review";
  turn: Turn;
  trail: Turn[];
  origin: SurveyOrigin;
  timing: Timing | null;
  paused: boolean;
};
export const emptyPreferences: Preferences = { pace: null, minutes: null };

export const paceLabels = { slow: "のんびり", short: "短めに", unsure: "まだ迷ってる", any: "おまかせ" } as const;
const energyLabels = ["", "まだ", "ほんのり", "ほどほど", "しっかり", "カチカチ"];
const levels = [1, 2, 3, 4, 5];

export type Choice = {
  id?: string;
  label: string;
  setup?: Partial<Setup>;
  timing?: Timing;
  shopDetails?: ShopDetails | null;
  skip?: boolean;
  preferences?: Partial<Preferences>;
  selected?: boolean;
  suggestion?: string;
  next?: Step | "review" | "pause" | "home";
  reply?: string;
  mood?: Mood;
};

const skip = (setup: Partial<Setup>, label = "決めずに進む"): Choice => ({ label, setup, skip: true });

export function methodsFor(partner: Setup["partner"]) {
  return partner === "self" ? METHODS_SELF.filter((method) => method !== "ゆめの中で") : partner === "partner" ? METHODS_PARTNER : [];
}

export function questionFor(step: Step, setup: Setup, preferences: Preferences, items: readonly OtomoItem[],
  usualPace?: Profile["pace"], timing?: Timing | null): { prompt: string; choices: Choice[] } {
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
      const preferred = usualPace === "short" ? (short ? 10 : 15) : usualPace === "slow" ? (short ? 15 : 30) : null;
      if (preferred != null) options.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
      return { prompt: short ? "終わりの目安を決めておく？" : "時間はどれくらいありそう？", choices: [
        ...options.map((minutes): Choice => ({ label: `${minutes}分くらい`, preferences: { minutes }, selected: preferences.minutes === minutes, reply: `${minutes}分くらいを目安にしようね。` })),
        { label: "目安は決めない", preferences: { minutes: null }, reply: "うん、時間は決めずにいこう。" },
      ] };
    }
    case "unsure":
      return { prompt: "何から考えようか？", choices: [
        ...(allowsOtomo(setup.partner) ? [{ label: "おともだけ決める", next: "inspiration", reply: "うん、ひとつだけ決めよ。" } as const] : []),
        { label: "少し様子を見る", next: "pause", reply: "そうしよう。準備はここから再開できるよ。" },
        { label: "今日はやめとく", next: "home", reply: "うん、今日はここまで。来てくれてありがとう。", mood: "happy" },
      ] };
    case "partner":
      return { prompt: "今日はひとり？ 相手と？", choices: [
        ...(["self", "partner"] as const).map((partner): Choice => ({
          label: partner === "self" ? "ひとり" : "相手と",
          setup: {
            partner,
            companionKind: partner === "partner" ? setup.companionKind : null,
            method: methodsFor(partner).includes(setup.method ?? "") ? setup.method : null,
          },
          selected: setup.partner === partner,
          next: partner === "partner" ? "companion" : "method",
          reply: partner === "self" ? "ひとりの時間にするんだね。" : "ふたりで過ごす予定なんだね。",
        })),
        { ...skip({ partner: null, companionKind: null, method: null }), next: "inspiration" },
      ] };
    case "companion":
      return { prompt: "お相手はどんな人？", choices: [
        ...COMPANION_KINDS.map((companionKind) => ({
          label: COMPANION_LABELS[companionKind],
          setup: { companionKind },
          selected: setup.companionKind === companionKind,
        })),
        skip({ companionKind: null }),
      ] };
    case "shop":
      return { prompt: "おみせは決まってるかな？", choices: [] };
    case "timing":
      return { prompt: "今回は、時間も残しておく？", choices: (Object.keys(timingLabels) as Timing[]).map((value) => ({
        label: timingLabels[value], timing: value, selected: timing === value,
      })) };
    case "method":
      return { prompt: "どうやってととのう予定？", choices: [
        ...methodsFor(setup.partner).map((method) => ({ label: method, setup: { method }, selected: setup.method === method, reply: "うん、その予定で覚えておくね。" })),
        skip({ method: null }),
      ] };
    case "inspiration": {
      const current = currentOtomo(setup, items);
      const savedName = current?.name ?? otomoLabel(setup);
      const keep: Choice[] = savedName && (!current || current.hidden) ? [{ label: `${savedName}を引き継ぐ`, selected: true }] : [];
      const visible = items.filter((item) => !item.hidden);
      const shortVisit = preferences.pace === "short" || (preferences.minutes != null && preferences.minutes <= 10);
      const candidate = shortVisit && !current ? visible.find((item) => item.reaction === "imagination") : undefined;
      const ordered = candidate ? [candidate, ...visible.filter((item) => item.id !== candidate.id)] : visible;
      return { prompt: "今日はどれをおともにする？", choices: [
        ...keep,
        ...ordered.map((item): Choice => ({
          id: item.id, label: item.name, setup: { inspiration: null, otomoId: item.id, otomoLabel: item.name }, selected: setup.otomoId === item.id,
          suggestion: item.id === candidate?.id ? "準備なしで選べる候補" : undefined,
          reply: `今日は「${item.name}」がおともね。`,
          mood: item.reaction === "audio" || item.reaction === "manga" ? "shy" : "happy",
        })),
        skip(emptyOtomo),
      ] };
    }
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

const nextStep: Partial<Record<Step, Step>> = {
  time: "partner", inspiration: "energy", energy: "urge",
};

export function followingStep(step: Step, setup: Setup) {
  if (step === "companion") return setup.companionKind === "shop" ? "shop" : "timing";
  if (step === "shop") return "timing";
  if (step === "timing") return "method";
  if (step === "method") return allowsOtomo(setup.partner) ? "inspiration" : "energy";
  return nextStep[step] ?? "review";
}
