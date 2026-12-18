import type { RecordItem } from "../records/types";
import { useOtomo } from "../otomo/OtomoProvider";
import { currentOtomo } from "../otomo/model";
import { AskTotomaru } from "./AskTotomaru";
import type { Dialogue } from "./dialogue";
import { timingLabels, type Timing } from "./drafts";
import { Guide } from "./Guide";
import { card, field, primaryButton, secondaryButton, setupSummary, type Setup } from "./model";
import { PlanAnswers } from "./PlanAnswers";
import { SupportConfirm } from "./SupportConfirm";
import { paceLabels, type Preferences, type Step } from "./surveyFlow";

export function PlanReview({
  setup, preferences, planId, records, guidance, holdCountdown, paused, pending, timing,
  busy, naming, planName, deleting, error, reviewStep, applySuggestion, onResume,
  onNamePlan, onPlanName, onSavePlan, onCancelDelete, onDeletePlan, onAskDelete, onStartSession, onBack,
}: {
  setup: Setup;
  preferences: Preferences;
  planId?: string;
  records?: readonly RecordItem[];
  guidance?: Dialogue;
  holdCountdown: string;
  paused: boolean;
  pending: boolean;
  timing: Timing | null;
  busy: boolean;
  naming: boolean;
  planName: string;
  deleting: boolean;
  error: string;
  reviewStep: (step: Step) => void;
  applySuggestion: (patch: Partial<Setup>) => void;
  onResume: () => void;
  onNamePlan: () => void;
  onPlanName: (value: string) => void;
  onSavePlan: () => void;
  onCancelDelete: () => void;
  onDeletePlan: () => void;
  onAskDelete: () => void;
  onStartSession: () => void;
  onBack: () => void;
}) {
  const { items } = useOtomo();
  const otomo = currentOtomo(setup, items);
  const summary = setupSummary(otomo ? { ...setup, otomoLabel: otomo.name } : setup).replaceAll(" × ", "・");
  const pace = [preferences.pace && paceLabels[preferences.pace], preferences.minutes && `${preferences.minutes}分くらい`]
    .filter(Boolean).join("・");
  const levels = [setup.energy != null && `カチカチ度 ${setup.energy}`, setup.urge != null && `ほてほて度 ${setup.urge}`]
    .filter(Boolean).join("・");
  const needsTiming = setup.partner === "partner" && !timing;
  const manualTiming = setup.partner === "partner" && (timing === "estimate" || timing === "none");
  const startLabel = paused ? "相談を再開" : needsTiming ? "時間の残し方を選ぶ"
    : timing === "estimate" && manualTiming ? "あとで記録" : manualTiming ? "記録へ進む" : "計測をはじめる";
  const line = guidance?.text.match(/^.*?[。！？]/)?.[0] || guidance?.text || "準備ができたら始めようか。";

  return (
    <section className={`mx-auto max-w-lg ${card}`}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">今回のプラン</h2>
        <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>
      </header>
      <Guide compact mood={guidance?.mood}>{line}</Guide>
      <div className="my-3 grid gap-1 border-y border-[var(--border)] py-3 text-sm">
        {setup.planName && <p className="text-[var(--dim)]">{setup.planName}</p>}
        <p className="break-words text-base font-bold">{summary || "気軽にはじめる"}</p>
        {setup.partner === "partner" && setup.companionKind === "shop" && setup.shopDetails?.name && (
          <p className="break-words">{setup.shopDetails.name}</p>
        )}
        {pace && <p>{pace}</p>}
        {levels && <p className="text-[var(--dim)]">{levels}</p>}
      </div>
      {setup.partner === "partner" && timing && (
        <button type="button" className="mb-2 min-h-11 text-left text-sm font-bold underline underline-offset-4"
          onClick={() => reviewStep("timing")}>今回の時間の記録 · {timingLabels[timing]}</button>
      )}
      {holdCountdown && <p className="mb-2 text-sm" role="status">おあずけはあと{holdCountdown}。期間中は準備だけできるよ。</p>}
      {pending && !manualTiming && <p className="mb-2 text-sm">先に前の計測を確認してください。</p>}
      <button type="button" className={`w-full ${primaryButton}`}
        disabled={busy || (!paused && !needsTiming && (!!holdCountdown || (pending && !manualTiming)))}
        onClick={paused ? onResume : needsTiming ? () => reviewStep(setup.companionKind === "shop" && !setup.shopDetails ? "shop" : "timing") : onStartSession}>
        {startLabel}
      </button>
      <div className="mt-3 flex flex-wrap gap-x-3">
        <button type="button" className="min-h-11 text-sm font-bold underline underline-offset-4" onClick={onNamePlan}>
          プランを保存
        </button>
        {planId && <button type="button" className="min-h-11 text-sm text-[var(--dim)] underline underline-offset-4" onClick={onAskDelete}>
          プランを削除
        </button>}
      </div>
      {naming && (
        <form className="mb-3 grid gap-2 border-y border-[var(--border)] py-3" onSubmit={(event) => { event.preventDefault(); onSavePlan(); }}>
          <label className="text-sm font-bold">
            プラン名
            <input autoFocus className={`mt-1 ${field}`} value={planName} maxLength={60} onChange={(event) => onPlanName(event.target.value)} />
          </label>
          <button type="submit" className={secondaryButton} disabled={busy || !planName.trim()}>保存する</button>
        </form>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">プランを編集</summary>
        <PlanAnswers setup={setup} preferences={preferences} onEdit={reviewStep} />
        <AskTotomaru target="review" setup={setup} preferences={preferences} records={records} disabled={busy} onApply={applySuggestion} />
      </details>
      {planId && deleting && (
        <SupportConfirm title={`「${setup.planName}」を削除しますか？`} label="プランを削除"
          error={error} busy={busy} onCancel={onCancelDelete} onConfirm={onDeletePlan}>
          過去の記録と計測は残ります。
        </SupportConfirm>
      )}
    </section>
  );
}
