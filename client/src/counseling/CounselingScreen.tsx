import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { Mode } from "../records/types";
import { Guide } from "../support/Guide";
import { card, formatSupportDate, primaryButton, secondaryButton } from "../support/model";
import { CounselingHistory } from "./CounselingHistory";
import { counselingAnswerLabel, counselingQuestions, counselingReply, emptyCounselingAnswers } from "./questions";
import { counselingQueryKey, useCounseling, type CounselingAnswers, type CounselingEntry } from "./useCounseling";

type Page = { kind: "question"; index: number; fromReview?: boolean } | { kind: "review" };
type Draft = { id: string; answers: CounselingAnswers; recordedAt?: number };
const firstPage: Page = { kind: "question", index: 0 };
const newDraft = (): Draft => ({ id: crypto.randomUUID(), answers: emptyCounselingAnswers });

export function CounselingScreen({ mode, onClose, onOpenRest, onSupport }: {
  mode: Mode;
  onClose: () => void;
  onOpenRest: () => void;
  onSupport: () => void;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState<Page>(firstPage);
  const [draft, setDraft] = useState(newDraft);
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const operationInFlight = useRef(false);
  const history = useCounseling(mode, showHistory);
  const key = counselingQueryKey(mode);
  const editing = draft.recordedAt !== undefined;
  const question = page.kind === "question" ? counselingQuestions[page.index] : undefined;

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
    if (page.fromReview || page.index + 1 === counselingQuestions.length) setPage({ kind: "review" });
    else setPage({ kind: "question", index: page.index + 1 });
  };

  function editEntry({ id, recordedAt, mood, sleep, fatigue, condition, urge }: CounselingEntry) {
    setError("");
    setNotice("");
    setDraft({ id, recordedAt, answers: { mood, sleep, fatigue, condition, urge } });
    setPage({ kind: "review" });
    setShowHistory(false);
  }

  function showSavedHistory(message: string) {
    setNotice(message);
    setDraft(newDraft());
    setPage(firstPage);
    setShowHistory(true);
  }

  async function saveDraft() {
    if (operationInFlight.current) return;
    operationInFlight.current = true;
    setError("");
    try {
      await save.mutateAsync(draft);
      showSavedHistory(editing ? "今日のようすを更新しました。" : "今日のようすを保存しました。");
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
      if (editing && draft.id === entry.id) {
        setDraft(newDraft());
        setPage(firstPage);
      }
      setNotice("今日のようすを削除しました。");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "削除できませんでした。もう一度試してください。");
      return false;
    } finally {
      operationInFlight.current = false;
    }
  }

  return (
    <section className={card + " space-y-4"} aria-labelledby="counseling-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="counseling-title" ref={heading} tabIndex={-1} className="text-lg font-bold">
          {showHistory ? "今日のようすの履歴" : question ? "今日のようす" : editing ? "今日のようすを訂正" : "今日のようすを確認"}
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
      ) : (
        <>
          {draft.recordedAt !== undefined ? <p className="text-sm text-[var(--dim)]">{formatSupportDate(draft.recordedAt)}</p>
            : <Guide mood="normal">{counselingReply(draft.answers)}</Guide>}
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
          <button type="button" className={primaryButton + " w-full"} disabled={busy} onClick={() => { void saveDraft(); }}>
            {editing ? "訂正を保存" : "今日のようすを保存"}
          </button>
          <div className="flex flex-wrap gap-2">
            {editing ? (
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => showSavedHistory("")}>訂正をやめる</button>
            ) : (
              <>
                <button type="button" className={secondaryButton} disabled={busy} onClick={onOpenRest}>少し休む</button>
                <button type="button" className={secondaryButton} disabled={busy} onClick={onSupport}>ととのいサポートへ進む</button>
                <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>保存せず閉じる</button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
