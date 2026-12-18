import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { hasCounselingContent, isCounselingSelectionField, type CounselingTopic } from "../../../server/src/counseling/selection";
import { api } from "../api";
import type { Mode } from "../records/types";
import { Guide } from "../support/Guide";
import { primaryButton, secondaryButton } from "../support/model";
import { supportQueryKey, useClock } from "../support/useSupport";
import { commonLine, counselingContent, varied, type CounselingChoice, type VoiceLine } from "./content";
import { emptyCounselingAnswers } from "./questions";
import { CounselingMemo, RecordAnswers } from "./RecordAnswers";
import { counselingRatingKey, readCounselingResult, smallStepLine, type CounselingHandoff, type CounselingVote } from "./recommendation";
import { useCounselingMutations, type CounselingDraft } from "./useCounseling";
import { WarmPreparation } from "./WarmPreparation";

export type CounselingLinks = {
  onOpenRest: (onComplete: () => void) => void;
  onSupport: (handoff: CounselingHandoff) => void;
  onOpenHold: () => void;
  onOpenRecordHistory: () => void;
};

type Frame = {
  at: string;
  votes: readonly CounselingVote[];
  reply?: VoiceLine;
  resultOnly?: boolean;
};

function contents(votes: readonly CounselingVote[]) {
  const answers = { ...emptyCounselingAnswers };
  const selections: Record<string, string> = {};
  let recheckedUrge: number | undefined;
  for (const { questionId, field, choice } of votes) {
    const key = counselingRatingKey(field);
    if (field === "after_rest_urge") recheckedUrge = Number(choice.id) || recheckedUrge;
    else if (key) answers[key] = Number(choice.id) || null;
    else if (!questionId.startsWith("R") && isCounselingSelectionField(field) && choice.id !== "skip" && choice.id !== "basic") {
      selections[questionId] = choice.id;
    }
  }
  return { answers, selections, recheckedUrge };
}

