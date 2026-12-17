import { useRef, useState } from "react";
import { address, type Profile } from "../profile/model";
import { tokyoParts } from "../records/dates";
import type { RecordItem, UrgeItem, WeightItem } from "../records/types";
import { TOTOMARU_GREETINGS, TOTOMARU_MESSAGES, type GreetingBand } from "./messages";
import type { Mood, Reaction, ReactionDetail } from "./types";

/* seed が1増えるごとに添字が5進み（12と互いに素）、12回ごとに全体が1ずれる。
   全パターンを巡りつつ同じものは連続せず、挨拶との組み合わせも含め長く繰り返さない */
const pickTotomaru = (pool: string[], seed: number, salt = 0): string => {
  const len = pool.length;
  const pos = ((seed % len) + len) % len;
  const block = Math.floor(seed / len);
  const index = (((pos * 5 + block + salt) % len) + len) % len;
  return pool[index] ?? "";
};
const fillTotomaru = (text: string, vars: Record<string, string | number>): string =>
  Object.entries(vars).reduce((s, [key, value]) => s.split(`{${key}}`).join(String(value)), text);
/* 日本時間の時間帯：朝5〜10時／昼11〜16時／夜17〜23時／深夜0〜4時 */
const greetingBand = (): GreetingBand => {
  const hour = Number(tokyoParts(new Date()).time.slice(0, 2));
  if (hour >= 5 && hour <= 10) return "morning";
  if (hour >= 11 && hour <= 16) return "day";
  if (hour >= 17) return "night";
  return "late";
};

export function useTotomaru(
  stats: { todayCount: number; sinceLast: number | null },
  records: RecordItem[],
  urges: UrgeItem[],
  weights: WeightItem[],
  profile: Profile = {},
) {
  const [messageSeed, setMessageSeed] = useState(() => Math.floor(Math.random() * 1000));
  /* 挨拶は開いたときと4タップごとに付ける（毎回だと挨拶ばかりになるため） */
  const [messageTapCount, setMessageTapCount] = useState(0);
  /* 打刻・ほてほて・体重記録の直後だけ、ととまるの表情とひとことが反応する */
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [reactionDetail, setReactionDetail] = useState<ReactionDetail>({});
  const reactionTimer = useRef<number | undefined>(undefined);
  const showReaction = (kind: Reaction, detail: ReactionDetail = {}) => {
    window.clearTimeout(reactionTimer.current);
    /* seed を進めておくと、反応のひとことも、反応が終わった後のひとことも直前と変わる */
    setMessageSeed((s) => s + 1);
    setReactionDetail(detail);
    setReaction(kind);
    reactionTimer.current = window.setTimeout(() => setReaction(null), 12000);
  };
  const clearReaction = () => {
    window.clearTimeout(reactionTimer.current);
    setReaction(null);
    setReactionDetail({});
  };

  /* 表情：打刻・体重記録の直後はうれしい／ほてほて記録直後は照れ、今日ととのったらうれしい、ブランク7日〜は眠そう、それ以外は通常 */
  const mood: Mood = (reaction && reactionDetail.dialogue?.mood) ??
    (reaction === "weight"
      ? "happy"
      : (reaction ??
        (stats.todayCount > 0
          ? "happy"
          : stats.sinceLast != null && stats.sinceLast >= 7
            ? "sleepy"
            : "normal")));
  /* ととまるのひとこと。表情と連動し、ブランクの長さで段階的に変わる。
     開くたびに変わり、吹き出しタップでも必ず次のひとことになる（同じものは連続しない）。
     通常時は時間帯の挨拶が、開いたときと4タップごとに前に付く。 */
  const message = (() => {
    const say = (pool: string[], vars: Record<string, string | number> = {}) =>
      fillTotomaru(pickTotomaru(pool, messageSeed), vars);
    const sayWithGreeting = (pool: string[], vars: Record<string, string | number> = {}) => {
      const body = say(pool, vars);
      if (messageTapCount % 4 !== 0) return body;
      const greeting = profile.tone === "gentle" ? "来てくれてありがとう。今日も自分のペースでね。"
        : profile.tone === "playful" ? "おっ、来たね。ととまるはここだよ。"
        : pickTotomaru(TOTOMARU_GREETINGS[greetingBand()], messageSeed, 3);
      return address(profile, greeting + body);
    };
    const days = stats.sinceLast ?? 0;
    if (reaction && reactionDetail.dialogue) return reactionDetail.dialogue.text;
    if (reaction === "happy") return say(TOTOMARU_MESSAGES.reactionHappy);
    if (reaction === "shy")
      return say(TOTOMARU_MESSAGES.reactionShy, { level: reactionDetail.level ?? "" });
    if (reaction === "weight")
      return say(TOTOMARU_MESSAGES.reactionWeight, { kg: reactionDetail.kg ?? "" });
    if (records.length === 0 && urges.length === 0 && weights.length === 0)
      return sayWithGreeting(TOTOMARU_MESSAGES.empty);
    if (records.length === 0 && urges.length === 0) return sayWithGreeting(TOTOMARU_MESSAGES.weightOnly);
    if (records.length === 0) return sayWithGreeting(TOTOMARU_MESSAGES.urgeOnly);
    if (stats.todayCount >= 2)
      return sayWithGreeting(TOTOMARU_MESSAGES.todayMultiple, { count: stats.todayCount });
    if (stats.todayCount === 1) return sayWithGreeting(TOTOMARU_MESSAGES.todayOnce);
    if (days < 0) return sayWithGreeting(TOTOMARU_MESSAGES.future);
    if (days <= 1) return sayWithGreeting(TOTOMARU_MESSAGES.yesterday);
    if (days <= 3) return sayWithGreeting(TOTOMARU_MESSAGES.blank2to3, { days });
    if (days <= 6) return sayWithGreeting(TOTOMARU_MESSAGES.blank4to6, { days });
    if (days <= 13) return sayWithGreeting(TOTOMARU_MESSAGES.blank7to13, { days });
    return sayWithGreeting(TOTOMARU_MESSAGES.blank14plus, { days });
  })();

  const nextMessage = () => {
    setMessageSeed((s) => s + 1);
    setMessageTapCount((c) => c + 1);
  };

  return { mood, message, nextMessage, showReaction, clearReaction };
}
