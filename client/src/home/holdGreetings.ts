import type { Mood } from "../mascot/types";
import catalog from "../support/dialogue/catalog.json";
import { holdPhase } from "../support/model";

const homeLines = {
  holdActive: {
    mood: "normal",
    lines: [
      "おあずけ中だね。今日も、自分のペースでいこっか。",
      "うん、休む時間もちゃんと進んでるよ。",
      "気がそわっとしたら、ひと息ついてもいいよ。",
      "今日のところは、のんびり過ごそっか。",
      "ここに来たついでに、肩の力を抜いとこ。",
      "おあずけの途中だね。わたしはここで見守ってるよ。",
      "気分が落ち着かない日もあるよね。まずはお茶でもどうぞ。",
      "今は休む時間。次のことは、気が向いたときに考えよ。",
      "今日はゆっくりでいいよ。ひと息つきたくなったら呼んでね。",
      "待つ時間に、何かしなくちゃって思わなくていいよ。",
      "そろそろ画面を閉じて、好きなことに戻るのもありだね。",
      "ん、今日も来たね。おあずけのこと、ひとりで気にしすぎなくていいよ。",
    ],
  },
  holdLong: {
    mood: "sleepy",
    lines: [
      "長めのおあずけだね。今日は今日の分だけ、ゆっくりいこ。",
      "先のことはあとでいいよ。今は、ひと息つこっか。",
      "長いと、気分が変わる日もあるよね。そのときはまた話そ。",
      "ふぁ……。わたしも、のんびり一緒に待ってるよ。",
      "毎日きっちり意識しなくても大丈夫。ふだんどおりでいいよ。",
      "今日は何して過ごす？ おあずけのことは、いったん置いとこっか。",
      "画面を閉じても予定は進むよ。気になったときにまたおいで。",
      "長い日は、一日ずつでいいんだよ。今日はここまで来たね。",
      "何度も時間を見たくなる日もあるよね。ちょっと休んでこ。",
      "のんびりできること、ひとつ見つかったらいいね。",
      "まだ途中だね。急いで気分を整えようとしなくていいよ。",
      "ん、おかえり。長いおあずけの途中でも、ここでは気楽にね。",
    ],
  },
  holdSoon: {
    mood: "happy",
    lines: [
      "そろそろ、おあずけの時間が終わるね。あと少しだよ。",
      "ここまで来たね。残りはのんびり過ごそっか。",
      "終わりが近いよ。次に何をするかは、そのとき決めよ。",
      "もうひと息だね。ゆっくり待ってて大丈夫だよ。",
      "おあずけも最後のひと区切り。お茶でも飲んで待とっか。",
      "予定の時刻が近いね。終わったら、ひとこと伝えるよ。",
      "あと少し。ふぅって息を吐いて、力を抜いとこ。",
      "終わってからも、自分のペースでね。今はゆっくり待と。",
      "もうすぐだね。次の予定、気が向いたら考えてみよっか。",
      "ここまでの時間、ちゃんと進んだよ。あとちょっとだね。",
      "終わりの時刻が見えてきたね。のんびり迎えよっか。",
      "そろそろおしまいだね。ここまで、おつかれさま。",
    ],
  },
} satisfies Record<string, { mood: Mood; lines: string[] }>;

type HoldScene = keyof typeof homeLines;

function greetingPool(scene: HoldScene) {
  const { mood, lines } = homeLines[scene];
  const existing = catalog.scenes[scene].flatMap(([mood, text]) => {
    // The Home greeting has no context about previously chosen plans or companions.
    if (!text || /おとも|作ったプラン|準備したプラン|用意したプラン|さっき|待つページ/.test(text)) return [];
    return [{ mood: mood as Mood, text }];
  });
  return [...new Map([...lines.map((text) => ({ mood, text })), ...existing].map((line) => [line.text, line])).values()];
}

export const holdGreetings = {
  holdActive: greetingPool("holdActive"),
  holdLong: greetingPool("holdLong"),
  holdSoon: greetingPool("holdSoon"),
};

export function holdGreetingFor(hold: { startedAt: number; deadline: number } | undefined, now: number) {
  if (!hold || hold.deadline <= now) return;
  return holdGreetings[holdPhase(hold, now)];
}
