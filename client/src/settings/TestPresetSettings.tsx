import { useState } from "react";
import { TEST_PRESETS, type TestPresetId } from "../../../server/src/test-data/presets";

export function TestPresetSettings({ current, error, resetting, onReset }: {
  current: TestPresetId;
  error: string;
  resetting: boolean;
  onReset: (preset: TestPresetId) => void;
}) {
  const [selectedPreset, setSelectedPreset] = useState<TestPresetId>();
  const [confirming, setConfirming] = useState(false);
  const selected = selectedPreset ?? current;
  const active = TEST_PRESETS.find(({ id }) => id === current);
  const option = TEST_PRESETS.find(({ id }) => id === selected);

  return (
    <section aria-labelledby="test-preset-title" className="mt-5 rounded-3xl border border-[var(--border)] p-4" aria-busy={resetting}>
      <h3 id="test-preset-title" className="text-sm font-bold">検証シナリオ</h3>
      {active && <p className="mt-1 text-xs text-[var(--dim)]">現在のシナリオ {active.label}</p>}
      <label className="mt-3 grid gap-1 text-sm font-bold">
        試したいシナリオ
        <select className="min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3" value={selected}
          onChange={(event) => {
            const option = TEST_PRESETS.find(({ id }) => id === event.currentTarget.value);
            if (option) setSelectedPreset(option.id);
            setConfirming(false);
          }}>
          {TEST_PRESETS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {option && <p className="mt-2 text-sm text-[var(--dim)]">{option.description}</p>}
      {confirming ? (
        <div className="mt-3 rounded-2xl bg-[var(--test-bg)] p-3 text-sm text-[var(--test-text)]">
          <p className="font-bold">「{option?.label}」で検証データを作り直しますか？</p>
          <p className="mt-1">現在の検証用の記録やおとも設定を消して入れ替えます。本番の記録は保持されます。</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={resetting} onClick={() => onReset(selected)}
              className="min-h-11 rounded-full bg-[var(--test-ring)] px-4 py-2 font-bold text-[var(--on-test)] disabled:opacity-50">
              {resetting ? "入れ替え中…" : "検証データを入れ替える"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 rounded-full bg-[var(--surface)] px-4 py-2 font-bold">やめる</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)}
          className="mt-3 min-h-11 rounded-full bg-[var(--test-bg)] px-4 py-2 text-sm font-bold text-[var(--test-text)]">
          {selected === current ? "このシナリオをリセット" : "このシナリオを使う"}
        </button>
      )}
      {confirming && error && <p role="alert" className="mt-2 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
    </section>
  );
}
