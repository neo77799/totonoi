import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { jstCalendarDay } from "../../../server/src/daily/day";
import { fmtShortDate } from "../records/dates";
import { URGE_LABELS } from "../records/labels";
import { Guide } from "../support/Guide";
import { field, primaryButton, secondaryButton } from "../support/model";
import { DAILY_INTENTIONS, intentionAnswers, intentionLabels, parseWeight, type DailyAnswers, type DailyIntention } from "./model";

export type { DailyAnswers } from "./model";

type Step = "intention" | "urge" | "weight" | "weightEntry" | "review";
type WeightInput = { date: string; kg: number };
type WeightConsent = WeightInput & { expectedKg: number };

const questions = {
  intention: "今日はととのう予定ある？",
  urge: "今のほてほて度はどのくらい？",
  weight: "今日は体重を測った？",
  weightEntry: "測った日の体重を教えてね。",
  review: "答えた分を残しておく？",
} satisfies Record<Step, string>;

const stepNumbers = { intention: 1, urge: 2, weight: 3, weightEntry: 3, review: 3 } satisfies Record<Step, number>;
const urgeLevels = [1, 2, 3, 4, 5];

export function DailyPrompt({
  consultationDate, weightsByDate, busy, error, onSubmit, onSkip, onClose, onHide, getNow = Date.now, visible = true,
}: {
  consultationDate: string;
  weightsByDate: ReadonlyMap<string, number>;
  busy: boolean;
  error: string;
  onSubmit: (answers: DailyAnswers) => void;
  onSkip: () => void;
  onClose: () => void;
  onHide: () => void;
  getNow?: () => number;
  visible?: boolean;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const prompt = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>("intention");
  const [intention, setIntention] = useState<DailyIntention>();
  const [urge, setUrge] = useState<DailyAnswers["urge"]>();
  const [measurementDate, setMeasurementDate] = useState<string>();
  const [weightText, setWeightText] = useState("");
  const [weight, setWeight] = useState<WeightInput>();
  const [consent, setConsent] = useState<WeightConsent>();
  const [weightError, setWeightError] = useState("");

  const date = step === "weightEntry" && measurementDate ? measurementDate : jstCalendarDay(getNow());
  const existingKg = weightsByDate.get(date);
  const replacedKg = weight ? weightsByDate.get(weight.date) ?? null : null;
  const needsConsent = weight != null && replacedKg != null && weight.kg !== replacedKg;
  const hasConsent = !needsConsent || (consent?.date === weight.date && consent.kg === weight.kg && consent.expectedKg === replacedKg);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!visible || !element) return;
    if (!element.open) {
      if (element.showModal) element.showModal();
      else element.open = true;
    }
    return () => {
      if (element.close && element.open) element.close();
    };
  }, [visible]);

  useEffect(() => {
    if (visible) prompt.current?.focus();
  }, [step, visible]);

  useEffect(() => {
    if (error.startsWith("体重の記録が変わりました")) setConsent(undefined);
  }, [error]);

  const answerIntention = (answer?: DailyIntention) => {
    setIntention(answer);
    setStep("urge");
  };

  const answerUrge = (level?: number) => {
    setUrge(level == null ? undefined : { level, occurredAt: new Date(getNow()).toISOString() });
    setStep("weight");
  };

  const enterWeight = () => {
    const currentDate = jstCalendarDay(getNow());
    if (measurementDate !== currentDate) setWeightText("");
    setMeasurementDate(currentDate);
    setWeightError("");
    setStep("weightEntry");
  };

  const skipWeight = () => {
    setWeight(undefined);
    setConsent(undefined);
    setWeightError("");
    setStep("review");
  };

  const confirmWeight = () => {
    const kg = parseWeight(weightText);
    if (kg == null || !measurementDate) {
      setWeightError("20〜300kgの範囲で入力してください。");
      return;
    }
    setWeight({ kg, date: measurementDate });
    setConsent(undefined);
    setStep("review");
  };

  const goBack = () => {
    const previous = {
      intention: "intention", urge: "intention", weight: "urge", weightEntry: "weight", review: weight ? "weightEntry" : "weight",
    } satisfies Record<Step, Step>;
    setWeightError("");
    setStep(previous[step]);
  };

  const save = () => {
    if (busy || !hasConsent) return;
    onSubmit({ intention, urge, weight: weight ? { ...weight, expectedKg: replacedKg } : undefined });
  };

  if (!visible) return null;

  return (
    <dialog ref={dialog} aria-labelledby={title} aria-modal="true"
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] bg-[var(--surface)] p-0 text-[var(--text)] backdrop:bg-black/35 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-[28px]"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[var(--dim)]">{fmtShortDate(consultationDate)}の相談</p>
            <h2 id={title} className="text-lg font-bold">ととまると、今日のこと</h2>
          </div>
          <button type="button" className={secondaryButton} onClick={onHide}>画面をかくす</button>
        </header>
        <Guide mood={step === "review" ? "happy" : "normal"}>
          <p className="text-xs text-[var(--dim)]" aria-label={step === "review" ? "最終確認" : `質問 ${stepNumbers[step]} / 3`}>
            {step === "review" ? "確認" : `${stepNumbers[step]} / 3`}
          </p>
          <h3 ref={prompt} tabIndex={-1} className="font-bold outline-none">{questions[step]}</h3>
        </Guide>
        <div className="mt-4 grid gap-2">
          {step === "intention" && (
            <>
              {DAILY_INTENTIONS.map((option) => (
                <button type="button" className={secondaryButton} key={option} aria-pressed={intention === option}
                  disabled={busy} onClick={() => answerIntention(option)}>{intentionAnswers[option]}</button>
              ))}
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => answerIntention()}>答えずに進む</button>
            </>
          )}
          {step === "urge" && (
            <>
              <div className="grid grid-cols-5 gap-1" role="group" aria-label="今のほてほて度">
                {urgeLevels.map((level) => (
                  <button type="button" key={level} aria-label={`ほてほて度 ${level}（${URGE_LABELS[level]}）`}
                    aria-pressed={urge?.level === level} disabled={busy} onClick={() => answerUrge(level)}
                    className="min-h-14 min-w-0 rounded-2xl bg-[var(--surface-soft)] px-1 py-2 text-center font-bold aria-pressed:bg-[var(--mint-soft)]">
                    <span className="block text-lg">{level}</span>
                    <span className="block break-words text-[11px] text-[var(--dim)]">{URGE_LABELS[level]}</span>
                  </button>
                ))}
              </div>
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => answerUrge()}>答えずに進む</button>
            </>
          )}
          {(step === "weight" || step === "weightEntry") && (
            <>
              <p className="text-sm text-[var(--dim)]">
                測定日 {fmtShortDate(date)}
                {existingKg != null && <span className="ml-2 font-bold">記録済み {existingKg} kg</span>}
              </p>
              {step === "weight" ? (
                <>
                  <button type="button" className={primaryButton} disabled={busy} onClick={enterWeight}>測った</button>
                  <button type="button" className={secondaryButton} disabled={busy} onClick={skipWeight}>測ってない</button>
                </>
              ) : (
                <>
                  <label className="grid gap-1 text-sm font-bold">
                    体重（kg）
                    <input className={field} type="number" inputMode="decimal" min={20} max={300} step={0.1}
                      placeholder="例：68.0" value={weightText} disabled={busy}
                      onChange={(event) => { setWeightText(event.currentTarget.value); setWeightError(""); }} />
                  </label>
                  {weightError && <p role="alert" className="text-sm font-bold text-[var(--accent-deep)]">{weightError}</p>}
                  <button type="button" className={primaryButton} disabled={busy} onClick={confirmWeight}>確認へ進む</button>
                </>
              )}
              <button type="button" className={secondaryButton} disabled={busy} onClick={skipWeight}>答えずに進む</button>
            </>
          )}
          {step === "review" && (
            <>
              <dl className="grid gap-2 rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-x-4"><dt>今日の予定</dt><dd className="font-bold">{intention ? intentionLabels[intention] : "未回答"}</dd></div>
                <div className="flex flex-wrap justify-between gap-x-4"><dt>ほてほて度</dt><dd className="font-bold">{urge ? `Lv${urge.level}` : "未回答"}</dd></div>
                <div className="flex flex-wrap justify-between gap-x-4"><dt>体重</dt><dd className="font-bold">{weight ? `${fmtShortDate(weight.date)} ${weight.kg} kg` : "入力なし"}</dd></div>
              </dl>
              {needsConsent && (
                <label className="flex items-start gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm font-bold">
                  <input className="mt-1 size-4 shrink-0" type="checkbox" checked={hasConsent} disabled={busy}
                    onChange={(event) => setConsent(event.currentTarget.checked ? { ...weight, expectedKg: replacedKg } : undefined)} />
                  <span>{fmtShortDate(weight.date)}の体重を {replacedKg} kg から {weight.kg} kg に置き換える</span>
                </label>
              )}
              <button type="button" className={primaryButton} disabled={busy || !hasConsent} onClick={save}>
                {busy ? "処理中…" : "保存"}
              </button>
            </>
          )}
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
        <footer className="mt-3 flex flex-wrap justify-between gap-2">
          {step !== "intention" && <button type="button" className={secondaryButton} disabled={busy} onClick={goBack}>戻る</button>}
          <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>閉じる</button>
          <button type="button" className={`ml-auto min-h-11 rounded-full px-3 text-sm font-bold text-[var(--dim)] underline disabled:opacity-50`}
            disabled={busy} onClick={onSkip}>今日はスキップ</button>
        </footer>
      </div>
    </dialog>
  );
}
