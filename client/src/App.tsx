import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
Bar,
BarChart,
CartesianGrid,
Cell,
LabelList,
Line,
LineChart,
ResponsiveContainer,
Tooltip,
XAxis,
YAxis,
} from "recharts";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import totomaruNormal from "./assets/totomaru-normal.webp";
import totomaruHappy from "./assets/totomaru-happy.webp";
import totomaruSleepy from "./assets/totomaru-sleepy.webp";
import totomaruShy from "./assets/totomaru-shy.webp";

const FIELDS = actionFields<typeof Actions>();

type Data = ApiResponse<typeof api, "listAll">;
type RecordItem = Data["records"][number];
type UrgeItem = Data["urges"][number];
type Partner = "self" | "partner" | null;

const URGE_LABELS = ["", "ほんのり", "ちょっと", "けっこう", "かなり", "MAX"];

/* 「どうやって」の選択肢は「だれと」で切り替わる（そのほかは自由入力） */
const METHODS_SELF = ["おてて", "おもちゃ", "ゆめの中で"];
const METHODS_PARTNER = ["なかよし", "おてて", "おくち"];
const ALL_METHODS = [...METHODS_SELF, ...METHODS_PARTNER.filter((m) => !METHODS_SELF.includes(m))];
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

const pad = (n: number) => String(n).padStart(2, "0");
/* 日付・時刻はすべて日本時間（Asia/Tokyo）基準で統一する */
const tokyoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const tokyoParts = (d: Date) => {
  const parts = Object.fromEntries(tokyoFmt.formatToParts(d).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
};
const dateKey = (d: Date) => tokyoParts(d).date;
const keyToDate = (key: string) => new Date(`${key}T00:00:00`);
const diffDays = (a: string, b: string) =>
  Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86400000);
const localInputValue = (d: Date) => {
  const t = tokyoParts(d);
  return `${t.date}T${t.time}`;
};
const fmtDate = (key: string) => {
  const d = keyToDate(key);
  return `${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()] ?? ""}）`;
};
const fmtTime = (iso: string) => tokyoParts(new Date(iso)).time;

/* ---------- マスコット「ととまる」（クレヨン手描き風の実画像） ---------- */
type Mood = "happy" | "normal" | "sleepy" | "shy";

/* クレヨンの線：少しずらした2本重ね＋かすれフィルタで手描き感を出す */
function CrayonPath({
  d,
  stroke,
  width = 4,
  opacity = 1,
}: {
  d: string;
  stroke: string;
  width?: number;
  opacity?: number;
}) {
  return (
    <g fill="none" stroke={stroke} strokeLinecap="round" strokeLinejoin="round" opacity={opacity}>
      <path d={d} strokeWidth={width} />
      <path d={d} strokeWidth={width * 0.45} opacity="0.45" transform="translate(0.9 0.7)" />
    </g>
  );
}

/* マスコット画像：状態（mood）で表情が切り替わる。白背景なので角丸カードとして見せる */
const TOTOMARU_IMAGES: Record<Mood, { src: string; alt: string }> = {
  normal: { src: totomaruNormal, alt: "ととまる（紫ロングヘアにピンク十字のナースキャップ、ジト目でこちらを見ている）" },
  happy: { src: totomaruHappy, alt: "ととまる（にっこり笑って手を振っている）" },
  sleepy: { src: totomaruSleepy, alt: "ととまる（眠そうにあくびをしている）" },
  shy: { src: totomaruShy, alt: "ととまる（照れてあたふたしている）" },
};

