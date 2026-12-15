export const URGE_LABELS = ["", "ほんのり", "ちょっと", "けっこう", "かなり", "MAX"];

/* 「どうやって」の選択肢は「だれと」で切り替わる（そのほかは自由入力） */
export const METHODS_SELF = ["おてて", "おもちゃ", "ゆめの中で"];
export const METHODS_PARTNER = ["なかよし", "おてて", "おくち"];
export const ALL_METHODS = [...METHODS_SELF, ...METHODS_PARTNER.filter((m) => !METHODS_SELF.includes(m))];
export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
