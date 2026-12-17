import type { Mood } from "../mascot/types";
import { useOtomo } from "../otomo/OtomoProvider";
import { useProfile } from "../profile/useProfile";
import type { RecordItem } from "../records/types";
import { AskTotomaru } from "./AskTotomaru";
import { Guide } from "./Guide";
import { card, secondaryButton, type Setup } from "./model";
import { questionFor, type Choice, type Preferences, type Step } from "./surveyFlow";

export function Survey({ step, setup, preferences, records, welcome, mood, onChoice, onBack, onClose, onReview }: {
  step: Step;
  setup: Setup;
  preferences: Preferences;
  records?: readonly RecordItem[];
  welcome: string;
  mood: Mood;
  onChoice: (choice: Choice) => void;
  onBack?: () => void;
  onClose: () => void;
  onReview?: () => void;
}) {
  const { items, loading, failed, reload } = useOtomo();
  const { pace } = useProfile();
  const { prompt, choices } = questionFor(step, setup, preferences, items, pace);
  return (
    <section className={card} aria-label="ととのいサポートの相談">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-bold">ととのいサポート</h2>
        <button type="button" className={secondaryButton} onClick={onClose}>閉じる</button>
      </div>
      <Guide mood={mood}>
        {welcome && <p className="mb-1 text-[var(--dim)]">{welcome}</p>}
        <p className="font-bold">{prompt}</p>
      </Guide>
      {step === "inspiration" && (loading || failed) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[var(--dim)]">
          <p role="status">{loading ? "おともを読み込んでいます…" : "おともを読み込めませんでした。"}</p>
          {failed && <button type="button" className={secondaryButton} onClick={() => void reload()}>もう一度読み込む</button>}
        </div>
      )}
      {(step === "method" || step === "inspiration") && (
        <div className="mt-3 empty:hidden">
          <AskTotomaru key={step} target={step} setup={setup} preferences={preferences} records={records}
            onApply={(patch) => onChoice({ label: "この案にする", setup: patch, mood: "happy", reply: "うん、今回のプランに入れておくね。" })}
            onLeaveBlank={() => onChoice({ label: "決めずに進む" })} />
        </div>
      )}
      <div className="mt-4 grid gap-2">
        {choices.map((choice) => (
          <button key={choice.id ?? choice.label} type="button" aria-pressed={choice.selected}
            className={"w-full rounded-2xl px-4 py-3 text-left text-sm font-bold " + (choice.selected
              ? "bg-[var(--mint-soft)] ring-2 ring-[var(--mint)]"
              : "bg-[var(--surface-soft)]")}
            onClick={() => onChoice(choice)}>
            {choice.label}
            {choice.suggestion && <span className="mt-0.5 block text-xs font-normal text-[var(--dim)]">{choice.suggestion}</span>}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {onBack && <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>}
        {onReview && <button type="button" className={secondaryButton} onClick={onReview}>プランを確認する</button>}
      </div>
    </section>
  );
}