function Totomaru({ mood }: { mood: Mood }) {
  return (
    <div className="totomaru-bob relative h-full w-full overflow-hidden rounded-[28px] bg-[#fffafc] shadow-sm ring-1 ring-[var(--border)] dark:bg-[#f3e7ee]">
      {(Object.keys(TOTOMARU_IMAGES) as Mood[]).map((m) => (
        <img
          key={m}
          src={TOTOMARU_IMAGES[m].src}
          alt={m === mood ? TOTOMARU_IMAGES[m].alt : ""}
          aria-hidden={m !== mood}
          draggable={false}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 dark:brightness-[0.93] dark:saturate-[0.92] ${
            m === mood ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
    </div>
  );
}

/* ---------- ととまるのひとこと ----------
   ジト目の管理人さんらしく、少し素っ気ないけど優しい口調。
   状態ごとに12パターンずつ用意し、{days} {count} {level} {kg} は表示時に置き換える。
   選択は seed を5ずつ進める方式（プール長12と互いに素）なので、
   吹き出しをタップするたびに必ず違うひとことになり、同じものが連続しない。 */
type Reaction = "happy" | "shy" | "weight";
type GreetingBand = "morning" | "day" | "night" | "late";

/* 時間帯の挨拶。状態メッセージの前に、開いたときと4タップごとに付く */
const TOTOMARU_GREETINGS: Record<GreetingBand, string[]> = {
  morning: [
    "おはよう。",
    "ん、おはよう。",
    "朝だね。",
    "おはよう、起きられたね。",
    "朝の点呼だよ。",
    "よく起きたね。",
    "おはよう。顔、洗った？",
    "朝だよ、ゆるっと行こう。",
    "んー、おはよう。",
    "おはよう。お茶でもどうぞ。",
    "朝の光、まぶしいね。",
    "起きたね、おはよう。",
  ],
  day: [
    "こんにちは。",
    "ん、こんにちは。",
    "お昼だね。",
    "こんにちは。休憩中？",
    "昼の点呼だよ。",
    "おつかれさま、途中経過だね。",
    "こんにちは。水分とってる？",
    "昼下がりだね。",
    "ん、来たね。",
    "こんにちは。肩、こってない？",
    "お昼ごはん、食べた？",
    "昼だよ、ゆるっとね。",
  ],
  night: [
    "こんばんは。",
    "ん、こんばんは。",
    "夜だね。",
    "今日もおつかれさま。",
    "夜の点呼だよ。",
    "こんばんは。お風呂は済んだ？",
    "一日、終わりかけだね。",
    "ん、来たね。こんばんは。",
    "夜だよ、ゆるっとね。",
    "こんばんは。お茶でもどうぞ。",
    "今日もよくやったね。",
    "夜の管理人室から、こんばんは。",
  ],
  late: [
    "こんばんは。夜更かしだね。",
    "ん、まだ起きてるね。",
    "深夜の点呼だよ。",
    "夜が深いね。",
    "こんばんは。眠くない？",
    "ふぁ……こんばんは。",
    "深夜だね、静かだね。",
    "ん、来たね。夜更かしさん。",
    "夜更かしはほどほどにね。",
    "こんばんは。明日の自分に優しくね。",
    "深夜の管理人室から、こんばんは。",
    "まだ起きてるんだね。無理はなしだよ。",
  ],
};

const TOTOMARU_MESSAGES = {
  /* 打刻（ととのい記録）の直後 */
  reactionHappy: [
    "ととのったね。はい、記録したよ。おつかれさま。",
    "ん、ととのい確認。カルテに書いておいたよ。",
    "ととのったね。すっきりした顔してる。たぶん。",
    "はいはい、記録完了。あとはのんびりどうぞ。",
    "ととのったね。水分とって、ゆるっと休んでね。",
    "記録したよ。今日はもう合格点だね。",
    "ととのったね。管理人、見てないふりしてるよ。",
    "ん、いいリズム。メモしておいたから安心して。",
    "ととのったね。肩の力、抜いていいよ。",
    "はい、ととのい日和に認定。記録も完了だよ。",
    "ととのったね。あとはお茶でも飲んでどうぞ。",
    "記録完了。すっきりした分、のんびりしてね。",
  ],
  /* ソワソワ記録の直後 */
  reactionShy: [
    "ソ、ソワソワLv{level}、記録したよ……無理はしないでね。",
    "ん、ソワソワLv{level}ね。受け止めたよ、自分のペースで。",
    "そ、そわそわする日だね。カルテにそっと書いたよ。",
    "ソワソワ、記録完了。タイミングは気が向いたときで大丈夫。",
    "は、はい、Lv{level}ね。焦らなくていいからね。",
    "ソワソワしてるんだね。深呼吸、ひとつどうぞ。",
    "ん……記録したよ。ととのうかどうかは、また後で考えよう。",
    "ソワソワLv{level}、メモしたよ。管理人は何も聞かないよ。",
    "そわそわ、受け止めた。お茶でも飲んで落ち着いてね。",
    "はい、ソワソワ記録完了。自分の気持ち、大事にしてね。",
    "ソ、ソワソワね……。無理に我慢しなくても、急がなくてもいいよ。",
    "Lv{level}のソワソワ、記録したよ。今日はどんな気分かな。",
  ],
  /* 体重記録の直後 */
  reactionWeight: [
    "はい、体重{kg}kg、記録したよ。",
    "ん、{kg}kgね。カルテに書いておいたよ。",
    "体重記録完了。数字は数字、気にしすぎないでね。",
    "{kg}kg、メモしたよ。今日も記録えらいね。",
    "はいはい、{kg}kg。管理人は見てないふりだよ。",
    "体重、受け止めたよ。水分も忘れずにね。",
    "ん、記録完了。からだの様子、見守ってるよ。",
    "{kg}kgね。増えても減っても、ととまるは味方だよ。",
    "体重記録したよ。あとはゆるっと過ごしてね。",
    "はい、{kg}kg。継続してるの、ちゃんと見てるよ。",
    "記録完了。数字より、今日の調子も大事だよ。",
    "ん、{kg}kg。おつかれさま、お茶でもどうぞ。",
  ],
  /* 記録がまだ何もないとき */
  empty: [
    "はじめまして、ととまるだよ。気が向いたときに、ゆるっと記録してね。",
    "はじめまして。ここは管理人室、記録はのんびりで大丈夫だよ。",
    "ととまるだよ。まずは今日の様子から、ゆるっとどうぞ。",
    "記録はまだ空っぽだね。焦らなくていいよ、棚は空けてあるから。",
    "はじめまして。大きなボタンは「いまととのった」、炎はソワソワだよ。",
    "ととまるです。記録は気が向いたときだけで大丈夫だよ。",
    "まだ何も書いてないカルテだね。最初の一行、待ってるよ。",
    "はじめまして。無理に毎日じゃなくていいからね。",
    "ととまるだよ。体重だけの記録からでも、もちろん大丈夫。",
    "空っぽのカレンダー、きれいだね。気が向いたら印をつけよう。",
    "はじめまして。責めたり催促したりしない管理人だよ。たぶん。",
    "記録ゼロでも問題なし。今日の気分から、ゆるっとね。",
  ],
  /* ソワソワだけ記録があって、ととのい記録はまだないとき */
  urgeOnly: [
    "ソワソワの記録、受け止めたよ。ととのったら、ゆるっと教えてね。",
    "まだととのい記録はないね。急がなくて大丈夫だよ。",
    "ソワソワしたら炎ボタン、ととのったら大きなボタンだよ。",
    "ん、気持ちの記録はできてるね。それだけでも十分だよ。",
    "カルテにはソワソワだけ書いてあるね。続きは気が向いたら。",
    "焦らなくていいよ。タイミングは自分で決めていいからね。",
    "ソワソワ、見守ってるよ。無理はしないでね。",
    "ととのい記録はまだ空欄。空欄も記録のうちだよ。",
    "気持ちをメモできてるの、えらいね。あとはゆるっと。",
    "ん、今日はどんな気分かな。記録はそのままで大丈夫。",
    "ソワソワが落ち着いても、たまっても、ここにいるよ。",
    "記録は気が向いたときだけで大丈夫。自分のペースでね。",
  ],
  /* 体重だけ記録があって、ととのい・ソワソワ記録はまだないとき */
  weightOnly: [
    "体重の記録、受け止めたよ。ととのい記録は気が向いたらで大丈夫。",
    "ん、カルテには体重だけ書いてあるね。続きはゆるっとどうぞ。",
    "体重記録、続いてるね。ほかの記録は無理しなくていいよ。",
    "からだの様子見、できてるね。今日はどんな気分かな。",
    "体重だけでも立派な記録だよ。管理人は見守ってるよ。",
    "ん、体重メモ確認。ソワソワしたら炎ボタンで教えてね。",
    "カルテ、体重の欄だけ埋まってるね。空欄も記録のうちだよ。",
    "体重記録えらいね。ととのったら大きなボタンでどうぞ。",
    "数字の記録、受け止めたよ。気にしすぎず、ゆるっとね。",
    "ん、体重は記録済み。今日はのんびり過ごしてね。",
    "体重だけの記録でも問題なし。自分のペースで大丈夫だよ。",
    "からだを見守る記録だね。あとは気が向いたときにどうぞ。",
  ],
  /* 今日すでに2回以上ととのった日 */
  todayMultiple: [
    "今日はもう{count}回ととのったね。すっきり日和だね。",
    "今日{count}回目、ととのい日和だね。水分もとってね。",
    "今日は{count}回もととのったね。ゆっくり休んでね。",
    "ん、今日{count}回。カルテがにぎやかだね。",
    "{count}回ととのった日だね。あとはのんびりモードでどうぞ。",
    "今日は{count}回。すっきりしすぎて眠くなってない？",
    "はいはい、{count}回目も記録済み。おつかれさま。",
    "今日{count}回ととのったね。からだ、いたわってね。",
    "{count}回目のととのい、確認。管理人は何も言わないよ。",
    "今日はよくととのう日だね、{count}回目だよ。お茶どうぞ。",
    "ん、{count}回。リズムが波に乗ってるね。",
    "今日{count}回ととのったね。あとはゆっくりしてね。",
  ],
  /* 今日1回ととのった日 */
  todayOnce: [
    "今日もととのったね。おつかれさま、ゆっくり休んでね。",
    "今日ととのったね。いいリズムだよ。",
    "ととのったね。今日はもうのんびりモードでどうぞ。",
    "今日のととのい、記録したよ。すっきりしたかな？",
    "ん、今日はととのい済み。カルテも安心してるよ。",
    "今日ととのった日だね。あとはゆるっと過ごそう。",
    "ととのったね。水分とって、肩の力抜いてね。",
    "今日の分は完了。管理人、見てないふりしてるよ。",
    "ととのったね。すっきりした顔、たぶんしてる。",
    "今日はととのい日和。お茶でも飲んでどうぞ。",
    "ん、いい一日だね。ととのい記録、確認済みだよ。",
    "今日ととのったね。無理せず、のんびりいこう。",
  ],
  /* 昨日ととのった（ブランク1日） */
  yesterday: [
    "昨日ととのったね。今日はのんびりで大丈夫だよ。",
    "昨日ととのったばかりだね。今日はゆったり過ごそう。",
    "リズムは順調だね。今日は無理せずのんびりで。",
    "ん、昨日ととのい済み。今日は回復日でもいいよ。",
    "昨日すっきりしたね。今日はお茶の日かな。",
    "前回は昨日。カルテ、まだ新しいインクだよ。",
    "昨日ととのったね。今日は気持ちの様子見でどうぞ。",
    "ん、順調順調。今日は焦らなくて大丈夫。",
    "昨日ととのったばかり。ソワソワしたら炎で教えてね。",
    "リズム、いい感じだね。今日はゆるっとね。",
    "昨日ととのったね。からだ、休めてあげてね。",
    "前回は昨日だよ。今日はのんびりモード推奨。",
  ],
  /* ブランク2〜3日 */
  blank2to3: [
    "前回から{days}日だよ。自分のペースでね。",
    "{days}日空いたね。そろそろかな、くらいの気持ちでどうぞ。",
    "前回から{days}日。今日はどんな気分かな？",
    "{days}日ぶりが近づいてきたね。気が向いたらゆるっと。",
    "前回から{days}日だよ。ソワソワしたら炎ボタンで教えてね。",
    "ん、{days}日目。凪みたいな日も悪くないよ。",
    "{days}日空いたね。焦らなくて大丈夫、様子見でどうぞ。",
    "前回から{days}日。カルテ、そっと開けてあるよ。",
    "{days}日目だね。今日あたり、ゆるっとどうかな。",
    "前回から{days}日。気持ちが向いたらで十分だよ。",
    "ん、{days}日。リズムは人それぞれ、順調だよ。",
    "{days}日空いたね。お茶でも飲んで、のんびり考えてね。",
  ],
  /* ブランク4〜6日 */
  blank4to6: [
    "前回から{days}日。そろそろリズムを確認してみる？",
    "{days}日空いてるね。今日あたり、ゆるっとととのってみる？",
    "前回から{days}日だよ。たまには自分の時間も大事にね。",
    "{days}日ぶりも悪くないよ。気が向いたタイミングでどうぞ。",
    "前回から{days}日。ソワソワしてたら、そっと記録してみてね。",
    "{days}日空いたね。焦らなくて大丈夫、ペースは人それぞれだよ。",
    "ん、{days}日目。管理人は催促しないよ。たぶん。",
    "前回から{days}日。今日は自分に優しくする日かな。",
    "{days}日ぶりが待ってるね。無理のないタイミングでゆるっと。",
    "前回から{days}日だよ。忙しかったのかな、休んでね。",
    "{days}日空いてるね。気持ちの波、様子見で大丈夫だよ。",
    "ん、前回から{days}日。お風呂にゆっくり浸かるのもいいね。",
  ],
  /* ブランク7〜13日 */
  blank7to13: [
    "前回から{days}日。しばらく空いたね、今日はどうかな？",
    "{days}日ぶり、待ってるね。無理のない日にゆるっとどうぞ。",
    "前回から{days}日だよ。忙しかったのかな？ たまには休んでね。",
    "{days}日空いてるね。気が向いたら、今日がととのい日和かも。",
    "前回から{days}日。ソワソワがたまってたら炎ボタンで教えてね。",
    "{days}日ぶりでも大丈夫。リズムはまた作っていけるよ。",
    "ん、{days}日目。カルテは逃げないから安心して。",
    "前回から{days}日。責めたりしないよ、気が向いたらどうぞ。",
    "{days}日空いたね。今日は自分をいたわる日にしようか。",
    "前回から{days}日だよ。久しぶりだと、きっとすっきりするよ。",
    "ん、{days}日。管理人はずっとここで待ってるよ。",
    "{days}日ぶり、そろそろかな。気持ちが向いたらゆるっとね。",
  ],
  /* ブランク14日以上 */
  blank14plus: [
    "前回から{days}日。久しぶりだね、今日はゆるっとどうかな？",
    "{days}日空いたね。責めたりしないよ、気が向いたらどうぞ。",
    "前回から{days}日だよ。久しぶりのととのい、きっと気持ちいいよ。",
    "{days}日ぶりが近づいてるね。自分のペースで大丈夫だよ。",
    "前回から{days}日。ソワソワしてたら記録だけでもしてみてね。",
    "{days}日空いても、ととまるはずっとここにいるよ。ゆるっとね。",
    "ん、{days}日目。カルテのほこり、払っておいたよ。",
    "前回から{days}日。空いた分だけ、久しぶりが楽しみだね。",
    "{days}日ぶりでも問題なし。リズムはまた作っていけるよ。",
    "前回から{days}日だよ。忙しい日々、おつかれさま。",
    "ん、{days}日。今日は自分に優しくする日かな。",
    "{days}日空いたね。気が向いたら、今日が再開の日だよ。",
  ],
  /* 未来日の記録があるとき */
  future: [
    "ん、未来の記録があるね。ととまるは見なかったことにするよ。",
    "先の日の記録、受け止めたよ。時間旅行かな。",
    "未来のカルテだね。今日はゆるっと過ごしてね。",
    "ん、先回りしてるね。記録はそのままで大丈夫だよ。",
    "未来のととのい、予約済みだね。のんびり待とう。",
    "先の日付の記録があるね。管理人は何も聞かないよ。",
    "ん、明日の分かな。今日はお茶でもどうぞ。",
    "未来の記録、確認。今日の気分はどうかな。",
    "先の記録があるね。焦らなくて大丈夫だよ。",
    "ん、時間の流れがゆるいね。自分のペースでね。",
    "未来のカルテ、そっと閉じておいたよ。",
    "先回りの記録だね。今日はのんびりモードでどうぞ。",
  ],
};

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

/* ---------- 小さなアイコン ---------- */
function DropIcon({ filled, size = 26 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3 C12 3 5.5 10.2 5.5 15 a6.5 6.5 0 0 0 13 0 C18.5 10.2 12 3 12 3 Z"
        fill={filled ? "var(--drop)" : "none"}
        stroke="var(--drop)"
        strokeWidth="1.8"
        opacity={filled ? 1 : 0.45}
      />
    </svg>
  );
}
function HeartIcon({ filled, size = 26 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.5 C6 16.5 3.5 13.2 3.5 9.6 C3.5 6.9 5.6 5 8 5 C9.7 5 11.2 5.9 12 7.3 C12.8 5.9 14.3 5 16 5 C18.4 5 20.5 6.9 20.5 9.6 C20.5 13.2 18 16.5 12 20.5 Z"
        fill={filled ? "var(--accent)" : "none"}
        stroke="var(--accent)"
        strokeWidth="1.8"
        opacity={filled ? 1 : 0.45}
      />
    </svg>
  );
}

/* クレヨン手描き風の炎（ソワソワマーク） */
function FlameIcon({ filled = true, size = 26, onAccent = false }: { filled?: boolean; size?: number; onAccent?: boolean }) {
  const stroke = onAccent ? "#ffffff" : "var(--flame-deep)";
  const fill = onAccent ? "#ffffff" : "var(--flame)";
  const outer =
    "M12.2 2.8 C13.4 6.2 17.8 8.6 18.1 13.2 C18.4 17.6 15.5 21 11.9 21.1 C8.2 21.2 5.6 18.2 5.9 14.4 C6.1 11.4 8.2 9.6 9.4 7.4 C10 9 10.9 10 12 10.4 C11.4 7.8 11.6 5.1 12.2 2.8 Z";
  const inner = "M12 12.6 C13.4 14.2 14.6 15.6 14.5 17.4 C14.4 19.3 13.2 20.4 11.9 20.4 C10.5 20.4 9.4 19.2 9.6 17.5 C9.8 15.8 11 14.3 12 12.6 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <g filter="url(#crayon-rough)">
        <path
          d={outer}
          fill={filled ? fill : "none"}
          fillOpacity={filled ? 0.85 : 0}
          stroke={stroke}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={filled ? 1 : 0.45}
        />
        <path d={outer} fill="none" stroke={stroke} strokeWidth="0.9" strokeLinecap="round" opacity="0.4" transform="translate(0.6 0.5) rotate(1.5 12 12)" />
        {filled && <path d={inner} fill="#ffd9a0" stroke={stroke} strokeWidth="1.1" strokeLinejoin="round" opacity="0.95" />}
      </g>
    </svg>
  );
}

/* クレヨン手描き風の体重計（体重マーク） */
function ScaleIcon({ size = 26 }: { size?: number }) {
  const body =
    "M5.2 4.1 C9 3.7 15.2 3.8 18.8 4.2 C20.2 8 20.3 16 19.9 19.2 C19.8 20.3 19 20.9 17.9 20.9 L6.2 20.8 C5.1 20.8 4.3 20.1 4.2 19 C3.9 15.6 4 7.8 5.2 4.1 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <g filter="url(#crayon-rough)" fill="none" stroke="var(--mint-deep)" strokeLinecap="round" strokeLinejoin="round">
        <path d={body} fill="var(--mint)" fillOpacity="0.28" strokeWidth="1.9" />
        <path d={body} strokeWidth="0.9" opacity="0.4" transform="translate(0.6 0.5) rotate(1.2 12 12)" />
        <path d="M7.6 10.4 C8.2 7.8 10 6.6 12.1 6.6 C14.2 6.6 15.9 7.9 16.4 10.4" strokeWidth="1.7" />
        <path d="M12 10.2 L13.8 7.9" strokeWidth="1.9" />
        <circle cx="12" cy="10.3" r="1" fill="var(--mint-deep)" stroke="none" />
        <path d="M8.2 16.6 C10.2 16.3 14 16.4 15.9 16.7" strokeWidth="1.7" opacity="0.65" />
      </g>
    </svg>
  );
}

function RankPicker({
  label,
  value,
  onChange,
  kind,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  kind: "drop" | "heart";
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-bold">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${label} ${n}`}
            aria-pressed={value === n}
            className="flex h-11 w-11 items-center justify-center rounded-full active:scale-90"
            onClick={() => onChange(value === n ? null : n)}
          >
            {kind === "drop" ? (
              <DropIcon filled={value != null && n <= value} />
            ) : (
              <HeartIcon filled={value != null && n <= value} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/* クレヨンで描いたような手描きハート。回数が多いほど重なって濃くなる */
function CrayonHeart({ count, onAccent }: { count: number; onAccent: boolean }) {
  const stroke = onAccent ? "#ffffff" : "#ef6f97";
  const fillOpacity = count >= 4 ? 0.85 : count === 3 ? 0.55 : count === 2 ? 0.32 : 0.12;
  const heart =
    "M12.3 19.6 C6.4 15.9 3.8 12.7 3.9 9.4 C4 6.6 6 4.8 8.2 4.9 C9.8 5 11.3 5.9 12.1 7.4 C13 5.8 14.6 4.9 16.2 5.1 C18.5 5.3 20.2 7.2 20 9.9 C19.8 13.1 17.2 16 12.3 19.6 Z";
  const one = (dx: number, dy: number, opacity: number, key: string) => (
    <g key={key} transform={`translate(${dx} ${dy})`} opacity={opacity}>
      <path d={heart} fill={stroke} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d={heart} fill="none" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" opacity="0.45" transform="translate(0.7 0.5) rotate(1.5 12 12)" />
      <path d={heart} fill="none" stroke={stroke} strokeWidth="0.9" strokeLinecap="round" opacity="0.3" transform="translate(-0.6 -0.4) rotate(-2 12 12)" />
    </g>
  );
  return (
    <span className="relative inline-flex h-6 items-center justify-center" aria-hidden="true">
      <svg width="27" height="24" viewBox="0 0 24 24" className="overflow-visible">
        <g filter="url(#crayon-rough)">
          {count >= 3 && one(-3.4, 0.6, 0.55, "l")}
          {count >= 2 && one(3.4, 0.6, 0.7, "r")}
          {one(0, 0, 1, "c")}
        </g>
      </svg>
      {count >= 4 && (
        <span className={`ml-0.5 text-[11px] leading-none font-bold ${onAccent ? "text-white" : "text-[var(--accent-deep)]"}`}>
          ×{count}
        </span>
      )}
    </span>
  );
}

/* クレヨンで描いたような丸（体重マーク・今日のしるし） */
function CrayonCircle({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <g filter="url(#crayon-rough)" fill="none" stroke={color} strokeLinecap="round">
        <path d="M12.4 3.2 C17.8 3 21 6.8 20.8 12.2 C20.6 17.6 16.9 21 11.8 20.9 C6.8 20.8 3.2 17.2 3.3 11.9 C3.4 6.7 7 3.4 12.4 3.2 Z" strokeWidth="2.4" />
        <path d="M12.2 4.1 C16.9 4 20 7.3 19.9 12.1 C19.8 16.8 16.5 20 11.9 19.9 C7.4 19.8 4.2 16.6 4.3 12 C4.4 7.4 7.6 4.3 12.2 4.1 Z" strokeWidth="1" opacity="0.4" />
      </g>
    </svg>
  );
}

function RankDots({ value, kind }: { value: number | null; kind: "drop" | "heart" }) {
  if (value == null) return null;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${kind === "drop" ? "量" : "気持ちよさ"} ${value}`}>
      {[1, 2, 3, 4, 5].map((n) =>
        kind === "drop" ? (
          <DropIcon key={n} size={13} filled={n <= value} />
        ) : (
          <HeartIcon key={n} size={13} filled={n <= value} />
        ),
      )}
    </span>
  );
}

/* ---------- 記録フォーム（シート） ---------- */
type FormState = {
  id: number | null;
  datetime: string;
  method: string;
  partner: Partner;
  amount: number | null;
  pleasure: number | null;
  memo: string;
  weight: string;
};

/* 記録フォームの入力部品（編集シートと、その日のシートで共通） */
function RecordFormFields({
  form,
  set,
  idPrefix,
}: {
  form: FormState;
  set: (patch: Partial<FormState>) => void;
  idPrefix: string;
}) {
  const hasDetails =
    (form.method !== "" && !ALL_METHODS.includes(form.method)) ||
    form.amount != null ||
    form.pleasure != null ||
    form.weight.trim() !== "" ||
    form.memo.trim() !== "";
  const [detailsOpen, setDetailsOpen] = useState(hasDetails);
  const isFuture = form.datetime > localInputValue(new Date());
  return (
    <>
      <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-datetime`}>いつ</label>
      <input
        id={`${idPrefix}-datetime`}
        aria-label="いつ"
        type="datetime-local"
        className="mb-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
        value={form.datetime}
        onChange={(e) => set({ datetime: e.target.value })}
      />
      {isFuture && (
        <p role="alert" className="mb-3 rounded-2xl bg-[var(--test-bg)] px-3 py-2 text-sm font-bold text-[var(--test-text)]">
          未来の日時になっています。保存前に確認をお願いします。
        </p>
      )}

      <p className="mb-1 text-sm font-bold">だれと</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {(
          [
            ["self", "じぶんで"],
            ["partner", "あいてと"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={form.partner === value}
            className={`rounded-2xl py-3 text-sm font-bold transition ${
              form.partner === value
                ? "bg-[var(--mint)] text-white"
                : "bg-[var(--mint-soft)] text-[var(--text)]"
            }`}
            onClick={() => {
              const next = form.partner === value ? null : value;
              const nextMethods = next === "partner" ? METHODS_PARTNER : METHODS_SELF;
              const method =
                ALL_METHODS.includes(form.method) && !nextMethods.includes(form.method) ? "" : form.method;
              set({ partner: next, method });
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="mb-1 text-sm font-bold">どうやって</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {(form.partner === "partner" ? METHODS_PARTNER : METHODS_SELF).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={form.method === m}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
              form.method === m
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-soft)] text-[var(--text)]"
            }`}
            onClick={() => set({ method: form.method === m ? "" : m })}
          >
            {m}
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-expanded={detailsOpen}
        className="mb-3 flex w-full items-center justify-between rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-sm font-bold"
        onClick={() => setDetailsOpen((o) => !o)}
      >
        <span>詳細（そのほか・量・気持ちよさ・体重・ひとこと）<span className="ml-1 text-[var(--dim)]">任意</span></span>
        <span aria-hidden="true">{detailsOpen ? "▴" : "▾"}</span>
      </button>
      {detailsOpen && (
        <div className="mb-2">
          <input
            aria-label="どうやって（そのほか・自由入力）"
            placeholder="そのほか（自由に書いてもOK）"
            {...FIELDS.addRecord.method}
            className="mb-4 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
            value={ALL_METHODS.includes(form.method) ? "" : form.method}
            onChange={(e) => set({ method: e.target.value })}
          />
          <div className="mb-4 space-y-2 rounded-2xl bg-[var(--surface-soft)] p-3">
            <RankPicker label="量" kind="drop" value={form.amount} onChange={(v) => set({ amount: v })} />
            <RankPicker label="気持ちよさ" kind="heart" value={form.pleasure} onChange={(v) => set({ pleasure: v })} />
          </div>
          <div className="mb-2 grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-weight`}>体重（kg）</label>
              <input
                id={`${idPrefix}-weight`}
                aria-label="体重（kg）"
                type="number"
                inputMode="decimal"
                {...FIELDS.addRecord.weightKg}
                step="0.1"
                placeholder="任意"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
                value={form.weight}
                onChange={(e) => set({ weight: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-memo`}>ひとこと</label>
              <input
                id={`${idPrefix}-memo`}
                aria-label="ひとこと"
                type="text"
                {...FIELDS.addRecord.memo}
                placeholder="任意"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
                value={form.memo}
                onChange={(e) => set({ memo: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* 未来日時の確認トグル（シートの保存フッター用） */
function FutureConfirm({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      className={`mb-3 flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-bold ${
        checked ? "bg-[var(--mint-soft)]" : "bg-[var(--test-bg)] text-[var(--test-text)]"
      }`}
      onClick={() => onChange(!checked)}
    >
      <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--surface)] text-base">
        {checked ? "✓" : ""}
      </span>
      未来の日時で記録することを確認しました
    </button>
  );
}

function RecordSheet({
  title,
  subtitle,
  initial,
  saving,
  error,
  onSave,
  onDelete,
  onClose,
}: {
  title: string;
  subtitle?: string;
  initial: FormState;
  saving: boolean;
  error: string;
  onSave: (f: FormState) => void;
  onDelete: (() => void) | null;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FormState>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [futureOk, setFutureOk] = useState(false);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const isFuture = form.datetime > localInputValue(new Date());

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <div className="flex items-center justify-between px-5 pt-5 pb-1">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" aria-label="シートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
        </div>
        <div className="overflow-y-auto px-5 pb-2">
          <p className="mb-4 text-sm text-[var(--dim)]">{subtitle ?? "日時以外はぜんぶ任意です。気が向いたところだけどうぞ。"}</p>
          <RecordFormFields form={form} set={set} idPrefix="rec" />
        </div>
        <div className="pb-safe shrink-0 border-t border-[var(--border)] px-5 pt-3">
          {error && <p role="alert" className="mb-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
          {isFuture && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
          <button
            type="button"
            disabled={saving || !form.datetime || (isFuture && !futureOk)}
            className="mb-2 w-full rounded-full bg-[var(--accent)] py-4 text-base font-bold text-[var(--on-accent)] shadow-sm transition active:scale-[0.98] disabled:opacity-50"
            onClick={() => onSave(form)}
          >
            {saving ? "保存中…" : "保存する"}
          </button>
          {onDelete && (
            <div className="mt-1 text-center">
              {confirmDelete ? (
                <div className="flex items-center justify-center gap-2 py-1 text-sm">
                  <span>本当に消しますか？</span>
                  <button type="button" className="rounded-full bg-[var(--accent-deep)] px-5 py-2.5 font-bold text-white" onClick={onDelete}>消す</button>
                  <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmDelete(false)}>やめる</button>
                </div>
              ) : (
                <button type="button" className="px-4 py-2.5 text-sm text-[var(--dim)] underline" onClick={() => setConfirmDelete(true)}>この記録を消す</button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 記録の1行 ---------- */
function RecordRow({
  record,
  showDate,
  onEdit,
}: {
  record: RecordItem;
  showDate?: boolean;
  onEdit: (r: RecordItem) => void;
}) {
  const key = dateKey(new Date(record.occurredAt));
  return (
    <button
      type="button"
      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3 text-left"
      aria-label={`${showDate ? `${fmtDate(key)} ` : ""}${fmtTime(record.occurredAt)}の記録を編集`}
      onClick={() => onEdit(record)}
    >
      {showDate && <span className="font-bold">{fmtDate(key)}</span>}
      <span className={showDate ? "text-sm text-[var(--dim)]" : "text-base font-bold"}>{fmtTime(record.occurredAt)}</span>
      {record.method && <span className="rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-bold">{record.method}</span>}
      {record.partner && (
        <span className="rounded-full bg-[var(--mint-soft)] px-2.5 py-0.5 text-xs font-bold">
          {record.partner === "self" ? "じぶんで" : "あいてと"}
        </span>
      )}
      <RankDots value={record.amount} kind="drop" />
      <RankDots value={record.pleasure} kind="heart" />
      {record.memo && <span className="w-full text-sm text-[var(--dim)]">{record.memo}</span>}
    </button>
  );
}

/* ---------- ソワソワ記録の1行 ---------- */
function UrgeRow({
  urge,
  showDate,
  onEdit,
}: {
  urge: UrgeItem;
  showDate?: boolean;
  onEdit: (u: UrgeItem) => void;
}) {
  const key = dateKey(new Date(urge.occurredAt));
  return (
    <button
      type="button"
      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 py-3 text-left"
      aria-label={`${showDate ? `${fmtDate(key)} ` : ""}${fmtTime(urge.occurredAt)}のソワソワ記録（度合い${urge.level}）を編集`}
      onClick={() => onEdit(urge)}
    >
      {showDate && <span className="font-bold">{fmtDate(key)}</span>}
      <span className={showDate ? "text-sm text-[var(--dim)]" : "text-base font-bold"}>{fmtTime(urge.occurredAt)}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--flame-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--flame-deep)]">
        <FlameIcon size={13} />
        ソワソワ Lv{urge.level}（{URGE_LABELS[urge.level] ?? ""}）
      </span>
      {urge.memo && <span className="w-full text-sm text-[var(--dim)]">{urge.memo}</span>}
    </button>
  );
}

/* ---------- ソワソワシート（度合いを選ぶと打刻） ---------- */
type UrgeFormState = { id: number | null; datetime: string; showDatetime: boolean };

function UrgeSheet({
  initial,
  saving,
  error,
  onPick,
  onDelete,
  onClose,
}: {
  initial: UrgeFormState;
  saving: boolean;
  error: string;
  onPick: (level: number, datetime: string) => void;
  onDelete: (() => void) | null;
  onClose: () => void;
}) {
  const [datetime, setDatetime] = useState(initial.datetime);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [futureOk, setFutureOk] = useState(false);
  const editing = initial.id != null;
  const isFuture = datetime > localInputValue(new Date());
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="ソワソワを記録">
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up pb-safe relative w-full max-w-md rounded-t-[28px] bg-[var(--surface)] p-5 sm:rounded-[28px]">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FlameIcon size={24} />
            {editing ? "ソワソワ記録を編集" : "今ソワソワしてる"}
          </h2>
          <button type="button" aria-label="ソワソワシートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>
            ×
          </button>
        </div>
        <p className="mb-4 text-sm text-[var(--dim)]">
          {editing ? "度合いを選び直すと保存されます。" : "どれくらい？ 炎をタップするとそのまま記録されます。"}
        </p>

        {initial.showDatetime && (
          <>
            <label className="mb-1 block text-sm font-bold" htmlFor="urge-datetime">いつ</label>
            <input
              id="urge-datetime"
              aria-label="いつ"
              type="datetime-local"
              className="mb-4 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
            />
          </>
        )}

        {isFuture && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((level) => (
            <button
              key={level}
              type="button"
              disabled={saving || !datetime || (isFuture && !futureOk)}
              aria-label={`ソワソワ度 ${level}（${URGE_LABELS[level] ?? ""}）で記録`}
              className="flex flex-col items-center gap-1 rounded-3xl bg-[var(--flame-soft)] py-3 transition active:scale-95 disabled:opacity-50"
              onClick={() => onPick(level, datetime)}
            >
              <FlameIcon size={20 + level * 4} />
              <span className="text-sm font-bold text-[var(--flame-deep)]">{level}</span>
              <span className="text-[11px] font-bold text-[var(--dim)]">{URGE_LABELS[level]}</span>
            </button>
          ))}
        </div>

        {error && <p role="alert" className="mt-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}

        {onDelete && (
          <div className="mt-4 text-center">
            {confirmDelete ? (
              <div className="flex items-center justify-center gap-2 text-sm">
                <span>本当に消しますか？</span>
                <button type="button" className="rounded-full bg-[var(--accent-deep)] px-5 py-2.5 font-bold text-white" onClick={onDelete}>
                  消す
                </button>
                <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmDelete(false)}>
                  やめる
                </button>
              </div>
            ) : (
              <button type="button" className="px-4 py-2.5 text-sm text-[var(--dim)] underline" onClick={() => setConfirmDelete(true)}>
                この記録を消す
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- 体重シート（ホームの体重ボタンから、今日の分をその場で記録） ---------- */
function WeightSheet({
  date,
  initialKg,
  todayKg,
  previous,
  saving,
  error,
  onSave,
  onDelete,
  onClose,
}: {
  date: string;
  initialKg: number | null;
  todayKg: number | undefined;
  previous: { date: string; kg: number } | null;
  saving: boolean;
  error: string;
  onSave: (kg: number) => void;
  onDelete: (() => void) | null;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialKg != null ? String(initialKg) : "");
  const [localError, setLocalError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const step = (delta: number) => {
    const current = Number(value);
    if (!Number.isFinite(current) || value.trim() === "") return;
    setValue((Math.round((current + delta) * 10) / 10).toFixed(1));
    setLocalError("");
  };
  const submit = () => {
    const kg = Number(value);
    if (value.trim() === "" || !Number.isFinite(kg) || kg < 20 || kg > 300) {
      setLocalError("20〜300kgの範囲で入力してください。");
      return;
    }
    onSave(Math.round(kg * 10) / 10);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="体重を記録">
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <form
        className="sheet-up pb-safe relative w-full max-w-md rounded-t-[28px] bg-[var(--surface)] p-5 sm:rounded-[28px]"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="mb-1 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ScaleIcon size={24} />
            体重を記録
          </h2>
          <button type="button" aria-label="体重シートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>
            ×
          </button>
        </div>
        <p className="mb-4 text-sm text-[var(--dim)]">
          今日（{fmtDate(date)}）の体重です。
          {todayKg != null
            ? `記録済みの ${todayKg}kg を上書きできます。`
            : previous
              ? `前回は${fmtDate(previous.date).replace(/（.）/, "")}の ${previous.kg}kg でした。`
              : "はじめての記録ですね。"}
        </p>

        <label className="mb-1 block text-sm font-bold" htmlFor="weight-kg">体重（kg）</label>
        <div className="flex items-stretch gap-2">
          <button
            type="button"
            aria-label="体重を0.1kg減らす"
            className="flex w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-soft)] text-xl font-bold text-[var(--mint-deep)] transition active:scale-95"
            onClick={() => step(-0.1)}
          >
            −
          </button>
          <input
            id="weight-kg"
            aria-label="体重（kg）"
            type="number"
            inputMode="decimal"
            autoFocus
            {...FIELDS.setWeight.kg}
            step="0.1"
            placeholder="例：68.0"
            className="min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-3 text-center text-2xl font-bold"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setLocalError("");
            }}
          />
          <button
            type="button"
            aria-label="体重を0.1kg増やす"
            className="flex w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-soft)] text-xl font-bold text-[var(--mint-deep)] transition active:scale-95"
            onClick={() => step(0.1)}
          >
            ＋
          </button>
        </div>

        {(localError || error) && (
          <p role="alert" className="mt-3 text-sm font-bold text-[var(--accent-deep)]">{localError || error}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-4 w-full rounded-full bg-[var(--mint-deep)] py-4 text-base font-bold text-[var(--on-mint)] shadow-sm transition active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? "保存中…" : "この体重で記録する"}
        </button>

        {onDelete && (
          <div className="mt-2 text-center">
            {confirmDelete ? (
              <div className="flex items-center justify-center gap-2 py-1 text-sm">
                <span>今日の体重記録を消しますか？</span>
                <button type="button" className="rounded-full bg-[var(--accent-deep)] px-5 py-2.5 font-bold text-white" onClick={onDelete}>
                  消す
                </button>
                <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmDelete(false)}>
                  やめる
                </button>
              </div>
            ) : (
              <button type="button" className="px-4 py-2.5 text-sm text-[var(--dim)] underline" onClick={() => setConfirmDelete(true)}>
                今日の体重記録（{todayKg}kg）を消す
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

/* ---------- その日のシート（日付タップで直接開く） ---------- */
/* 記録がない日はそのまま記録フォーム、ある日は一覧の下に追加フォームを同居させる。
   「＋この日に記録」の中間ボタンを挟まないのが肝心。 */
function DaySheet({
  date,
  isToday,
  records,
  urges,
  weight,
  initialForm,
  saving,
  error,
  onSave,
  onEdit,
  onEditUrge,
  onAddUrge,
  onDeleteWeight,
  onClose,
}: {
  date: string;
  isToday: boolean;
  records: RecordItem[];
  urges: UrgeItem[];
  weight: number | undefined;
  initialForm: FormState;
  saving: boolean;
  error: string;
  onSave: (f: FormState) => void;
  onEdit: (r: RecordItem) => void;
  onEditUrge: (u: UrgeItem) => void;
  onAddUrge: () => void;
  onDeleteWeight: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FormState>(initialForm);
  const [futureOk, setFutureOk] = useState(false);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const hasRecords = records.length > 0;
  const isFuture = form.datetime > localInputValue(new Date());
  const dayItems = [
    ...records.map((r) => ({ kind: "record" as const, at: r.occurredAt, record: r })),
    ...urges.map((u) => ({ kind: "urge" as const, at: u.occurredAt, urge: u })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label={`${fmtDate(date)}の記録`}>
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <div className="flex items-center justify-between px-5 pt-5 pb-1">
          <h2 className="text-lg font-bold">
            {fmtDate(date)}
            {isToday && <span className="ml-2 rounded-full bg-[var(--surface-soft)] px-2 py-0.5 text-xs">今日</span>}
            {hasRecords && <span className="ml-2 text-sm font-bold text-[var(--dim)]">{records.length}回</span>}
          </h2>
          <button type="button" aria-label="その日のシートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
        </div>
        <div className="overflow-y-auto px-5 pb-2">
          {dayItems.length > 0 ? (
            <>
              <ul className="divide-y divide-[var(--border)]">
                {dayItems.map((item) =>
                  item.kind === "record" ? (
                    <li key={`r-${item.record.id}`}><RecordRow record={item.record} onEdit={onEdit} /></li>
                  ) : (
                    <li key={`u-${item.urge.id}`}><UrgeRow urge={item.urge} onEdit={onEditUrge} /></li>
                  ),
                )}
              </ul>
              <h3 className="mt-3 mb-3 border-t border-[var(--border)] pt-4 font-bold">＋ もう1回追加</h3>
            </>
          ) : (
            <p className="mb-4 text-sm text-[var(--dim)]">この日はまだ記録がありません。そのまま記録できます。日時以外はぜんぶ任意です。</p>
          )}
          <RecordFormFields form={form} set={set} idPrefix="day" />
          {weight != null && (
            <div className="text-center">
              <button
                type="button"
                className="px-4 py-2.5 text-sm text-[var(--dim)] underline"
                onClick={() => { set({ weight: "" }); onDeleteWeight(); }}
              >
                この日の体重記録（{weight}kg）を消す
              </button>
            </div>
          )}
        </div>
        <div className="pb-safe shrink-0 border-t border-[var(--border)] px-5 pt-3">
          {error && <p role="alert" className="mb-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
          {isFuture && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
          <button
            type="button"
            disabled={saving || !form.datetime || (isFuture && !futureOk)}
            className="w-full rounded-full bg-[var(--accent)] py-4 text-base font-bold text-[var(--on-accent)] shadow-sm transition active:scale-[0.98] disabled:opacity-50"
            onClick={() => onSave(form)}
          >
            {saving ? "保存中…" : hasRecords ? "追加する" : "この日に記録する"}
          </button>
          <button
            type="button"
            className="mt-2 mb-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--flame-soft)] py-3.5 text-sm font-bold text-[var(--flame-deep)] transition active:scale-[0.98]"
            onClick={onAddUrge}
          >
            <FlameIcon size={18} />
            この日にソワソワも記録する
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 設定シート（検証／本番の切り替え） ---------- */
type Mode = "prod" | "test";

function SettingsSheet({
  mode,
  counts,
  resetting,
  hideOnOpen,
  onMode,
  onReset,
  onHideOnOpen,
  onClose,
}: {
  mode: Mode;
  counts: { prod: number; test: number } | undefined;
  resetting: boolean;
  hideOnOpen: boolean;
  onMode: (m: Mode) => void;
  onReset: () => void;
  onHideOnOpen: (v: boolean) => void;
  onClose: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="設定">
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up pb-safe relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-[var(--surface)] p-5 sm:rounded-[28px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">設定</h2>
          <button type="button" aria-label="設定を閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
        </div>

        <p className="mb-2 text-sm font-bold">表示・記録するデータ</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={mode === "test"}
            className={`rounded-3xl p-4 text-left transition active:scale-[0.98] ${mode === "test" ? "bg-[var(--test-bg)] ring-2 ring-[var(--test-ring)]" : "bg-[var(--surface-soft)]"}`}
            onClick={() => mode !== "test" && setPendingMode("test")}
          >
            <span className="block font-bold">検証データ{mode === "test" ? "（表示中）" : ""}</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
              サンプル記録で自由に試せる場所{counts ? `（${counts.test}件）` : ""}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "prod"}
            className={`rounded-3xl p-4 text-left transition active:scale-[0.98] ${mode === "prod" ? "bg-[var(--surface-soft)] ring-2 ring-[var(--accent)]" : "bg-[var(--surface-soft)]"}`}
            onClick={() => mode !== "prod" && setPendingMode("prod")}
          >
            <span className="block font-bold">本番データ{mode === "prod" ? "（表示中）" : ""}</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
              実際に記録していく場所{counts ? `（${counts.prod}件）` : ""}
            </span>
          </button>
        </div>
        {pendingMode && (
          <div role="alert" className="mt-3 rounded-3xl bg-[var(--surface-soft)] p-4 text-sm">
            <p className="font-bold">
              {pendingMode === "prod" ? "本番データ" : "検証データ"}に切り替えますか？
            </p>
            <p className="mt-1 text-[var(--dim)]">
              表示だけでなく、これからの記録先も{pendingMode === "prod" ? "本番データ" : "検証データ（サンプル側）"}に変わります。
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]" onClick={() => onMode(pendingMode)}>
                切り替える
              </button>
              <button type="button" className="flex-1 rounded-full bg-[var(--surface)] py-3 font-bold" onClick={() => setPendingMode(null)}>
                やめる
              </button>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          検証データと本番データは完全に分かれて保存されます。切り替えても、もう一方の記録には影響しません。
        </p>

        <div className="mt-6 border-t border-[var(--border)] pt-4">
          <p className="mb-2 text-sm font-bold">プライバシー</p>
          <button
            type="button"
            aria-pressed={hideOnOpen}
            className="flex w-full items-center justify-between rounded-3xl bg-[var(--surface-soft)] px-4 py-3.5 text-left text-sm font-bold"
            onClick={() => onHideOnOpen(!hideOnOpen)}
          >
            <span>
              開いたとき・戻ったとき画面をかくす
              <span className="mt-0.5 block text-xs font-normal text-[var(--dim)]">タップするまで記録が見えません。上の目のボタンで今すぐかくすこともできます。</span>
            </span>
            <span aria-hidden="true" className={`ml-3 flex h-8 w-14 shrink-0 items-center rounded-full px-1 transition ${hideOnOpen ? "justify-end bg-[var(--mint)]" : "justify-start bg-[var(--border)]"}`}>
              <span className="h-6 w-6 rounded-full bg-white shadow" />
            </span>
          </button>
        </div>

        <div className="mt-6 border-t border-[var(--border)] pt-4">
          <p className="mb-2 text-sm font-bold">検証データの初期化</p>
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>検証データをサンプルに戻しますか？</span>
              <button type="button" disabled={resetting} className="rounded-full bg-[var(--test-ring)] px-5 py-2.5 font-bold text-[var(--on-test)] disabled:opacity-50" onClick={onReset}>
                {resetting ? "初期化中…" : "戻す"}
              </button>
              <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmReset(false)}>
                やめる
              </button>
            </div>
          ) : (
            <button type="button" className="rounded-full bg-[var(--test-bg)] px-5 py-3 text-sm font-bold text-[var(--test-text)]" onClick={() => setConfirmReset(true)}>
              サンプル記録に戻す
            </button>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">本番データは消えません。</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- 本体 ---------- */
type Tab = "home" | "calendar" | "graph";
type Toast = { id: number; message: string; record?: RecordItem; urge?: UrgeItem };

export function App() {
  const queryClient = useQueryClient();
  /* 既定の表示先：明示的に選んだ区分があればそれを、なければ本番に記録があるときは本番、
     まだ本番が空の試用期間だけ検証データを表示する（取り違え防止） */
  const [mode, setMode] = useState<Mode | null>(() => {
    try {
      const stored = localStorage.getItem("totonoiri-mode");
      return stored === "prod" || stored === "test" ? stored : null;
    } catch {
      return null;
    }
  });
  const effectiveMode: Mode = mode ?? "prod";
  const [tab, setTab] = useState<Tab>("home");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hideOnOpen, setHideOnOpen] = useState<boolean>(() => {
    try { return localStorage.getItem("totonoiri-hide-on-open") === "1"; } catch { return false; }
  });
  const [hidden, setHidden] = useState<boolean>(() => {
    try { return localStorage.getItem("totonoiri-hide-on-open") === "1"; } catch { return false; }
  });
  useEffect(() => {
    const onVisibility = () => { if (hideOnOpen && document.hidden) setHidden(true); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [hideOnOpen]);
  const changeHideOnOpen = (v: boolean) => {
    setHideOnOpen(v);
    try { localStorage.setItem("totonoiri-hide-on-open", v ? "1" : "0"); } catch { /* 保存できなくても設定自体は有効 */ }
  };
  const query = useQuery({ queryKey: ["all", effectiveMode], queryFn: () => api.listAll({ dataset: effectiveMode }) });
  useEffect(() => {
    if (mode === null && query.data) {
      setMode(query.data.counts.prod > 0 ? "prod" : "test");
    }
  }, [mode, query.data]);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["all"] });

  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    api
      .seedTestData({})
      .then(({ seeded }) => {
        if (seeded) invalidate();
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = dateKey(new Date());
  const [monthCursor, setMonthCursor] = useState(() => ({
    y: Number(today.slice(0, 4)),
    m: Number(today.slice(5, 7)) - 1,
  }));
  const [selected, setSelected] = useState<string>(today);
  const [dayOpen, setDayOpen] = useState(false);
  const [sheet, setSheet] = useState<{ title: string; subtitle?: string; form: FormState; key: number } | null>(null);
  const [urgeSheet, setUrgeSheet] = useState<{ form: UrgeFormState; key: number } | null>(null);
  const [urgeError, setUrgeError] = useState("");
  const [weightSheetOpen, setWeightSheetOpen] = useState(false);
  const [weightError, setWeightError] = useState("");
  const [messageSeed, setMessageSeed] = useState(() => Math.floor(Math.random() * 1000));
  /* 挨拶は開いたときと4タップごとに付ける（毎回だと挨拶ばかりになるため） */
  const [messageTapCount, setMessageTapCount] = useState(0);
  const [sheetError, setSheetError] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (message: string, record?: RecordItem, urge?: UrgeItem) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, record, urge });
    toastTimer.current = window.setTimeout(() => setToast(null), record || urge ? 12000 : 5000);
  };
  /* 打刻・ソワソワ・体重記録の直後だけ、ととまるの表情とひとことが反応する */
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [reactionDetail, setReactionDetail] = useState<{ kg?: number; level?: number }>({});
  const reactionTimer = useRef<number | undefined>(undefined);
  const showReaction = (kind: Reaction, detail: { kg?: number; level?: number } = {}) => {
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

  const records = useMemo(() => query.data?.records ?? [], [query.data]);
  const urges = useMemo(() => query.data?.urges ?? [], [query.data]);
  const weights = useMemo(() => query.data?.weights ?? [], [query.data]);
  const weightByDate = useMemo(() => new Map(weights.map((w) => [w.date, w.kg])), [weights]);
  /* ホームの体重ボタン用：今日の分と、今日より前の最新（前回値の初期表示に使う） */
  const todayWeight = weightByDate.get(today);
  const previousWeight = useMemo(() => {
    const past = weights.filter((w) => w.date < today);
    return past[past.length - 1] ?? null;
  }, [weights, today]);
  const byDate = useMemo(() => {
    const map = new Map<string, RecordItem[]>();
    for (const r of records) {
      const key = dateKey(new Date(r.occurredAt));
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }
    return map;
  }, [records]);
  const urgesByDate = useMemo(() => {
    const map = new Map<string, UrgeItem[]>();
    for (const u of urges) {
      const key = dateKey(new Date(u.occurredAt));
      const list = map.get(key) ?? [];
      list.push(u);
      map.set(key, list);
    }
    return map;
  }, [urges]);

  const stats = useMemo(() => {
    const distinctDays = [...byDate.keys()].sort();
    const lastDay = distinctDays[distinctDays.length - 1];
    const sinceLast = lastDay ? diffDays(lastDay, today) : null;
    const monthPrefix = today.slice(0, 7);
    const monthCount = records.filter((r) => dateKey(new Date(r.occurredAt)).startsWith(monthPrefix)).length;
    const todayCount = byDate.get(today)?.length ?? 0;
    const gaps: { label: string; days: number }[] = [];
    for (let i = 1; i < distinctDays.length; i++) {
      const prev = distinctDays[i - 1];
      const cur = distinctDays[i];
      if (prev && cur) gaps.push({ label: fmtDate(cur).replace(/（.）/, ""), days: diffDays(prev, cur) });
    }
    const avgGap = gaps.length ? gaps.reduce((s, g) => s + g.days, 0) / gaps.length : null;
    const longestGap = gaps.length ? Math.max(...gaps.map((g) => g.days)) : null;
    const last28 = records.filter((r) => {
      const d = diffDays(dateKey(new Date(r.occurredAt)), today);
      return d >= 0 && d < 28;
    }).length;
    const firstDay = distinctDays[0];
    const spanDays = firstDay ? Math.min(28, Math.max(7, diffDays(firstDay, today) + 1)) : 28;
    const amounts = records.map((r) => r.amount).filter((v): v is number => v != null);
    const pleasures = records.map((r) => r.pleasure).filter((v): v is number => v != null);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
    const selfCount = records.filter((r) => r.partner === "self").length;
    const partnerCount = records.filter((r) => r.partner === "partner").length;
    /* ソワソワまわりの集計 */
    const todayUrges = urges.filter((u) => dateKey(new Date(u.occurredAt)) === today);
    const avgUrgeLevel = avg(urges.map((u) => u.level));
    /* ブランク日数（前回ととのいから何日目か）とソワソワ度の平均 */
    const blankBuckets = [
      { label: "0〜1日", min: 0, max: 1, levels: [] as number[] },
      { label: "2〜3日", min: 2, max: 3, levels: [] as number[] },
      { label: "4〜6日", min: 4, max: 6, levels: [] as number[] },
      { label: "7日〜", min: 7, max: Infinity, levels: [] as number[] },
    ];
    for (const u of urges) {
      const urgeTime = new Date(u.occurredAt).getTime();
      const prev = [...records].reverse().find((r) => new Date(r.occurredAt).getTime() <= urgeTime);
      if (!prev) continue;
      const blank = diffDays(dateKey(new Date(prev.occurredAt)), dateKey(new Date(u.occurredAt)));
      const bucket = blankBuckets.find((b) => blank >= b.min && blank <= b.max);
      if (bucket) bucket.levels.push(u.level);
    }
    const blankVsUrge = blankBuckets.map((b) => ({
      label: b.label,
      avgLevel: b.levels.length ? Number((b.levels.reduce((s, x) => s + x, 0) / b.levels.length).toFixed(2)) : null,
      avgLevelLabel: b.levels.length
        ? `Lv${(b.levels.reduce((s, x) => s + x, 0) / b.levels.length).toFixed(1)}`
        : "記録なし",
      count: b.levels.length,
    }));
    /* ソワソワから次にととのうまでの時間 */
    const waitHours: number[] = [];
    let pendingUrges = 0;
    for (const u of urges) {
      const urgeTime = new Date(u.occurredAt).getTime();
      const next = records.find((r) => new Date(r.occurredAt).getTime() > urgeTime);
      if (next) waitHours.push((new Date(next.occurredAt).getTime() - urgeTime) / 3600000);
      else pendingUrges += 1;
    }
    const waitBuckets = [
      { label: "〜3時間", max: 3 },
      { label: "3〜12時間", max: 12 },
      { label: "12〜24時間", max: 24 },
      { label: "1〜3日", max: 72 },
      { label: "3日〜", max: Infinity },
    ].map((b, i, arr) => ({
      label: b.label,
      count: waitHours.filter((h) => h <= b.max && (i === 0 || h > (arr[i - 1]?.max ?? 0))).length,
    }));
    const within24 = waitHours.filter((h) => h <= 24).length;
    const sortedWaits = [...waitHours].sort((a, b) => a - b);
    const medianWait = sortedWaits.length
      ? sortedWaits[Math.floor(sortedWaits.length / 2)] ?? null
      : null;
    return {
      sinceLast,
      monthCount,
      todayCount,
      gaps,
      avgGap,
      longestGap,
      perWeek: last28 / (spanDays / 7),
      avgAmount: avg(amounts),
      avgPleasure: avg(pleasures),
      selfCount,
      partnerCount,
      total: records.length,
      urgeTotal: urges.length,
      todayUrgeCount: todayUrges.length,
      todayUrgeLevel: todayUrges[todayUrges.length - 1]?.level ?? null,
      avgUrgeLevel,
      blankVsUrge,
      waitBuckets,
      waitCount: waitHours.length,
      pendingUrges,
      within24Rate: waitHours.length ? within24 / waitHours.length : null,
      medianWait,
    };
  }, [records, urges, byDate, today]);

  const monthChart = useMemo(() => {
    const out: { label: string; count: number; urgeCount: number; current: boolean }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - i, 1);
      const prefix = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      out.push({
        label: `${d.getMonth() + 1}月`,
        count: records.filter((r) => dateKey(new Date(r.occurredAt)).startsWith(prefix)).length,
        urgeCount: urges.filter((u) => dateKey(new Date(u.occurredAt)).startsWith(prefix)).length,
        current: i === 0,
      });
    }
    return out;
  }, [records, urges, today]);

  const urgeChart = useMemo(
    () =>
      urges.slice(-20).map((u) => ({
        label: fmtDate(dateKey(new Date(u.occurredAt))).replace(/（.）/, ""),
        level: u.level,
      })),
    [urges],
  );

  const weightChart = useMemo(
    () => weights.map((w) => ({ label: fmtDate(w.date).replace(/（.）/, ""), kg: w.kg })),
    [weights],
  );

  /* 表情：打刻・体重記録の直後はうれしい／ソワソワ記録直後は照れ、今日ととのったらうれしい、ブランク7日〜は眠そう、それ以外は通常 */
  const mood: Mood =
    reaction === "weight"
      ? "happy"
      : (reaction ??
        (stats.todayCount > 0
          ? "happy"
          : stats.sinceLast != null && stats.sinceLast >= 7
            ? "sleepy"
            : "normal"));
  /* ととまるのひとこと。表情と連動し、ブランクの長さで段階的に変わる。
     開くたびに変わり、吹き出しタップでも必ず次のひとことになる（同じものは連続しない）。
     通常時は時間帯の挨拶が、開いたときと4タップごとに前に付く。 */
  const message = (() => {
    const say = (pool: string[], vars: Record<string, string | number> = {}) =>
      fillTotomaru(pickTotomaru(pool, messageSeed), vars);
    const sayWithGreeting = (pool: string[], vars: Record<string, string | number> = {}) => {
      const body = say(pool, vars);
      if (messageTapCount % 4 !== 0) return body;
      return `${pickTotomaru(TOTOMARU_GREETINGS[greetingBand()], messageSeed, 3)}${body}`;
    };
    const days = stats.sinceLast ?? 0;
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

  const openSheet = (title: string, form: FormState, subtitle?: string) => {
    setSheetError("");
    setSheet({ title, subtitle, form, key: Date.now() });
  };
  const formFromRecord = (r: RecordItem): FormState => ({
    id: r.id,
    datetime: localInputValue(new Date(r.occurredAt)),
    method: r.method ?? "",
    partner: r.partner ?? "self",
    amount: r.amount,
    pleasure: r.pleasure,
    memo: r.memo ?? "",
    weight: weightByDate.get(dateKey(new Date(r.occurredAt)))?.toString() ?? "",
  });
  const blankForm = (datetime: string): FormState => ({
    id: null,
    datetime,
    method: "",
    partner: "self",
    amount: null,
    pleasure: null,
    memo: "",
    weight: weightByDate.get(datetime.slice(0, 10))?.toString() ?? "",
  });
  const editRecord = (r: RecordItem) => openSheet("記録を編集", formFromRecord(r));

  const openUrgeSheet = (form: UrgeFormState) => {
    setUrgeError("");
    setUrgeSheet({ form, key: Date.now() });
  };
  const editUrge = (u: UrgeItem) =>
    openUrgeSheet({ id: u.id, datetime: localInputValue(new Date(u.occurredAt)), showDatetime: true });

  const saveUrge = useMutation({
    mutationFn: async (args: { level: number; datetime: string; id: number | null }) => {
      const occurredAt = new Date(`${args.datetime}+09:00`).toISOString();
      return args.id != null
        ? await api.updateUrge({ id: args.id, dataset: effectiveMode, occurredAt, level: args.level })
        : await api.addUrge({ dataset: effectiveMode, occurredAt, level: args.level });
    },
    onSuccess: ({ urge }, args) => {
      setUrgeSheet(null);
      setDayOpen(false);
      if (args.id != null) showToast("ソワソワ記録を更新しました");
      else {
        showToast(`ソワソワ Lv${urge.level} を${effectiveMode === "test" ? "検証データに" : "本番データに"}記録しました`, undefined, urge);
        showReaction("shy", { level: urge.level });
      }
    },
    onError: () => setUrgeError("保存に失敗しました。もう一度どうぞ。"),
    onSettled: invalidate,
  });

  const removeUrge = useMutation({
    mutationFn: (id: number) => api.deleteUrge({ id, dataset: effectiveMode }),
    onSuccess: () => {
      setUrgeSheet(null);
      showToast("ソワソワ記録を消しました");
    },
    onError: () => setUrgeError("削除に失敗しました。"),
    onSettled: invalidate,
  });

  const undoUrge = useMutation({
    mutationFn: (id: number) => api.deleteUrge({ id, dataset: effectiveMode }),
    onSuccess: () => { clearReaction(); showToast("取り消しました"); },
    onError: () => showToast("取り消しに失敗しました。"),
    onSettled: invalidate,
  });

  /* 打刻は1タップで確定。詳細はトーストから任意で追加できる */
  const stamp = useMutation({
    mutationFn: () => api.addRecord({ dataset: effectiveMode, occurredAt: new Date().toISOString(), partner: "self" }),
    onSuccess: ({ record }) => {
      showToast(effectiveMode === "test" ? "検証データに記録しました" : "本番データに記録しました", record);
      showReaction("happy");
    },
    onError: () => showToast("記録に失敗しました。もう一度お試しください。"),
    onSettled: invalidate,
  });

  const undoStamp = useMutation({
    mutationFn: (id: number) => api.deleteRecord({ id, dataset: effectiveMode }),
    onSuccess: () => { clearReaction(); showToast("取り消しました"); },
    onError: () => showToast("取り消しに失敗しました。"),
    onSettled: invalidate,
  });

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      const payload = {
        dataset: effectiveMode,
        occurredAt: new Date(`${f.datetime}+09:00`).toISOString(),
        method: f.method.trim() || null,
        partner: f.partner,
        amount: f.amount,
        pleasure: f.pleasure,
        memo: f.memo.trim() || null,
        weightKg: f.weight.trim() ? Number(f.weight) : null,
        weightDate: f.datetime.slice(0, 10),
      };
      return f.id != null ? await api.updateRecord({ id: f.id, ...payload }) : await api.addRecord(payload);
    },
    onSuccess: (_data, f) => {
      setSheet(null);
      setDayOpen(false);
      showToast(effectiveMode === "test" ? "検証データに保存しました" : "本番データに保存しました");
      if (f.id == null) showReaction("happy");
    },
    onError: () => setSheetError("保存に失敗しました。入力を確認してもう一度どうぞ。"),
    onSettled: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteRecord({ id, dataset: effectiveMode }),
    onSuccess: () => {
      setSheet(null);
      showToast("記録を消しました");
    },
    onError: () => setSheetError("削除に失敗しました。"),
    onSettled: invalidate,
  });

  const saveDayWeight = useMutation({
    mutationFn: (args: { date: string; kg: number | null }) => api.setWeight({ dataset: effectiveMode, ...args }),
    onSuccess: (_data, args) => {
      showToast(args.kg == null ? "体重記録を消しました" : "体重を保存しました");
      if (args.kg == null) clearReaction();
      else showReaction("weight", { kg: args.kg });
    },
    onError: () => showToast("体重の保存に失敗しました。20〜300kgの範囲で入力してください。"),
    onSettled: invalidate,
  });

  /* ホームの体重ボタンから、今日の体重をその場で記録する（検証／本番は既存の体重と同じ分離） */
  const saveTodayWeight = useMutation({
    mutationFn: (kg: number) => api.setWeight({ dataset: effectiveMode, date: today, kg }),
    onSuccess: (_data, kg) => {
      setWeightSheetOpen(false);
      showToast(`体重 ${kg}kg を${effectiveMode === "test" ? "検証データに" : "本番データに"}記録しました`);
      showReaction("weight", { kg });
    },
    onError: () => setWeightError("保存に失敗しました。20〜300kgの範囲で入力してください。"),
    onSettled: invalidate,
  });

  const deleteTodayWeight = useMutation({
    mutationFn: () => api.setWeight({ dataset: effectiveMode, date: today, kg: null }),
    onSuccess: () => {
      setWeightSheetOpen(false);
      clearReaction();
      showToast("今日の体重記録を消しました");
    },
    onError: () => setWeightError("削除に失敗しました。"),
    onSettled: invalidate,
  });

  const resetTest = useMutation({
    mutationFn: () => api.resetTestData({}),
    onSuccess: () => {
      setSettingsOpen(false);
      showToast("検証データをサンプルに戻しました");
    },
    onError: () => showToast("初期化に失敗しました。"),
    onSettled: invalidate,
  });

  const switchMode = (m: Mode) => {
    clearReaction();
    setMode(m);
    setSelected(today);
    setDayOpen(false);
    setUrgeSheet(null);
    setWeightSheetOpen(false);
    setSettingsOpen(false);
    try {
      localStorage.setItem("totonoiri-mode", m);
    } catch {
      /* 保存できなくても切り替え自体は有効 */
    }
    showToast(m === "test" ? "検証データを表示しています" : "本番データを表示しています");
  };

  const calendarCells = useMemo(() => {
    const first = new Date(monthCursor.y, monthCursor.m, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(monthCursor.y, monthCursor.m + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(`${monthCursor.y}-${pad(monthCursor.m + 1)}-${pad(d)}`);
    return cells;
  }, [monthCursor]);

  const moveMonth = (delta: number) => {
    setMonthCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const todayRecords = byDate.get(today) ?? [];
  const todayUrges = urgesByDate.get(today) ?? [];
  type TimelineItem =
    | { kind: "record"; at: string; record: RecordItem }
    | { kind: "urge"; at: string; urge: UrgeItem };
  const timeline: TimelineItem[] = [
    ...records.map((r): TimelineItem => ({ kind: "record", at: r.occurredAt, record: r })),
    ...urges.map((u): TimelineItem => ({ kind: "urge", at: u.occurredAt, urge: u })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const todayItems = timeline.filter((i) => dateKey(new Date(i.at)) === today);
  /* 最近の記録は今日分を除いて重複させない */
  const recentItems = timeline.filter((i) => dateKey(new Date(i.at)) < today).slice(0, 5);

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    {
      id: "home",
      label: "ホーム",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 11.5 12 4l8 7.5" />
          <path d="M6.5 10v9h11v-9" />
        </svg>
      ),
    },
    {
      id: "calendar",
      label: "カレンダー",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="5.5" width="16" height="15" rx="3" />
          <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" />
        </svg>
      ),
    },
    {
      id: "graph",
      label: "グラフ",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 20V11M12 20V5M19 20v-6" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {/* クレヨンのかすれ・ゆがみ用フィルタ（カレンダーマーク用） */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <filter id="crayon-rough" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
          </filter>
        </defs>
      </svg>

      <main className="mx-auto w-full max-w-2xl px-4 pb-32">
        <div className="flex items-center gap-2 pt-3">
          <span
            role="status"
            className={`flex-1 rounded-full px-4 py-2.5 text-center text-sm font-bold ${
              effectiveMode === "test" ? "bg-[var(--test-bg)] text-[var(--test-text)] ring-2 ring-[var(--test-ring)]" : "bg-[var(--surface-soft)] text-[var(--accent-deep)]"
            }`}
          >
            {effectiveMode === "test" ? "検証データ表示中（記録はサンプル側へ）" : "本番データ表示中"}
          </span>
          <button
            type="button"
            aria-label="画面をかくす"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm transition active:scale-95"
            onClick={() => setHidden(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3l18 18" />
              <path d="M10.6 5.2A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7a12.6 12.6 0 0 1-3.3 3.9M6.6 6.9A12.3 12.3 0 0 0 2.5 12c1 2.5 4.5 7 9.5 7 1.5 0 2.9-.4 4.1-1" />
              <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="設定を開く"
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-2.5 text-sm font-bold shadow-sm transition active:scale-95"
            onClick={() => setSettingsOpen(true)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
            </svg>
            設定
          </button>
        </div>

        {(query.isPending || mode === null) && !query.error && (
          <div role="status" aria-label="読み込み中" className="pt-4">
            <div className="flex items-end gap-2">
              <div className="h-24 w-24 shrink-0 animate-pulse rounded-[28px] bg-[var(--surface-soft)]" />
              <div className="mb-4 h-20 flex-1 animate-pulse rounded-3xl bg-[var(--surface)]" />
            </div>
            <div className="mt-4 h-14 animate-pulse rounded-full bg-[var(--surface-soft)]" />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="h-[92px] animate-pulse rounded-3xl bg-[var(--surface)]" />
              <div className="h-[92px] animate-pulse rounded-3xl bg-[var(--surface)]" />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <div className="h-20 animate-pulse rounded-3xl bg-[var(--surface)]" />
              <div className="h-20 animate-pulse rounded-3xl bg-[var(--surface)]" />
            </div>
            <p className="mt-4 text-center text-sm text-[var(--dim)]">ととまるが記録を持ってきています…</p>
          </div>
        )}
        {query.error && (
          <div role="alert" className="mt-10 text-center">
            <p className="text-sm font-bold text-[var(--accent-deep)]">読み込みに失敗しました。</p>
            <button type="button" className="mt-3 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-bold text-[var(--on-accent)]" onClick={() => query.refetch()}>
              もう一度読み込む
            </button>
          </div>
        )}

        {tab === "home" && query.data && mode !== null && (
          <>
            <section className="pt-3">
              <div className="flex items-end gap-2">
                <div className="h-24 w-24 shrink-0 sm:h-32 sm:w-32">
                  <Totomaru mood={mood} />
                </div>
                <button
                  type="button"
                  aria-label="ととまるのひとことを変える"
                  className="relative mb-3 flex-1 rounded-3xl bg-[var(--surface)] p-3.5 text-left shadow-sm transition active:scale-[0.99]"
                  onClick={() => {
                    setMessageSeed((s) => s + 1);
                    setMessageTapCount((c) => c + 1);
                  }}
                >
                  <span className="absolute -left-2 bottom-6 h-4 w-4 rotate-45 bg-[var(--surface)]" aria-hidden="true" />
                  <span className="relative block text-[15px] leading-relaxed font-bold">{message}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={stamp.isPending}
                onClick={() => stamp.mutate()}
                className="w-full rounded-full bg-[var(--accent)] py-4 text-xl font-bold text-[var(--on-accent)] shadow-md transition active:scale-[0.98] disabled:opacity-60"
              >
                {stamp.isPending ? "記録中…" : stats.todayCount > 0 ? "＋ もう1回ととのった" : "いまととのった"}
              </button>
              <p className="mt-2 text-center text-sm text-[var(--dim)]">1タップで記録できます。詳細はあとから任意で。</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openUrgeSheet({ id: null, datetime: localInputValue(new Date()), showDatetime: false })
                  }
                  className="flex flex-col items-center gap-0.5 rounded-3xl bg-[var(--flame-soft)] px-2 py-3 shadow-sm transition active:scale-[0.98]"
                >
                  <FlameIcon size={24} />
                  <span className="text-[15px] font-bold whitespace-nowrap text-[var(--flame-deep)]">今ソワソワしてる</span>
                  <span className="text-[11px] font-bold text-[var(--dim)]">
                    {stats.todayUrgeCount > 0
                      ? `今日${stats.todayUrgeCount}回・最新Lv${stats.todayUrgeLevel}`
                      : "タップで度合いを選ぶ"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWeightError("");
                    setWeightSheetOpen(true);
                  }}
                  className="flex flex-col items-center gap-0.5 rounded-3xl bg-[var(--mint-soft)] px-2 py-3 shadow-sm transition active:scale-[0.98]"
                >
                  <ScaleIcon size={24} />
                  <span className="text-[15px] font-bold whitespace-nowrap text-[var(--mint-deep)]">体重を記録</span>
                  <span className="text-[11px] font-bold text-[var(--dim)]">
                    {todayWeight != null
                      ? `今日 ${todayWeight}kg`
                      : previousWeight
                        ? `前回 ${previousWeight.kg}kg（${fmtDate(previousWeight.date).replace(/（.）/, "")}）`
                        : "タップで入力"}
                  </span>
                </button>
              </div>
            </section>

            <section aria-label="リズムのまとめ" className="mt-5 grid grid-cols-2 gap-2">
              {[
                { label: "今月", value: `${stats.monthCount}`, unit: "回" },
                {
                  label: "前回から",
                  value: stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : `${stats.sinceLast}`,
                  unit: stats.sinceLast != null && stats.sinceLast > 0 ? "日" : "",
                },
              ].map((tile) => (
                <div key={tile.label} className="rounded-3xl bg-[var(--surface)] px-2 py-3 text-center shadow-sm">
                  <p className="text-xs font-bold text-[var(--dim)]">{tile.label}</p>
                  <p className="mt-0.5 text-xl leading-tight font-bold">
                    {tile.value}
                    <span className="ml-0.5 text-xs font-bold text-[var(--dim)]">{tile.unit}</span>
                  </p>
                </div>
              ))}
            </section>

            <section aria-label="今日の記録" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
              <h2 className="mb-1 font-bold">今日の記録</h2>
              {todayItems.length === 0 ? (
                <p className="py-2 text-sm text-[var(--dim)]">まだ記録はありません。気が向いたときに、ゆるっとどうぞ。</p>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {todayItems.map((item) =>
                    item.kind === "record" ? (
                      <li key={`r-${item.record.id}`}><RecordRow record={item.record} onEdit={editRecord} /></li>
                    ) : (
                      <li key={`u-${item.urge.id}`}><UrgeRow urge={item.urge} onEdit={editUrge} /></li>
                    ),
                  )}
                </ul>
              )}
            </section>

            {recentItems.length > 0 && (
              <section aria-label="最近の記録" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 font-bold">最近の記録<span className="ml-2 text-xs font-bold text-[var(--dim)]">今日より前</span></h2>
                <ul className="divide-y divide-[var(--border)]">
                  {recentItems.map((item) =>
                    item.kind === "record" ? (
                      <li key={`r-${item.record.id}`}><RecordRow record={item.record} showDate onEdit={editRecord} /></li>
                    ) : (
                      <li key={`u-${item.urge.id}`}><UrgeRow urge={item.urge} showDate onEdit={editUrge} /></li>
                    ),
                  )}
                </ul>
              </section>
            )}
          </>
        )}

        {tab === "calendar" && query.data && mode !== null && (
          <section aria-label="カレンダー" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <button type="button" aria-label="前の月" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-bold" onClick={() => moveMonth(-1)}>
                ‹
              </button>
              <h2 className="text-lg font-bold">
                {monthCursor.y}年{monthCursor.m + 1}月
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="rounded-full bg-[var(--surface-soft)] px-4 py-2.5 text-sm font-bold"
                  onClick={() => {
                    setMonthCursor({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
                    setSelected(today);
                  }}
                >
                  今日
                </button>
                <button type="button" aria-label="次の月" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-bold" onClick={() => moveMonth(1)}>
                  ›
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 text-center text-sm font-bold text-[var(--dim)]">
              {WEEKDAYS.map((w, i) => (
                <div key={w} className={`py-1 ${i === 0 ? "text-[var(--accent-deep)]" : i === 6 ? "text-[var(--drop)]" : ""}`}>
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((key, i) => {
                if (!key) return <div key={`blank-${i}`} aria-hidden="true" />;
                const count = byDate.get(key)?.length ?? 0;
                const urgeCount = urgesByDate.get(key)?.length ?? 0;
                const hasWeight = weightByDate.has(key);
                const isToday = key === today;
                const isSelected = key === selected;
                const isFuture = key > today;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`${fmtDate(key)}${isToday ? " 今日" : ""}${count ? ` ととのい${count}回` : ""}${urgeCount ? ` ソワソワ${urgeCount}回` : ""}${hasWeight ? " 体重記録あり" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelected(key);
                      setSheetError("");
                      setDayOpen(true);
                    }}
                    className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl text-[15px] transition active:scale-95 ${
                      isSelected
                        ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]"
                        : count > 0
                          ? "bg-[var(--surface-soft)] font-bold"
                          : isFuture
                            ? "text-[var(--dim)]"
                            : "text-[var(--text)]"
                    } ${isToday ? (isSelected ? "ring-2 ring-white ring-inset" : "ring-2 ring-[var(--accent)] ring-inset") : ""}`}
                  >
                    <span className="relative flex items-center justify-center">
                      {isToday && (
                        <span className="absolute" aria-hidden="true">
                          <CrayonCircle color={isSelected ? "#ffffff" : "#f27d9d"} size={30} />
                        </span>
                      )}
                      <span className="relative">{Number(key.slice(8))}</span>
                    </span>
                    <span className="flex h-6 items-center gap-1" aria-hidden="true">
                      {count > 0 && <CrayonHeart count={count} onAccent={isSelected} />}
                      {urgeCount > 0 && (
                        <span className="inline-flex items-center">
                          <FlameIcon size={19} onAccent={isSelected} />
                          {urgeCount >= 2 && (
                            <span className={`text-[10px] leading-none font-bold ${isSelected ? "text-white" : "text-[var(--flame-deep)]"}`}>
                              ×{urgeCount}
                            </span>
                          )}
                        </span>
                      )}
                      {hasWeight && <CrayonCircle color={isSelected ? "#ffffff" : "#4fbfa0"} size={15} />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-sm text-[var(--dim)]">日付をタップすると、そのまま記録できます。</p>
            <ul aria-label="マークの意味" className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-bold text-[var(--dim)]">
              <li className="flex items-center gap-1"><CrayonHeart count={2} onAccent={false} />ととのった日（多いほど重なる）</li>
              <li className="flex items-center gap-1"><FlameIcon size={17} />ソワソワした日</li>
              <li className="flex items-center gap-1"><CrayonCircle color="#4fbfa0" size={14} />体重記録</li>
              <li className="flex items-center gap-1"><CrayonCircle color="#f27d9d" size={16} />今日</li>
            </ul>
          </section>
        )}

        {tab === "graph" && query.data && mode !== null && (
          <>
            <section aria-label="これまでのまとめ" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
              <h2 className="font-bold">これまでのまとめ</h2>
              <p className="mt-1 text-xs text-[var(--dim)]">注記がないものは全期間の集計です。</p>
              <h3 className="mt-3 mb-1 text-sm font-bold text-[var(--accent-deep)]">ととのい</h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {[
                  ["これまで", `${stats.total} 回`],
                  ["今月（途中）", `${stats.monthCount} 回`],
                  ["平均ペース", stats.avgGap == null ? "—" : `${stats.avgGap.toFixed(1)} 日ごと`],
                  ["週あたり（28日）", `${stats.perWeek.toFixed(1)} 回`],
                  ["最長ブランク", stats.longestGap == null ? "—" : `${stats.longestGap} 日`],
                  ["前回から", stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : `${stats.sinceLast} 日`],
                  ["じぶんで", `${stats.selfCount} 回`],
                  ["あいてと", `${stats.partnerCount} 回`],
                  ["量の平均", stats.avgAmount == null ? "—" : stats.avgAmount.toFixed(1)],
                  ["気持ちよさ平均", stats.avgPleasure == null ? "—" : stats.avgPleasure.toFixed(1)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
                    <dt className="text-[var(--dim)]">{label}</dt>
                    <dd className="font-bold whitespace-nowrap">{value}</dd>
                  </div>
                ))}
              </dl>
              <h3 className="mt-4 mb-1 flex items-center gap-1.5 text-sm font-bold text-[var(--flame-deep)]">
                <FlameIcon size={16} />ソワソワ
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {[
                  ["ソワソワ記録", `${stats.urgeTotal} 回`],
                  ["度合いの平均", stats.avgUrgeLevel == null ? "—" : stats.avgUrgeLevel.toFixed(1)],
                  ["24h以内にととのった", stats.within24Rate == null ? "—" : `${Math.round(stats.within24Rate * 100)}%`],
                  [
                    "ととのうまで（中央値）",
                    stats.medianWait == null ? "—" : stats.medianWait < 24 ? `約${Math.round(stats.medianWait)}時間` : `約${(stats.medianWait / 24).toFixed(1)}日`,
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
                    <dt className="text-[var(--dim)]">{label}</dt>
                    <dd className="font-bold whitespace-nowrap">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-label="グラフ" className="mt-4 space-y-4">
              <h2 className="pt-2 text-base font-bold">リズム</h2>
              <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 font-bold">月ごとの回数</h2>
                <p className="mb-2 text-sm text-[var(--dim)]">
                  直近6か月（今月は途中まで）・ <span className="font-bold text-[var(--accent-deep)]">ピンク＝ととのい</span> ・{" "}
                  <span className="font-bold text-[var(--flame-deep)]">オレンジ＝ソワソワ</span>
                </p>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthChart} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} domain={[0, "dataMax"]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(value, name) => [`${value ?? 0}回`, name === "urgeCount" ? "ソワソワ" : "ととのい"]}
                        contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                      />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={22}>
                        {monthChart.map((entry) => (
                          <Cell key={entry.label} fill={entry.current ? "var(--accent)" : "var(--chart-soft)"} />
                        ))}
                        <LabelList dataKey="count" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} />
                      </Bar>
                      <Bar dataKey="urgeCount" radius={[8, 8, 0, 0]} maxBarSize={22}>
                        {monthChart.map((entry) => (
                          <Cell key={entry.label} fill={entry.current ? "var(--flame)" : "var(--chart-flame-soft)"} />
                        ))}
                        <LabelList dataKey="urgeCount" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
                  {monthChart.map((m) => `${m.label} ととのい${m.count}回・ソワソワ${m.urgeCount}回`).join(" ／ ")}
                </p>
              </div>

              <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 font-bold">ブランクの推移</h2>
                <p className="mb-2 text-sm text-[var(--dim)]">前回から何日空いたか（直近12回分）</p>
                {stats.gaps.length === 0 ? (
                  <p className="py-4 text-center text-sm text-[var(--dim)]">記録が2日分たまると、ここに間隔が出ます。</p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.gaps.slice(-12)} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                        <YAxis allowDecimals={false} domain={[0, "dataMax"]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(value) => [`${value ?? 0}日`, "ブランク"]}
                          contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                        />
                        <Bar dataKey="days" fill="var(--mint)" radius={[8, 8, 0, 0]} maxBarSize={28}><LabelList dataKey="days" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <h2 className="pt-2 text-base font-bold">ソワソワ</h2>
              <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 flex items-center gap-2 font-bold">
                  <FlameIcon size={20} />
                  ソワソワ度の推移
                </h2>
                <p className="mb-2 text-sm text-[var(--dim)]">直近20回分のソワソワ度（1〜5）</p>
                {urgeChart.length === 0 ? (
                  <p className="py-4 text-center text-sm text-[var(--dim)]">
                    ホームの「今ソワソワしてる」から記録すると、ここに推移が出ます。
                  </p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={urgeChart} margin={{ top: 8, right: 12, bottom: 0, left: -26 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                        <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(value) => [`Lv${value ?? ""}（${URGE_LABELS[Number(value)] ?? ""}）`, "ソワソワ度"]}
                          contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                        />
                        <Line type="monotone" dataKey="level" stroke="var(--flame)" strokeWidth={3} dot={{ r: 4, fill: "var(--flame)" }}><LabelList dataKey="level" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Line>
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 font-bold">ブランクとソワソワ度の関係</h2>
                <p className="mb-2 text-sm text-[var(--dim)]">前回ととのってから何日目のソワソワかで分けた、度合いの平均</p>
                {stats.blankVsUrge.every((b) => b.count === 0) ? (
                  <p className="py-4 text-center text-sm text-[var(--dim)]">ととのい記録のあとにソワソワを記録すると、ここに関係が出ます。</p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.blankVsUrge} margin={{ top: 8, right: 8, bottom: 0, left: -26 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(value, _name, item) => [
                            item?.payload?.count ? `平均 Lv${value}（${item.payload.count}回）` : "記録なし",
                            "ソワソワ度",
                          ]}
                          contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                        />
                        <Bar dataKey="avgLevel" fill="var(--flame)" radius={[8, 8, 0, 0]} maxBarSize={44}><LabelList dataKey="avgLevelLabel" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
                  {stats.blankVsUrge.map((b) => `${b.label}：${b.count ? `平均${b.avgLevelLabel}（${b.count}回）` : "記録なし"}`).join(" ／ ")}
                </p>
              </div>

              <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 font-bold">ソワソワから、ととのうまで</h2>
                <p className="mb-2 text-sm text-[var(--dim)]">
                  ソワソワ記録のあと、次にととのうまでの時間
                  {stats.pendingUrges > 0 && `（まだととのっていないソワソワが${stats.pendingUrges}回あります）`}
                </p>
                {stats.waitCount === 0 ? (
                  <p className="py-4 text-center text-sm text-[var(--dim)]">ソワソワのあとにととのうと、ここに待ち時間が出ます。</p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.waitBuckets} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval={0} />
                        <YAxis allowDecimals={false} domain={[0, "dataMax"]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(value) => [`${value ?? 0}回`, "回数"]}
                          contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                        />
                        <Bar dataKey="count" fill="var(--accent)" radius={[8, 8, 0, 0]} maxBarSize={40}><LabelList dataKey="count" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <h2 className="pt-2 text-base font-bold">からだ</h2>
              <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
                <h2 className="mb-1 font-bold">体重の推移</h2>
                <p className="mb-2 text-sm text-[var(--dim)]">記録した日すべて（{weightChart.length}日分）</p>
                {weightChart.length < 2 ? (
                  <p className="py-4 text-center text-sm text-[var(--dim)]">
                    {weightChart.length === 1
                      ? `最新の体重は ${weightChart[0]?.kg}kg です。もう1日分記録するとグラフになります。`
                      : "体重を記録すると、ここに推移が出ます。"}
                  </p>
                ) : (
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={weightChart} margin={{ top: 8, right: 12, bottom: 0, left: -14 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                        <YAxis
                          domain={[(dataMin: number) => Math.floor(dataMin - 1), (dataMax: number) => Math.ceil(dataMax + 1)]}
                          tick={{ fontSize: 12, fill: "var(--dim)" }}
                          axisLine={false}
                          tickLine={false}
                          unit="kg"
                        />
                        <Tooltip
                          formatter={(value) => [`${value ?? ""}kg`, "体重"]}
                          contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                        />
                        <Line type="monotone" dataKey="kg" stroke="var(--mint)" strokeWidth={3} dot={{ r: 4, fill: "var(--mint)" }}><LabelList dataKey="kg" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Line>
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>
            <p className="mt-8 text-center text-sm text-[var(--dim)]">ととまると一緒に、ゆるっとリズムを整えよう。</p>
          </>
        )}
      </main>

      {/* 下部タブ */}
      <nav aria-label="画面切り替え" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-0.5 py-3 text-xs font-bold transition ${
                tab === t.id ? "text-[var(--accent-deep)]" : "text-[var(--dim)]"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {/* トースト（打刻の確定・取り消し・詳細追加） */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className="pop-in bottom-safe-offset-24 fixed inset-x-4 z-40 mx-auto flex max-w-md items-center gap-2 rounded-full bg-[var(--text)] px-4 py-3 text-sm font-bold text-[var(--bg)] shadow-lg"
        >
          <span className="flex-1">{toast.message}</span>
          {toast.record && (
            <>
              <button
                type="button"
                className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-white"
                onClick={() => {
                  const record = toast.record;
                  setToast(null);
                  if (record) openSheet("詳細を追加", formFromRecord(record), "もう記録済みです。気が向いたところだけどうぞ。閉じても記録は残ります。");
                }}
              >
                詳細を追加
              </button>
              <button
                type="button"
                className="rounded-full px-3 py-2.5 text-sm font-bold underline"
                onClick={() => {
                  const record = toast.record;
                  setToast(null);
                  if (record) undoStamp.mutate(record.id);
                }}
              >
                取り消す
              </button>
            </>
          )}
          {toast.urge && (
            <button
              type="button"
              className="rounded-full px-3 py-2.5 text-sm font-bold underline"
              onClick={() => {
                const urge = toast.urge;
                setToast(null);
                if (urge) undoUrge.mutate(urge.id);
              }}
            >
              取り消す
            </button>
          )}
          <button type="button" aria-label="通知を閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base" onClick={() => setToast(null)}>
            ×
          </button>
        </div>
      )}

      {hidden && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[var(--bg)] px-6 text-center" role="dialog" aria-modal="true" aria-label="画面をかくしています">
          <div className="h-32 w-32">
            <Totomaru mood="sleepy" />
          </div>
          <p className="mt-5 font-bold">画面をかくしています</p>
          <p className="mt-1 text-sm text-[var(--dim)]">ととまるが見張ってるよ。</p>
          <button
            type="button"
            className="mt-6 rounded-full bg-[var(--accent)] px-8 py-3.5 font-bold text-[var(--on-accent)] shadow-sm transition active:scale-[0.98]"
            onClick={() => setHidden(false)}
          >
            表示する
          </button>
        </div>
      )}

      {settingsOpen && (
        <SettingsSheet
          mode={effectiveMode}
          hideOnOpen={hideOnOpen}
          onHideOnOpen={changeHideOnOpen}
          counts={query.data?.counts}
          resetting={resetTest.isPending}
          onMode={switchMode}
          onReset={() => resetTest.mutate()}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {dayOpen && (
        <DaySheet
          key={selected}
          date={selected}
          isToday={selected === today}
          records={byDate.get(selected) ?? []}
          urges={urgesByDate.get(selected) ?? []}
          weight={weightByDate.get(selected)}
          initialForm={blankForm(`${selected}T${selected === today ? tokyoParts(new Date()).time : "23:00"}`)}
          saving={save.isPending}
          error={sheetError}
          onSave={(f) => save.mutate(f)}
          onEdit={editRecord}
          onEditUrge={editUrge}
          onAddUrge={() =>
            openUrgeSheet({
              id: null,
              datetime: `${selected}T${selected === today ? tokyoParts(new Date()).time : "22:00"}`,
              showDatetime: true,
            })
          }
          onDeleteWeight={() => saveDayWeight.mutate({ date: selected, kg: null })}
          onClose={() => setDayOpen(false)}
        />
      )}

      {sheet && (
        <RecordSheet
          key={sheet.key}
          title={sheet.title}
          subtitle={sheet.subtitle}
          initial={sheet.form}
          saving={save.isPending}
          error={sheetError}
          onSave={(f) => save.mutate(f)}
          onDelete={sheet.form.id != null ? () => remove.mutate(sheet.form.id as number) : null}
          onClose={() => setSheet(null)}
        />
      )}

      {urgeSheet && (
        <UrgeSheet
          key={urgeSheet.key}
          initial={urgeSheet.form}
          saving={saveUrge.isPending}
          error={urgeError}
          onPick={(level, datetime) => saveUrge.mutate({ level, datetime, id: urgeSheet.form.id })}
          onDelete={urgeSheet.form.id != null ? () => removeUrge.mutate(urgeSheet.form.id as number) : null}
          onClose={() => setUrgeSheet(null)}
        />
      )}

      {weightSheetOpen && (
        <WeightSheet
          key={`${effectiveMode}-${today}`}
          date={today}
          initialKg={todayWeight ?? previousWeight?.kg ?? null}
          todayKg={todayWeight}
          previous={previousWeight}
          saving={saveTodayWeight.isPending || deleteTodayWeight.isPending}
          error={weightError}
          onSave={(kg) => saveTodayWeight.mutate(kg)}
          onDelete={todayWeight != null ? () => deleteTodayWeight.mutate() : null}
          onClose={() => setWeightSheetOpen(false)}
        />
      )}
    </div>
  );
}
