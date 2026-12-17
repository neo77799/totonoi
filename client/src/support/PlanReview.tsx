import type { CounselingHandoff } from "../counseling/recommendation";
import type { RecordItem } from "../records/types";
import { AskTotomaru } from "./AskTotomaru";
import type { checkIn } from "./checkIn";
import type { Dialogue } from "./dialogue";
import { Guide } from "./Guide";
import { card, field, primaryButton, secondaryButton, type Setup } from "./model";
import { PlanAnswers } from "./PlanAnswers";
import type { Preferences, Step } from "./surveyFlow";

export function PlanReview({
  setup, preferences, planId, records, counselingInput, greeting, reviewGuidance, reviewReply, active, holdCountdown,
  holdGuidance, paused, pending, busy, naming, planName, deleting, reviewStep, applySuggestion,
  onNamePlan, onPlanName, onSavePlan, onCancelDelete, onDeletePlan, onAskDelete, onStartSession, onBack,
}: {
  setup: Setup;
  preferences: Preferences;
  planId?: string;
  records?: readonly RecordItem[];
  counselingInput?: Pick<CounselingHandoff, "urge" | "rechecked">;
  greeting?: ReturnType<typeof checkIn>;
  reviewGuidance?: Dialogue;
  reviewReply?: Dialogue;
  active: boolean;
  holdCountdown: string;
  holdGuidance?: Dialogue;
  paused: boolean;
  pending: boolean;
  busy: boolean;
  naming: boolean;
  planName: string;
  deleting: boolean;
  reviewStep: (step: Step, single?: boolean) => void;
  applySuggestion: (patch: Partial<Setup>) => void;
  onNamePlan: () => void;
  onPlanName: (value: string) => void;
  onSavePlan: () => void;
  onCancelDelete: () => void;
  onDeletePlan: () => void;
  onAskDelete: () => void;
  onStartSession: () => void;
  onBack: () => void;
}) {
  return (
    <section className={card}>
      <Guide mood={active ? holdGuidance?.mood : paused ? "normal" : reviewReply?.mood || reviewGuidance?.mood || greeting?.mood || "happy"}>
        {active ? <p className="mb-1">おあずけはあと{holdCountdown}。{holdGuidance && " " + holdGuidance.text}</p>
          : <>
              {planId && greeting?.text && <p className="mb-1">{greeting.text}</p>}
              {(reviewGuidance || reviewReply?.text) && <p className="mb-1">{[reviewReply?.text, reviewGuidance?.text].filter(Boolean).join(" ")}</p>}
            </>}
        <p className="font-bold">{active ? "今日はプランだけ準備しておこうか。"
          : paused ? "ひと息ついて、準備できたらまた教えてね。" : "今日のプラン、こんな感じだね。じゃあ、始めようか〜"}</p>
      </Guide>
      <div className="my-4">
        {setup.planName && <h2 className="text-lg font-bold">{setup.planName}</h2>}
        {counselingInput && (
          <p className="mb-2 text-sm text-[var(--dim)]">
            相談をもとに今回のプランに仮設定しました。
            {setup.urge != null && setup.urge === counselingInput.urge && ` ほてほて度は${counselingInput.rechecked ? "休憩・準備のあとの" : "相談時の"}回答です。`}
          </p>
        )}
        <PlanAnswers setup={setup} preferences={preferences} onEdit={reviewStep} />
        <div className="mt-3 empty:hidden">
          <AskTotomaru target="review" setup={setup} preferences={preferences} records={records}
            disabled={busy} onApply={applySuggestion} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondaryButton}
          onClick={() => reviewStep("mood", false)}>答え直す</button>
        {planId && (
          <button type="button" className={secondaryButton}
            onClick={() => reviewStep("energy", false)}>いまの状態を入力</button>
        )}
        <button type="button" className={secondaryButton}
          onClick={onNamePlan}>このプランを保存</button>
      </div>
      {naming && (
        <div className="mt-4 grid gap-2">
          <label className="text-sm font-bold">
            プラン名
            <input className={"mt-1 " + field} value={planName} maxLength={60} onChange={(event) => onPlanName(event.target.value)} />
          </label>
          <button type="button" className={secondaryButton} disabled={busy || !planName.trim()}
            onClick={onSavePlan}>プランを保存する</button>
        </div>
      )}
      {pending && <p className="mt-4 text-sm font-bold">先に前の計測を確認してください。</p>}
      {planId && deleting && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <p className="w-full text-sm">保存したプランを削除しますか？ 過去の計測は残ります。</p>
          <button type="button" className={secondaryButton} onClick={onCancelDelete}>やめる</button>
          <button type="button" className={primaryButton} disabled={busy}
            onClick={onDeletePlan}>
            プランを削除する
          </button>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {paused && <button type="button" className={primaryButton} onClick={() => reviewStep("mood", false)}>相談を再開する</button>}
        {!paused && !active && <button type="button" className={primaryButton} disabled={busy || pending}
          onClick={onStartSession}>スタート</button>}
        <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>
        {planId && !deleting && <button type="button" className="text-sm text-[var(--dim)] underline" onClick={onAskDelete}>プランを削除</button>}
      </div>
    </section>
  );
}
