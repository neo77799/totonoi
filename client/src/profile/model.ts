import { z } from "zod";

export const profileOptions = {
  shortcut: { record: "記録", weight: "体重", hold: "おあずけ", support: "ととのいサポート" },
  tone: { usual: "いつもどおり", gentle: "やさしめ", playful: "少しおちゃめ" },
  checkIn: { auto: "最初にホームを開いたとき", manual: "自分で開いたときだけ" },
  rest: { together: "一緒に待ってて", quiet: "そっとしておいて" },
  pace: { short: "さくっと派", slow: "のんびり派", varies: "日によって違う" },
  otomo: { familiar: "いつもの候補", different: "たまには違う候補" },
} as const;

export const profileQuestions = {
  shortcut: "まず、どこから使ってみたい？",
  tone: "どんなふうに声をかけてほしい？",
  checkIn: "毎日の相談は、いつ聞こうか？",
  rest: "ひと息つくとき、一緒に待っててほしい？ そっとしておいてほしい？",
  pace: "普段は、さくっと派？ のんびり派？ 日によって違う？",
  otomo: "おともに迷ったら、いつもの候補と、たまには違う候補、どっちから見たい？",
} as const;

const graphemes = new Intl.Segmenter("ja", { granularity: "grapheme" });
export const nicknameLength = (value: string) => Array.from(graphemes.segment(value.trim())).length;
export const nicknameLimit = 16;
const profileSchema = z.object({
  nickname: z.string().trim().refine((name) => nicknameLength(name) <= nicknameLimit),
  introduced: z.boolean(),
  shortcut: z.enum(["record", "weight", "hold", "support"]),
  tone: z.enum(["usual", "gentle", "playful"]),
  checkIn: z.enum(["auto", "manual"]),
  rest: z.enum(["together", "quiet"]),
  pace: z.enum(["short", "slow", "varies"]),
  otomo: z.enum(["familiar", "different"]),
  lastRestQuestion: z.object({ field: z.enum(["rest", "pace", "otomo"]), day: z.string() }),
}).partial();

export type Profile = z.infer<typeof profileSchema>;
export type ChoiceField = keyof typeof profileOptions;
export const restQuestions = ["rest", "pace", "otomo"] as const;
export type RestField = (typeof restQuestions)[number];

export function readProfile(value: string | null): Profile {
  try {
    const result = profileSchema.safeParse(JSON.parse(value ?? "{}"));
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

export function nextRestQuestion(profile: Profile, day: string) {
  const last = profile.lastRestQuestion;
  if (last?.day === day) return undefined;
  const start = last ? restQuestions.indexOf(last.field) + 1 : 0;
  const ordered = [...restQuestions.slice(start), ...restQuestions.slice(0, start)];
  return ordered.find((field) => !profile[field]);
}

export function address(profile: Profile, line: string) {
  return profile.nickname ? `${profile.nickname}、${line}` : line;
}
