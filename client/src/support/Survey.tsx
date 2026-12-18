import { useState } from "react";
import type { Mood } from "../mascot/types";
import { useOtomo } from "../otomo/OtomoProvider";
import { useProfile } from "../profile/useProfile";
import type { RecordItem } from "../records/types";
import type { ShopDetails } from "../records/companion/model";
import { ShopPicker } from "../shop/ShopPicker";
import { AskTotomaru } from "./AskTotomaru";
import { Guide } from "./Guide";
import type { Timing } from "./drafts";
import { card, field, primaryButton, secondaryButton, type Setup } from "./model";
import { questionFor, type Choice, type Preferences, type Step } from "./surveyFlow";

export function Survey({ step, setup, preferences, records, timing, welcome, mood, onChoice, onShopChange, onBack, onClose, onReview }: {
  step: Step;
  setup: Setup;
  preferences: Preferences;
  records?: readonly RecordItem[];
  timing: Timing | null;
  welcome: string;
  mood: Mood;
  onChoice: (choice: Choice) => void;
  onShopChange: (details: ShopDetails) => void;
  onBack?: () => void;
  onClose: () => void;
  onReview?: () => void;
}) {
  const { items, loading, failed, reload } = useOtomo();
  const { pace } = useProfile();
  const [showAll, setShowAll] = useState(false);
  const shop = setup.shopDetails ?? null;
  const [shopEntry, setShopEntry] = useState<"choose" | "name" | undefined>(() => shop ? shop.shopId ? "choose" : "name" : undefined);
  const { prompt, choices } = questionFor(step, setup, preferences, items, pace, timing);
  const skips = choices.filter((choice) => choice.skip);
  const candidates = choices.filter((choice) => !choice.skip);
  const recent = new Map<string, number>();
  if (step === "inspiration") {
    for (const record of records ?? []) {
      if (!record.otomoId) continue;
      const at = Date.parse(record.occurredAt);
      recent.set(record.otomoId, Math.max(recent.get(record.otomoId) ?? 0, at));
    }
    const priority = (choice: Choice) => choice.selected ? Infinity : recent.get(choice.id ?? "") ?? 0;
    candidates.sort((a, b) => priority(b) - priority(a));
  }
  const compactList = step === "inspiration" && candidates.length > 3;
  const visible = compactList && !showAll ? candidates.slice(0, 3) : candidates;
  const phase = step === "mood" || step === "time" || step === "unsure" ? "過ごし方" : "プラン";
  const chooseShop = (details: ShopDetails | null) => onChoice({ label: "次へ", shopDetails: details });
  return (
    <section className={`mx-auto max-w-lg ${card}`} aria-label="ととのいサポートの相談">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-bold">ととのいサポート</h2>
        <button type="button" className={secondaryButton} onClick={onClose}>閉じる</button>
      </div>
      <p className="mb-3 text-xs text-[var(--dim)]" aria-label={`現在の段階 ${phase}`}>
        <span className={phase === "過ごし方" ? "font-bold text-[var(--text)]" : ""}>過ごし方</span>
        {" › "}<span className={phase === "プラン" ? "font-bold text-[var(--text)]" : ""}>プラン</span>{" › 確認"}
      </p>
      <Guide compact mood={mood}>
        <p className="font-bold">{prompt}</p>
        {welcome && <p className="mt-1 text-[var(--dim)]">{step === "mood" ? welcome : welcome.match(/^.*?[。！？]/)?.[0] ?? welcome}</p>}
      </Guide>
      {step === "inspiration" && (loading || failed) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[var(--dim)]">
          <p role="status">{loading ? "おともを読み込んでいます…" : "おともを読み込めませんでした。"}</p>
          {failed && <button type="button" className={secondaryButton} onClick={() => void reload()}>もう一度読み込む</button>}
        </div>
      )}
      {(step === "method" || step === "inspiration") && (
        <div className="mt-1 empty:hidden">
          <AskTotomaru key={step} target={step} setup={setup} preferences={preferences} records={records}
            onApply={(patch) => onChoice({ label: "この案にする", setup: patch, mood: "happy", reply: "うん、今回のプランに入れておくね。" })} />
        </div>
      )}
      {step === "shop" && (
        <div className="mt-3 grid gap-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={shopEntry === "choose"} className={secondaryButton}
              onClick={() => setShopEntry("choose")}>おみせを選ぶ</button>
            <button type="button" aria-pressed={shopEntry === "name"} className={secondaryButton}
              onClick={() => setShopEntry("name")}>店名を入力する</button>
            <button type="button" className={secondaryButton} onClick={() => chooseShop(null)}>まだ決めてない</button>
          </div>
          {shopEntry === "choose" && <ShopPicker value={shop} onChange={onShopChange} />}
          {shopEntry === "name" && <label className="text-sm font-bold">店名
            <input className={`mt-1 ${field}`} value={shop?.name ?? ""} maxLength={100}
              onChange={(event) => onShopChange({ name: event.target.value })} />
          </label>}
          {shop?.name?.trim() && <button type="button" className={primaryButton} onClick={() => chooseShop(shop)}>このおみせで進む</button>}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {skips.map((choice) => <button type="button" key={choice.label} className={secondaryButton}
          onClick={() => onChoice(choice)}>{choice.label}</button>)}
        {onBack && <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>}
        {onReview && <button type="button" className={secondaryButton} onClick={onReview}>プランを確認する</button>}
      </div>
      <div className="mt-3 grid gap-2">
        {visible.map((choice) => (
          <button key={choice.id ?? choice.label} type="button" aria-pressed={choice.selected}
            className={"min-h-11 w-full rounded-xl border border-[var(--border)] px-3 py-2 text-left text-sm font-bold " + (choice.selected
              ? "bg-[var(--mint-soft)] ring-2 ring-[var(--mint)]"
              : "bg-[var(--surface-soft)]")}
            onClick={() => onChoice(choice)}>
            {choice.label}
            {choice.suggestion && <span className="mt-0.5 block text-xs font-normal text-[var(--dim)]">{choice.suggestion}</span>}
          </button>
        ))}
      </div>
      {compactList && <button type="button" className="mt-1 min-h-11 text-sm font-bold underline underline-offset-4"
        aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>{showAll ? "候補をたたむ" : "すべて見る"}</button>}
    </section>
  );
}
