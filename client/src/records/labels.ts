import { INSPIRATIONS } from "../../../server/src/record-inspiration";

export { INSPIRATIONS };
export const INSPIRATION_LABELS = {
  video: "動画",
  image: "画像",
  comic: "漫画・イラスト",
  text: "文章",
  audio: "音声",
  imagination: "想像",
  other: "その他",
} satisfies Record<(typeof INSPIRATIONS)[number], string>;

export const URGE_LABELS = ["", "ほぼなし", "ちょっと", "けっこう", "かなり", "MAX"];

/* 「どうやって」の選択肢は「だれと」で切り替わる（そのほかは自由入力） */
export const METHODS_SELF = ["おてて", "おもちゃ", "ゆめの中で"];
export const METHODS_PARTNER = ["なかよし", "おてて", "おくち"];
export const ALL_METHODS = [...METHODS_SELF, ...METHODS_PARTNER.filter((m) => !METHODS_SELF.includes(m))];
export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
