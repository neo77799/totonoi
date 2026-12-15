import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { URGE_LABELS } from "../records/labels";
import type { Mode } from "../records/types";
import { Guide } from "../support/Guide";
import { card, formatSupportDate, primaryButton, secondaryButton } from "../support/model";
import { CounselingHistory } from "./CounselingHistory";
import { counselingAnswerLabel, counselingQuestions, emptyCounselingAnswers } from "./questions";
import { counselingIntents, recommendCounseling, type CounselingHandoff, type CounselingIntent } from "./recommendation";
import { counselingQueryKey, useCounseling, type CounselingAnswers, type CounselingEntry } from "./useCounseling";
import { WarmPreparation } from "./WarmPreparation";

type Page = { kind: "question"; index: number; fromReview?: boolean } | { kind: "intent" | "review" | "warm" | "recheck" };
type Draft = { id: string; answers: CounselingAnswers; recordedAt?: number };
const firstPage: Page = { kind: "question", index: 0 };
const newDraft = (): Draft => ({ id: crypto.randomUUID(), answers: emptyCounselingAnswers });

export function CounselingScreen({ mode, onClose, onOpenRest, onSupport, resumeLabel, onResume }: {
  mode: Mode;
  onClose: () => void;
  onOpenRest: (onComplete: () => void) => void;
  onSupport: (handoff: CounselingHandoff) => void;
  resumeLabel?: string;
  onResume: () => void;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState<Page>(firstPage);
  const [draft, setDraft] = useState(newDraft);
  const [editing, setEditing] = useState(false);
  const [savedAnswers, setSavedAnswers] = useState<CounselingAnswers>();
  const [intent, setIntent] = useState<CounselingIntent | null>(null);
  const [recheckedUrge, setRecheckedUrge] = useState<number>();
  const [warmOtomo, setWarmOtomo] = useState<string | null>();
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const operationInFlight = useRef(false);
  const history = useCounseling(mode, showHistory);
  const key = counselingQueryKey(mode);
  const question = page.kind === "question" ? counselingQuestions[page.index] : undefined;
  const recommendation = recommendCounseling(draft.answers, intent);
  const alreadySaved = savedAnswers === draft.answers;
  const allowWarm = intent === "warm";

  useEffect(() => { heading.current?.focus(); }, [page, showHistory]);

  const save = useMutation({
    mutationFn: (current: Draft) => (current.recordedAt === undefined ? api.addCounseling : api.updateCounseling)({
      dataset: mode, id: current.id, answers: current.answers,
    }),
    onSuccess: async ({ entry }) => {
      queryClient.setQueryData<CounselingEntry[]>(key, (entries) => entries && [
        entry,
        ...entries.filter(({ id }) => id !== entry.id),
      ].sort((a, b) => b.recordedAt - a.recordedAt || b.id.localeCompare(a.id)));
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteCounseling({ dataset: mode, id }),
    onSuccess: async (_data, removedId) => {
      queryClient.setQueryData<CounselingEntry[]>(key, (entries) => entries?.filter(({ id }) => id !== removedId));
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const busy = save.isPending || remove.isPending;

  const answer = (value: number | null) => {
    if (page.kind !== "question" || !question) return;
    setDraft({ ...draft, answers: { ...draft.answers, [question.key]: value } });
    if (page.fromReview) setPage({ kind: "review" });
    else if (page.index + 1 === counselingQuestions.length) setPage({ kind: "intent" });
    else setPage({ kind: "question", index: page.index + 1 });
  };

  function editEntry({ id, recordedAt, mood, sleep, fatigue, condition, urge }: CounselingEntry) {
    setError("");
    setNotice("");
    setDraft({ id, recordedAt, answers: { mood, sleep, fatigue, condition, urge } });
    setEditing(true);
    setSavedAnswers(undefined);
    setPage({ kind: "review" });
    setShowHistory(false);
  }

  function showSavedHistory(message: string) {
    setNotice(message);
    setDraft(newDraft());
    setEditing(false);
    setSavedAnswers(undefined);
    setIntent(null);
    setRecheckedUrge(undefined);
    setWarmOtomo(undefined);
    setPage(firstPage);
    setShowHistory(true);
  }

  async function saveDraft() {
    if (operationInFlight.current) return;
    operationInFlight.current = true;
    setError("");
    try {
      const { entry } = await save.mutateAsync(draft);
      if (editing) showSavedHistory("今日のようすを更新しました。");
      else {
        setDraft({ ...draft, recordedAt: entry.recordedAt });
        setSavedAnswers(draft.answers);
        setNotice("今日のようすを保存しました。");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存できませんでした。もう一度試してください。");
    } finally {
      operationInFlight.current = false;
    }
  }

  async function deleteEntry(entry: CounselingEntry) {
    if (operationInFlight.current) return false;
    operationInFlight.current = true;
    setError("");
    setNotice("");
    try {
      await remove.mutateAsync(entry.id);
      if (draft.id === entry.id) showSavedHistory("");
      setNotice("今日のようすを削除しました。");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "削除できませんでした。もう一度試してください。");
      return false;
    } finally {
      operationInFlight.current = false;
    }
  }

  function chooseIntent(value: CounselingIntent | null) {
    setIntent(value);
    setPage({ kind: "review" });
  }

  function openPlan() {
    onSupport({ recommendation, urge: recheckedUrge ?? draft.answers.urge, rechecked: recheckedUrge != null, otomoId: warmOtomo });
  }

  return (
    <section className={card + " space-y-4"} aria-labelledby="counseling-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="counseling-title" ref={heading} tabIndex={-1} className="text-lg font-bold">
          {showHistory ? "今日のようすの履歴" : page.kind === "warm" ? "気分をあたためる"
            : page.kind === "recheck" ? "今のほてほて度" : editing ? "今日のようすを訂正"
              : page.kind === "review" ? "今日のようすを確認" : "今日のようす"}
        </h2>
        <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>おたのしみに戻る</button>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
      {showHistory ? (
        <>
          {notice && <p role="status" className="text-sm font-bold">{notice}</p>}
          <button type="button" className={primaryButton} disabled={busy} onClick={() => { setNotice(""); setError(""); setShowHistory(false); }}>
            {editing ? "訂正に戻る" : "ととまると話す"}
          </button>
          <CounselingHistory entries={history.data ?? []} loading={history.isPending} failed={history.isError} busy={busy}
            onRetry={() => { void history.refetch(); }} onEdit={editEntry} onDelete={deleteEntry} />
        </>
      ) : question && page.kind === "question" ? (
        <>
          <Guide mood="happy">
            <p className="font-bold">{question.prompt}</p>
            <p className="text-xs text-[var(--dim)]">質問 {page.index + 1} / {counselingQuestions.length}</p>
          </Guide>
          <div role="group" aria-label={question.label} className="grid gap-2">
            {question.labels.map((label, index) => (
              <button type="button" key={label} aria-pressed={draft.answers[question.key] === index + 1}
                className={secondaryButton + " text-left aria-pressed:ring-2 aria-pressed:ring-[var(--accent)]"}
                onClick={() => answer(index + 1)}>{label}</button>
            ))}
            <button type="button" className={secondaryButton + " text-left"} onClick={() => answer(null)}>答えずに進む</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(page.fromReview || page.index > 0) && <button type="button" className={secondaryButton}
              onClick={() => setPage(page.fromReview ? { kind: "review" } : { kind: "question", index: page.index - 1 })}>前へ戻る</button>}
            <button type="button" className={secondaryButton} onClick={() => { setError(""); setShowHistory(true); }}>履歴を見る</button>
          </div>
        </>
      ) : page.kind === "intent" ? (
        <>
          <Guide mood="happy">今日はどう過ごしたい？</Guide>
          <div className="grid gap-2">
            {counselingIntents.map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={intent === value} className={secondaryButton + " text-left"}
                onClick={() => chooseIntent(value)}>{label}</button>
            ))}
            <button type="button" className={secondaryButton + " text-left"} onClick={() => chooseIntent(null)}>答えずに進む</button>
          </div>
          <button type="button" className={secondaryButton} onClick={() => setPage({ kind: "question", index: counselingQuestions.length - 1 })}>前へ戻る</button>
        </>
      ) : page.kind === "warm" ? (
        <WarmPreparation initialOtomo={warmOtomo} onBack={() => setPage({ kind: "review" })}
          onReady={(otomo) => { setWarmOtomo(otomo); setPage({ kind: "recheck" }); }} />
      ) : page.kind === "recheck" ? (
        <>
          <Guide mood="happy">今はどのくらい？</Guide>
          <div className="grid gap-2" role="group" aria-label="今のほてほて度">
            {URGE_LABELS.slice(1, 6).map((label, index) => (
              <button type="button" key={label} className={secondaryButton + " text-left"} onClick={() => {
                setRecheckedUrge(index + 1);
                setPage({ kind: "review" });
              }}>{index + 1}　{label}</button>
            ))}
            <button type="button" className={secondaryButton} onClick={() => {
              setRecheckedUrge(undefined);
              setPage({ kind: "review" });
            }}>答えずに相談結果へ戻る</button>
          </div>
        </>
      ) : (
        <>
          {draft.recordedAt != null && <p className="text-sm text-[var(--dim)]">{formatSupportDate(draft.recordedAt)}</p>}
          {!editing && (
            <>
              <Guide mood={recommendation.action === "rest" ? "normal" : "happy"}>
                <p className="font-bold">今日の提案 · {recommendation.label}</p>
                <p>{recommendation.reason}</p>
              </Guide>
              <div className="grid gap-2">
                <button type="button" disabled={busy} onClick={() => onOpenRest(() => setPage({ kind: "recheck" }))}
                  className={recommendation.action === "rest" ? primaryButton : secondaryButton}>1分だけ休む</button>
                {allowWarm && <button type="button" disabled={busy} onClick={() => setPage({ kind: "warm" })}
                  className={recommendation.action === "warm" ? primaryButton : secondaryButton}>気分をあたためる</button>}
                {resumeLabel ? <button type="button" disabled={busy} className={secondaryButton} onClick={onResume}>{resumeLabel}</button>
                  : <button type="button" disabled={busy} onClick={openPlan}
                    className={recommendation.action === "plan" ? primaryButton : secondaryButton}>この提案でプランを確認する</button>}
                <button type="button" disabled={busy} onClick={onClose}
                  className={recommendation.action === "close" ? primaryButton : secondaryButton}>今日はここまで</button>
              </div>
              {recheckedUrge != null && <p className="text-sm text-[var(--dim)]">今のほてほて度 {recheckedUrge} · 今回のプランに使います</p>}
              <button type="button" className={secondaryButton} onClick={() => setPage({ kind: "intent" })}>今日の希望を変える</button>
              {notice && <p role="status" className="text-sm font-bold">{notice}</p>}
            </>
          )}
          <dl className="grid gap-2">
            {counselingQuestions.map((question, index) => (
              <div key={question.key} className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] px-3 py-2">
                <div className="min-w-0">
                  <dt className="text-xs text-[var(--dim)]">{question.label}</dt>
                  <dd className="break-words text-sm font-bold">{counselingAnswerLabel(question, draft.answers[question.key])}</dd>
                </div>
                <button type="button" className={secondaryButton + " shrink-0"} aria-label={`${question.label}を直す`} disabled={busy}
                  onClick={() => { setError(""); setPage({ kind: "question", index, fromReview: true }); }}>直す</button>
              </div>
            ))}
          </dl>
          {!alreadySaved && <button type="button" className={secondaryButton + " w-full"} disabled={busy} onClick={() => { void saveDraft(); }}>
            {editing || draft.recordedAt != null ? "訂正を保存" : "今日のようすを保存"}
          </button>}
          <div className="flex flex-wrap gap-2">
            {editing ? (
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => showSavedHistory("")}>訂正をやめる</button>
            ) : <button type="button" className={secondaryButton} disabled={busy} onClick={() => setShowHistory(true)}>履歴を見る</button>}
          </div>
        </>
      )}
    </section>
  );
}