export function CounselingSession({ mode, topic, visit, activeHold, links, onClose }: {
  mode: Mode;
  topic: CounselingTopic;
  visit: number;
  activeHold: boolean;
  links: CounselingLinks;
  onClose: () => void;
}) {
  const [frame, setFrame] = useState<Frame>({ at: counselingContent.topics[topic].start, votes: [] });
  const [trail, setTrail] = useState<Frame[]>([]);
  const [id] = useState(() => crypto.randomUUID());
  const [memo, setMemo] = useState("");
  const [rested, setRested] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [warmOtomo, setWarmOtomo] = useState<string | null>(null);
  const [verifiedHold, setVerifiedHold] = useState<{ deadline: number | null; offset: number }>();
  const [reviewOnly, setReviewOnly] = useState(false);
  const [error, setError] = useState("");
  const [checkingHold, setCheckingHold] = useState(false);
  const queryClient = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const operation = useRef(false);
  const { save } = useCounselingMutations(mode);
  const busy = save.isPending || checkingHold;
  const { at, votes } = frame;
  const { answers, selections, recheckedUrge } = contents(votes);
  const draft: CounselingDraft = { id, topic, answers, selections, memo };
  const holdNow = useClock(verifiedHold?.offset ?? 0, verifiedHold?.deadline != null);
  const hold = verifiedHold ? verifiedHold.deadline != null && verifiedHold.deadline > holdNow : activeHold;
  const resultId = at === "AFTER_SAVE" ? "AFTER_SAVE" : at === "END" ? "CLOSE"
    : reviewOnly ? "LISTEN" : readCounselingResult(votes, answers, hold, rested);
  const result = counselingContent.results[resultId];
  const stepped = resultId === "SMALL_STEP" ? smallStepLine(votes) : undefined;
  const resultLine = stepped ? commonLine(stepped, visit) : varied(result?.lines ?? [], visit);
  const question = counselingContent.questions[at];
  const confirmSave = at === "R02";

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [at]);
  useEffect(() => { setVerifiedHold(undefined); }, [activeHold]);

  function go(next: string, updated = votes, reply?: VoiceLine, resultOnly = false) {
    if (next === "H01") {
      const auto = counselingContent.questions.H01?.choices.find(({ id }) => id === "auto");
      const paths = auto?.next.split(" / ") ?? [];
      next = (hold ? paths[0] : paths[1]) ?? "H01";
    }
    setError("");
    setTrail((previous) => [...previous, frame]);
    setFrame({ at: next, votes: updated, reply, resultOnly });
  }

  function back() {
    const previous = trail.at(-1);
    if (!previous) { onClose(); return; }
    setError("");
    setTrail((frames) => frames.slice(0, -1));
    setFrame(previous);
  }

  function choose(choice: CounselingChoice) {
    if (!question) return;
    setReviewOnly(false);
    const next = frame.resultOnly && choice.next === "R01" ? "RESULT" : choice.next;
    go(next, [...votes, { questionId: at, field: question.field, choice }],
      choice.mood ? { text: choice.reply, mood: choice.mood } : undefined,
      next === "U04" && at === "U06");
  }

  async function saveDraft() {
    if (operation.current || !hasCounselingContent(answers, selections, memo)) return;
    operation.current = true;
    setError("");
    try {
      await save.mutateAsync(draft);
      go("AFTER_SAVE");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存できませんでした。もう一度試してください。");
    } finally {
      operation.current = false;
    }
  }

  async function verifyHold(next: (active: boolean) => void) {
    if (operation.current) return;
    operation.current = true;
    setCheckingHold(true);
    setError("");
    try {
      const status = await api.listSupport({ dataset: mode });
      const deadline = status.holds.find((hold) => hold.status === "active" && hold.deadline > status.serverNow)?.deadline ?? null;
      const offset = status.serverNow - Date.now();
      setVerifiedHold({ deadline, offset });
      queryClient.setQueryData(supportQueryKey(mode), { ...status, offset });
      next(deadline !== null);
    } catch {
      setError("おあずけの状態を確認できませんでした。もう一度試してください。");
    } finally {
      setCheckingHold(false);
      operation.current = false;
    }
  }

  function useResult() {
    if (at === "AFTER_SAVE" || !result) { onClose(); return; }
    switch (result.next) {
      case "REST_UI":
        links.onOpenRest(() => { setPrepared(false); setRested(true); go("U05"); });
        break;
      case "WARM_UI":
        go("WARM_UI");
        break;
      case "U04":
        go("U04", votes, undefined, true);
        break;
      case "HOLD_UI":
        void verifyHold(links.onOpenHold);
        break;
      case "HISTORY_UI":
        links.onOpenRecordHistory();
        break;
      case "SUPPORT_UI":
        void verifyHold((active) => {
          if (active || !resultLine) return;
          links.onSupport({
            recommendation: { reason: resultLine.text, mood: resultLine.mood, preferences: { pace: "short", minutes: 10 } },
            urge: recheckedUrge ?? answers.urge, otomoId: warmOtomo,
          });
        });
        break;
      case "R02":
        go("R02");
        break;
      default:
        onClose();
    }
  }

  const prompt = question ? varied(question.prompts, visit + trail.length) : undefined;
  const preparedLine = prepared && (at === "U05" || at === "U06")
    ? commonLine(at === "U05" ? "WARM_RECHECK" : "WARM_INTENT", visit) : undefined;
  const shownPrompt = preparedLine ?? (question && prompt ? { text: prompt, mood: question.mood } : undefined);
  const choiceButtons = question?.choices.filter((choice) => choice.id !== "auto") ?? [];
  const canGoBack = !["AFTER_SAVE", "END", "WARM_UI", "R02", "R03"].includes(at);
  const reply = at === "AFTER_SAVE" ? undefined : frame.reply;
  const conversation = (line: VoiceLine, title?: string) => (
    <Guide mood={question ? reply?.mood ?? line.mood : line.mood}>
      {reply && <p className="mb-1 text-[var(--dim)]">{reply.text}</p>}
      {title && <p className="font-bold">{title}</p>}
      <p className={question ? "font-bold" : undefined}>{line.text}</p>
    </Guide>
  );

  return (
    <div className="space-y-4">
      <h3 ref={heading} tabIndex={-1} className="font-bold outline-none">
        {confirmSave ? "今日のようすを確認" : at === "R03" ? "ひとことを添える" : at === "WARM_UI" ? "気分をあたためる"
          : at === "U05" ? "今のほてほて度" : at === "AFTER_SAVE" ? "保存しました" : counselingContent.topics[topic].label}
      </h3>
      {error && <p role="alert" className="text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
      {at === "WARM_UI" ? (
        <WarmPreparation initialOtomo={warmOtomo} onBack={back}
          onReady={(otomo) => { setWarmOtomo(otomo); setPrepared(true); go("U05"); }} />
      ) : confirmSave ? (
        <>
          {shownPrompt && conversation(shownPrompt)}
          <RecordAnswers draft={draft} />
          <div className="flex flex-wrap gap-2">
            {choiceButtons.map(({ id, label }) => (
              <button key={id} type="button" disabled={busy || id === "save" && !hasCounselingContent(answers, selections, memo)}
                className={id === "save" ? primaryButton : secondaryButton} onClick={() => {
                  if (id === "save") void saveDraft();
                  else if (id === "note") go("R03");
                  else if (id === "finish") go("END");
                  else { setReviewOnly(true); go("RESULT"); }
                }}>{label}</button>
            ))}
            <button type="button" className={secondaryButton} disabled={busy} onClick={back}>前へ戻る</button>
          </div>
        </>
      ) : at === "R03" ? (
        <>
          {shownPrompt && conversation(shownPrompt)}
          <CounselingMemo value={memo} onChange={setMemo} />
          <div className="flex flex-wrap gap-2">
            {choiceButtons.map(({ id, label }) => (
              <button key={id} type="button" className={id === "apply" ? primaryButton : secondaryButton} onClick={() => {
                if (id === "skip") setMemo("");
                back();
              }}>{label}</button>
            ))}
          </div>
        </>
      ) : question ? (
        <>
          {shownPrompt && conversation(shownPrompt)}
          <div className="grid gap-2" role="group" aria-label={shownPrompt?.text}>
            {choiceButtons.map((choice) => (
              <button key={choice.id} type="button" className={secondaryButton + " text-left"} onClick={() => choose(choice)}>{choice.label}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          {resultLine && conversation(resultLine, result?.label)}
          {resultId === "LISTEN" && <RecordAnswers draft={draft} />}
          {recheckedUrge !== undefined && result?.next === "SUPPORT_UI" && (
            <p className="text-sm text-[var(--dim)]">今のほてほて度 {recheckedUrge} をプランに使います。</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButton} disabled={busy} onClick={useResult}>{result?.button ?? "相談メニューに戻る"}</button>
            {at === "RESULT" && !["RECORD", "SMALL_STEP", "NEUTRAL", "CLOSE"].includes(resultId) && (
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => go("R02")}>今日のようすに残す</button>
            )}
          </div>
        </>
      )}
      {canGoBack && <button type="button" className={secondaryButton} disabled={busy} onClick={back}>
        {trail.length ? "前へ戻る" : "相談メニューに戻る"}
      </button>}
    </div>
  );
}
