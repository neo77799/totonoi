export const OTOMO_REACTIONS = ["audio", "illustration", "manga", "photo_3d", "video", "game", "text", "imagination", "custom"] as const;
export type OtomoReaction = (typeof OTOMO_REACTIONS)[number];

export type OtomoItem = {
  id: string;
  name: string;
  reaction: OtomoReaction;
  hidden: boolean;
};

export const DEFAULT_OTOMO: readonly OtomoItem[] = [
  { id: "preset-audio", name: "えち音声", reaction: "audio", hidden: false },
  { id: "preset-illustration", name: "えちイラスト", reaction: "illustration", hidden: false },
  { id: "preset-comic", name: "えち漫画", reaction: "manga", hidden: false },
  { id: "preset-photo", name: "えち画像（3次元）", reaction: "photo_3d", hidden: false },
  { id: "preset-video", name: "えち動画", reaction: "video", hidden: false },
  { id: "preset-game", name: "えちゲーム", reaction: "game", hidden: false },
  { id: "preset-story", name: "えち小説", reaction: "text", hidden: false },
  { id: "preset-imagination", name: "むふふな想像", reaction: "imagination", hidden: false },
  { id: "preset-other", name: "そのほか", reaction: "custom", hidden: false },
];
