export const TEST_PRESET_IDS = ["standard", "empty", "daily", "hold", "hold-soon", "timer", "history", "heavy"] as const;
export type TestPresetId = (typeof TEST_PRESET_IDS)[number];

const descriptions = {
  standard: { label: "基本のサンプル", description: "ととのい・ほてほて・体重の記録で、ホームやカレンダーを試す。" },
  empty: { label: "まっさら", description: "日々の記録がない状態から、初回のチェックインや入力を試す。" },
  daily: { label: "毎日のチェックイン", description: "今日の体重が記録済みの状態で、入力・スキップ・上書き確認を試す。" },
  hold: { label: "おあずけ中", description: "長めのおあずけ中の声かけ、カレンダーの線、失敗と取り消しを試す。" },
  "hold-soon": { label: "おあずけ終了間近", description: "約2分で期間が終わる。終了時の演出や、その後のサポートを試す。" },
  timer: { label: "タイマー停止直後", description: "クールダウンを含む計測を、ととのい記録として保存するか破棄する。" },
  history: { label: "履歴とグラフたっぷり", description: "数か月分の記録とおみせ・相談・おあずけ・計測の履歴で、検索や集計を試す。" },
  heavy: { label: "超ハードユーザー", description: "半年分の高頻度な記録で、同日の複数件表示や長期グラフ、おみせ履歴の検索を試す。" },
} satisfies Record<TestPresetId, { label: string; description: string }>;

export const TEST_PRESETS = TEST_PRESET_IDS.map((id) => ({ id, ...descriptions[id] }));
