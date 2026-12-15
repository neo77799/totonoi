import { useState } from "react";
import { useOtomo } from "../otomo/OtomoProvider";
import { Guide } from "../support/Guide";
import { field, primaryButton, secondaryButton } from "../support/model";

const atmospheres = [
  { label: "ゆったり", line: "ゆっくり準備しよっか。" },
  { label: "気分を変えて", line: "今日は少し気分を変えてみよっか。" },
  { label: "いつもの感じ", line: "今日も、自分のペースでね。" },
] as const;

export function WarmPreparation({ initialOtomo, onBack, onReady }: {
  initialOtomo?: string | null;
  onBack: () => void;
  onReady: (otomo: string | null) => void;
}) {
  const { items, loading, failed, reload } = useOtomo();
  const [otomo, setOtomo] = useState(initialOtomo ?? "");
  const [atmosphere, setAtmosphere] = useState(0);
  const options = items.filter((item) => !item.hidden);
  const selected = options.find((item) => item.id === otomo);
  const voice = atmospheres[atmosphere]?.line;

  return (
    <div className="space-y-4">
      <Guide mood="happy">
        {selected ? `今日は「${selected.name}」だね。` : "今の気分に合うおともがあれば、選んでね。"}{voice}
      </Guide>
      <label className="block text-sm font-bold">
        おとも
        <select className={"mt-1 " + field} value={selected?.id ?? ""} onChange={(event) => setOtomo(event.target.value)}>
          <option value="">決めずに進む</option>
          {options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {loading && <p role="status" className="text-sm text-[var(--dim)]">おともを読み込んでいます…</p>}
      {failed && <button type="button" className={secondaryButton} onClick={() => void reload()}>おともを読み込み直す</button>}
      <fieldset>
        <legend className="mb-2 text-sm font-bold">今日の雰囲気</legend>
        <div className="flex flex-wrap gap-2">
          {atmospheres.map(({ label }, index) => (
            <button key={label} type="button" aria-pressed={atmosphere === index} onClick={() => setAtmosphere(index)}
              className={secondaryButton + " aria-pressed:ring-2 aria-pressed:ring-[var(--accent)]"}>{label}</button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} onClick={() => onReady(selected?.id ?? null)}>準備できた</button>
        <button type="button" className={secondaryButton} onClick={onBack}>相談結果に戻る</button>
      </div>
    </div>
  );
}
