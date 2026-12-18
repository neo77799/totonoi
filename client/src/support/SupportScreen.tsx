import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { allowsOtomo } from "../../../server/src/record-companion";
import { api } from "../api";
import { CounselingScreen } from "../counseling/CounselingScreen";
import type { CounselingHandoff } from "../counseling/recommendation";
import { currentOtomo, otomoLabel } from "../otomo/model";
import { useOtomo } from "../otomo/OtomoProvider";
import type { Mode, RecordItem } from "../records/types";
import type { ShopDetails } from "../records/companion/model";
import { localInputValue, toOccurredAt } from "../records/dates";
import { parseEstimatedMinutes } from "../records/estimatedMinutes";
import { ShopBook } from "../shop/ShopBook";
import { checkIn, visitHistory } from "./checkIn";
import { entranceDialogue, otomoDialogue, pickDialogue, praiseDialogue, reviewScene, type Dialogue } from "./dialogue";
import { recordDraft, useSupportDrafts, type RecordDraft, type Timing, type UntimedDraft } from "./drafts";
import { HoldPanel } from "./HoldPanel";
import {
  card, emptySetup, primaryButton, remaining, secondaryButton, setupSummary, setupWithApplicableOtomo,
  type Setup, type SupportData,
} from "./model";
import { PlanReview } from "./PlanReview";
import { SaveError } from "./SaveError";
import { SupportConfirm } from "./SupportConfirm";
import { SupportEntrance } from "./SupportEntrance";
import { SessionPanel, type SessionCommand, type SessionSave } from "./SessionPanel";
import { Survey } from "./Survey";
import { emptyPreferences, followingStep, type Choice, type Step, type SurveyOrigin, type Turn } from "./surveyFlow";
import { SupportHistory } from "./SupportHistory";
import type { ConfirmHoldImpact } from "./useHoldConfirmation";
import { useClock } from "./useSupport";
import { UntimedRecord } from "./UntimedRecord";

type View = "home" | "hold" | "plans" | "survey" | "review" | "quickTimer" | "session" | "counseling" | "untimed" | "shops";

export function SupportScreen({ mode, data, records, offset, entry, invalidate, confirm, onHoldStarted, onOpenRest, onNewShopRecord, onEditShopRecord, onReturnHome }: {
  mode: Mode;
  data: SupportData;
  records?: readonly RecordItem[];
  entry?: "hold" | "timer";
  offset: number;
  invalidate: () => Promise<void>;
  confirm: ConfirmHoldImpact;
  onHoldStarted: () => void;
  onOpenRest: (onComplete: () => void) => void;
  onNewShopRecord: (details: ShopDetails) => void;
  onEditShopRecord: (record: RecordItem) => void;
  onReturnHome: () => void;
}) {
  const { items: otomoItems } = useOtomo();
  const pending = data.sessions.find((session) => session.state !== "saved");
  const [view, setView] = useState<View>(() => {
    if (entry === "hold") return "hold";
    if (entry === "timer") return pending ? "session" : "quickTimer";
    return "home";
  });
  const [fromHomeTimer, setFromHomeTimer] = useState(entry === "timer");
  const now = useClock(offset, data.holds.some((hold) => hold.status === "active") || view === "hold" || view === "session" || view === "untimed");
  const active = data.holds.find((hold) => hold.status === "active" && hold.deadline > now);
  const [drafts, setDrafts] = useSupportDrafts(mode);
  const pausedSurvey = drafts.survey;
  const [surveyId, setSurveyId] = useState<string>();
  const [timing, setTiming] = useState<Timing | null>(null);
  const [replaceSurvey, setReplaceSurvey] = useState<(() => void) | null>(null);
  const [replaceUntimed, setReplaceUntimed] = useState(false);
  const [entrance, setEntrance] = useState(() => entranceDialogue(records, Date.now() + offset, active?.deadline));
  const [setup, setSetup] = useState<Setup>(emptySetup);
  const [planId, setPlanId] = useState<string>();
  const [turn, setTurn] = useState<Turn>({ step: "mood", text: "", mood: "normal" });
  const [trail, setTrail] = useState<Turn[]>([]);
  const [surveyOrigin, setSurveyOrigin] = useState<SurveyOrigin>("new");
  const [preferences, setPreferences] = useState(emptyPreferences);
  const [reviewReply, setReviewReply] = useState<Dialogue>();
  const [reviewGuidance, setReviewGuidance] = useState<Dialogue>();
  const [paused, setPaused] = useState(false);
  const [resumed, setResumed] = useState(entry === "timer" && !!pending);
  const [planName, setPlanName] = useState("");
  const [naming, setNaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [planSaveId, setPlanSaveId] = useState<string>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Dialogue>();
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const focusArea = useRef<HTMLDivElement>(null);
  const holdCountdown = active ? remaining(active.deadline - now) : "";

  useLayoutEffect(() => {
    if (!surveyId || (view !== "survey" && view !== "review")) return;
    setDrafts((previous) => ({
      ...previous, survey: {
        id: surveyId, setup, preferences, planId, view, turn, trail, origin: surveyOrigin, timing, paused,
      },
    }));
  }, [surveyId, setup, preferences, planId, view, turn, trail, surveyOrigin, timing, paused, setDrafts]);

  useEffect(() => {
    const id = drafts.stopped?.id;
    if (id && !data.sessions.some((session) => session.id === id && session.state === "stopped")) {
      setDrafts((previous) => previous.stopped?.id === id ? { ...previous, stopped: undefined } : previous);
    }
  }, [data.sessions, drafts.stopped, setDrafts]);

  useEffect(() => {
    if (view !== "home") focusArea.current?.focus();
  }, [view, turn.step]);

  async function run(job: () => Promise<unknown>, next?: () => void) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await job();
      // A committed write still succeeded if refreshing the view fails.
      await invalidate().catch(() => {});
      next?.();
    } catch (error) {
      await invalidate().catch(() => {});
      setError(error instanceof Error ? error.message : "操作を保存できませんでした。");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function clearSurvey() {
    if (surveyId) setDrafts((previous) => previous.survey?.id === surveyId ? { ...previous, survey: undefined } : previous);
    setSurveyId(undefined);
  }

  function move(to: View) {
    if (to !== "quickTimer" && to !== "session") setFromHomeTimer(false);
    if (to === "home") setEntrance(entranceDialogue(records, Date.now() + offset, active?.deadline));
    setError("");
    setNotice(undefined);
    setView(to);
  }

  function edit(initialSetup: Setup, id?: string, handoff?: CounselingHandoff) {
    const enteredAt = Date.now() + offset;
    const visit = checkIn(records, enteredAt);
    const { count, days } = visitHistory(records ?? [], enteredAt);
    const setup = setupWithApplicableOtomo(initialSetup);
    const selectedOtomo = currentOtomo(setup, otomoItems);
    setSetup(selectedOtomo ? { ...setup, otomoLabel: selectedOtomo.name } : setup);
    setPlanId(id);
    setPlanSaveId(undefined);
    setSurveyId(id ? undefined : crypto.randomUUID());
    setTiming(null);
    setPlanName(setup.planName ?? "");
    setNaming(false);
    setDeleting(false);
    setPreferences(handoff?.recommendation.preferences ?? emptyPreferences);
    setReviewReply(handoff && { text: handoff.recommendation.reason, mood: "normal" });
    setReviewGuidance(handoff ? undefined : id ? pickDialogue(selectedOtomo?.hidden ? "reviewHiddenOtomo" : "reviewSavedPlan", { days })
      : pickDialogue(reviewScene(count, days), { days }));
    setPaused(false);
    setTurn({ step: "mood", text: visit.text, mood: visit.mood });
    setTrail([]);
    setSurveyOrigin("new");
    move(id || handoff ? "review" : "survey");
  }

  function newSurvey(handoff?: CounselingHandoff) {
    const start = () => edit(handoff ? {
      ...emptySetup, urge: handoff.urge, otomoId: handoff.otomoId ?? null,
    } : emptySetup, undefined, handoff);
    if (pausedSurvey) setReplaceSurvey(() => start);
    else start();
  }

  function resumeSurvey() {
    if (!pausedSurvey) return;
    setReviewReply(undefined);
    setReviewGuidance(undefined);
    setSetup(setupWithApplicableOtomo(pausedSurvey.setup));
    setPreferences(pausedSurvey.preferences);
    setPlanId(pausedSurvey.planId);
    setPlanName(pausedSurvey.setup.planName ?? "");
    setPlanSaveId(undefined);
    setTiming(pausedSurvey.timing);
    setTurn(pausedSurvey.turn);
    setTrail(pausedSurvey.trail);
    setSurveyOrigin(pausedSurvey.origin);
    setSurveyId(pausedSurvey.id);
    setPaused(pausedSurvey.paused);
    setNaming(false);
    setDeleting(false);
    move(pausedSurvey.view);
  }

  function openSupport() {
    if (pending) {
      setResumed(true);
      move("session");
    } else move("plans");
  }

  function openCounselingPlan(handoff: CounselingHandoff) {
    if (pending) { openSupport(); return; }
    newSurvey(handoff);
  }

  function reviewStep(step: Step) {
    if (!surveyId && !pausedSurvey) setSurveyId(crypto.randomUUID());
    setReviewReply(undefined);
    setTrail([]);
    setSurveyOrigin("single");
    setTurn({ step, text: "", mood: "normal" });
    move("survey");
  }

  function review(reply?: Dialogue, waiting = false) {
    setReviewReply(reply);
    setPaused(waiting);
    if (planId && !waiting) setReviewGuidance(pickDialogue("reviewEditedPlan"));
    move("review");
  }

  function answerSurvey(choice: Choice) {
    const priorPartner = setup.partner;
    const updated = setupWithApplicableOtomo({ ...setup, ...choice.setup });
    if (choice.shopDetails !== undefined) updated.shopDetails = choice.shopDetails;
    if (updated.partner !== "partner" || updated.companionKind !== "shop") updated.shopDetails = null;
    if (priorPartner !== updated.partner) setTiming(null);
    if (choice.timing) setTiming(choice.timing);
    const fallback = { text: choice.reply ?? "", mood: choice.mood ?? "normal" } as const;
    setSetup(updated);
    setPreferences({ ...preferences, ...choice.preferences });

    if (choice.next === "home") {
      setPaused(false);
      clearSurvey();
      move("home");
      setNotice(fallback);
      return;
    }
    if (choice.next === "pause") {
      review(fallback, true);
      return;
    }
    const next = choice.next ?? followingStep(turn.step, updated);
    const keepAsking = (turn.step === "mood" && (next === "time" || next === "unsure")) || turn.step === "unsure"
      || (turn.step === "partner" && next === "companion")
      || ((turn.step === "companion" || turn.step === "shop") && updated.partner === "partner");
    const otomoOnly = turn.step === "inspiration" && trail.at(-1)?.step === "unsure";
    const otomo = currentOtomo(updated, otomoItems);
    const otomoReply = allowsOtomo(updated.partner) && (turn.step === "inspiration" || next === "energy")
      ? otomoDialogue(otomo?.reaction, otomo?.name ?? otomoLabel(updated)) : undefined;
    if (next === "review" || otomoOnly || (surveyOrigin === "single" && !keepAsking)) {
      const acknowledgement = otomoReply?.text.match(/^.*?[。！？]/)?.[0];
      review(acknowledgement && !/カチカチ|ほてほて/.test(acknowledgement)
        ? { ...otomoReply!, text: acknowledgement } : fallback);
      return;
    }
    const reply = next === "partner" ? pickDialogue(records?.length === 0 ? "surveyPartnerFirst" : "surveyPartner")
      : next === "method" ? pickDialogue(updated.partner === "self" ? "surveySelf" : "surveyWithPartner")
      : next === "inspiration" && turn.step === "method" ? pickDialogue("surveyOtomo")
      : next === "energy" ? otomoReply
      : next === "urge" ? pickDialogue(updated.energy == null ? "surveyUrgeSkipped" : "surveyUrge")
      : undefined;
    setTrail([...trail, turn]);
    setTurn({ step: next, ...(reply ?? fallback) });
  }

  function sessionCommand(command: SessionCommand) {
    if (!pending) return;
    void run(() => api.changeSupportSession({ dataset: mode, id: pending.id, command }),
      command === "discard" ? () => {
        clearStoppedDraft(pending.id);
        move("plans");
      } : undefined);
  }

  function clearStoppedDraft(id: string) {
    setDrafts((previous) => previous.stopped?.id === id ? { ...previous, stopped: undefined } : previous);
  }

  function updateStoppedDraft(id: string, initial: RecordDraft, patch: Partial<RecordDraft>) {
    setDrafts((previous) => ({
      ...previous, stopped: {
        id, record: { ...(previous.stopped?.id === id ? previous.stopped.record : initial), ...patch },
      },
    }));
  }

  function applySuggestion(patch: Partial<Setup>) {
    const updated = setupWithApplicableOtomo({ ...setup, ...patch });
    setSetup(updated);
    setReviewReply({ text: "うん、今回のプランに入れておくね。", mood: "happy" });
    focusArea.current?.focus();
  }

  function saveSession(save: SessionSave) {
    if (!pending) return;
    let completed = false;
    void run(async () => {
      const approval = await confirm({
        dataset: mode,
        occurredAt: save.occurredAt ?? new Date(pending.stoppedAt ?? now).toISOString(),
      });
      if (approval == null) return;
      await api.saveSupportSession({ ...save, dataset: mode, id: pending.id, holdToken: approval.token });
      completed = true;
    }, () => {
      if (!completed) return;
      clearStoppedDraft(pending.id);
      move("home");
      const savedLine = pickDialogue("recordSaved");
      const praise = praiseDialogue(save.amount, save.pleasure);
      setNotice({
        mood: praise?.mood ?? savedLine?.mood ?? "happy",
        text: [savedLine?.text, praise?.text].filter(Boolean).join(" "),
      });
    });
  }

  function namePlan() {
    if (!naming) setPlanName(setup.planName ?? setupSummary(setup));
    setNaming(true);
  }

  function savePlan() {
    const id = planId ?? planSaveId ?? crypto.randomUUID();
    setPlanSaveId(id);
    const name = planName.trim();
    if (!name) return;
    const { partner, companionKind, method, inspiration, otomoId } = setup;
    void run(() => api.saveSupportPlan({ dataset: mode, id, name, setup: { partner, companionKind, method, inspiration, otomoId } }),
      () => {
        clearSurvey();
        move("plans");
        setNotice({ text: "プランを保存したよ。", mood: "happy" });
      });
  }

  function deletePlan() {
    if (!planId) return;
    void run(() => api.deleteSupportPlan({ dataset: mode, id: planId }), () => {
      if (pausedSurvey?.planId === planId) setDrafts((previous) => ({ ...previous, survey: undefined }));
      clearSurvey();
      move("plans");
      setNotice({ text: "プランを削除したよ。", mood: "normal" });
    });
  }

  function startSession(chosenSetup = setup) {
    const id = crypto.randomUUID();
    void run(() => api.startSupportSession({ dataset: mode, id, setup: chosenSetup }), () => {
      clearSurvey();
      setResumed(false);
      move("session");
    });
  }

  function createUntimed() {
    if (timing !== "estimate" && timing !== "none") return;
    const draft: UntimedDraft = {
      id: crypto.randomUUID(), setup, timing, startedAt: Date.now() + offset,
      record: recordDraft(setup, setup.shopDetails ?? null),
    };
    setDrafts((previous) => ({ ...previous, untimed: draft }));
    clearSurvey();
    setReplaceUntimed(false);
    move(timing === "estimate" ? "plans" : "untimed");
    if (timing === "estimate") setNotice({ text: "「記録の続き」から、あとで入力できるよ。", mood: "normal" });
  }

  function confirmSetup() {
    if (setup.partner === "partner" && (timing === "estimate" || timing === "none")) {
      if (drafts.untimed) setReplaceUntimed(true);
      else createUntimed();
      return;
    }
    startSession();
  }

  function updateUntimed(id: string, patch: Partial<RecordDraft>) {
    setDrafts((previous) => previous.untimed?.id === id
      ? { ...previous, untimed: { ...previous.untimed, record: { ...previous.untimed.record, ...patch } } }
      : previous);
  }

  function clearUntimed(id: string) {
    setDrafts((previous) => previous.untimed?.id === id ? { ...previous, untimed: undefined } : previous);
  }

  function saveUntimed(draft: UntimedDraft) {
    const { record, setup } = draft;
    let completed = false;
    void run(async () => {
      const datetime = record.datetime ?? localInputValue(new Date(draft.startedAt));
      const occurredAt = toOccurredAt(datetime);
      if (Date.parse(occurredAt) > Date.now() + offset) throw new Error("実際にととのってから記録してね。");
      const estimatedMinutes = draft.timing === "estimate" ? parseEstimatedMinutes(record.estimatedMinutes) : null;
      const approval = await confirm({ dataset: mode, occurredAt });
      if (approval == null) return;
      await api.addRecord({
        dataset: mode, occurredAt, estimatedMinutes, requestKey: draft.id, holdToken: approval.token,
        amount: record.amount, pleasure: record.pleasure, memo: record.memo.trim() || null,
        partner: record.partner, companionKind: record.partner === "partner" ? record.companionKind ?? null : null,
        shopDetails: record.partner === "partner" && record.companionKind === "shop" ? record.shopDetails : null,
        method: record.partner === setup.partner ? setup.method : null,
        inspiration: allowsOtomo(record.partner) ? setup.inspiration : null,
        otomoId: allowsOtomo(record.partner) ? setup.otomoId : null,
      });
      completed = true;
    }, () => {
      if (!completed) return;
      clearUntimed(draft.id);
      move("plans");
      setNotice(praiseDialogue(record.amount, record.pleasure) ?? { text: "記録を残したよ。", mood: "happy" });
    });
  }

  const initialStopped = pending ? recordDraft(pending.setup, pending.setup.shopDetails ?? null) : undefined;
  const stopped = pending && drafts.stopped?.id === pending.id ? drafts.stopped.record : initialStopped;
  const untimed = drafts.untimed;
  const resumeButtons = (
    <>
      {pending && <button type="button" className={secondaryButton} onClick={openSupport}>
        {pending.state === "running" ? "進行中の計測" : "停止済みの計測"}
      </button>}
      {pausedSurvey && <button type="button" className={secondaryButton} onClick={resumeSurvey}>相談の続き</button>}
      {untimed && <button type="button" className={secondaryButton} onClick={() => move("untimed")}>記録の続き</button>}
    </>
  );

  return (
    <div ref={focusArea} tabIndex={-1} className="mt-4 space-y-4 outline-none" aria-label="おたのしみ">
      {error && <SaveError message={error} />}
      {notice?.text && view !== "home" && <div role="status" className="mx-auto max-w-lg text-sm font-bold">{notice.text}</div>}

      {view === "home" && (
        <>
          <div className="flex flex-wrap gap-2 empty:hidden">{resumeButtons}</div>
          <SupportEntrance greeting={entrance} notice={notice} onHold={() => move("hold")} onSupport={() => move("plans")} onCounseling={() => move("counseling")}
            onShops={() => move("shops")}
            holdStatus={active ? `進行中 · あと${remaining(active.deadline - now)}` : "休む期間を決める"}
            supportStatus="ととまると決める・プランを選ぶ" />
          <SupportHistory data={data} now={now} />
        </>
      )}

      {view === "counseling" && (
        <CounselingScreen mode={mode} onClose={() => move("home")} onOpenRest={onOpenRest} onSupport={openCounselingPlan}
          resumeLabel={pending?.state === "running" ? "進行中の計測に戻る" : pending ? "保存前の計測に戻る"
            : pausedSurvey ? "準備中のプランに戻る" : undefined} onResume={pending ? openSupport : resumeSurvey} />
      )}

      {view === "hold" && (
        <>
          <button type="button" className={secondaryButton} onClick={() => move("home")}>おたのしみに戻る</button>
          <HoldPanel active={active} now={now} busy={busy} running={pending?.state === "running"}
            onStart={(period) => { void run(() => api.startSupportHold({ dataset: mode, ...period }), onHoldStarted); }}
            onSupport={openSupport} />
        </>
      )}

      {view === "plans" && (
        <>
          <button type="button" className={secondaryButton} onClick={() => move("home")}>おたのしみに戻る</button>
          <section className={`mx-auto max-w-lg ${card}`}>
            <h2 className="mb-3 text-lg font-bold">ととのいサポート</h2>
            <div className="mb-3 flex flex-wrap gap-2 empty:hidden">{resumeButtons}</div>
            <button type="button" className={`w-full ${primaryButton}`} onClick={() => newSurvey()}>ととまると決める</button>
            {data.plans.length > 0 && (
              <ul className="mt-4 grid gap-2" aria-label="保存したプラン">
                {data.plans.map((plan) => (
                  <li key={plan.id}>
                    <button type="button" className={"w-full text-left " + secondaryButton}
                      onClick={() => edit({ ...emptySetup, ...plan.setup, planName: plan.name }, plan.id)}>
                      <span className="block break-words">{plan.name}</span>
                      {setupSummary({ ...emptySetup, ...plan.setup }) && <span className="block break-words text-xs font-normal text-[var(--dim)]">
                        {setupSummary({ ...emptySetup, ...plan.setup })}
                      </span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {view === "quickTimer" && (
        <section className={`mx-auto max-w-lg ${card}`}>
          <header className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">タイマー</h2>
            <button type="button" className={secondaryButton} onClick={onReturnHome}>ホームに戻る</button>
          </header>
          {active && !pending && <p role="status" className="mb-3 text-sm">おあずけが終わったら使えます。あと{holdCountdown}</p>}
          <button type="button" className={`w-full ${primaryButton}`} disabled={busy || (!!active && !pending)}
            onClick={() => pending ? openSupport() : startSession(emptySetup)}>
            {pending?.state === "running" ? "計測に戻る" : pending ? "計測を保存する" : "計測をはじめる"}
          </button>
        </section>
      )}

      {view === "survey" && (
        <Survey key={turn.step} step={turn.step} setup={setup} preferences={preferences} records={records} timing={timing}
          welcome={turn.step === "mood" && active ? checkIn(undefined, now, active.deadline).text : turn.text}
          mood={turn.step === "mood" && active ? "normal" : turn.mood}
          onChoice={answerSurvey}
          onShopChange={(shopDetails) => setSetup((previous) => ({ ...previous, shopDetails }))}
          onBack={trail.length || surveyOrigin !== "new" ? () => {
            const last = trail.at(-1);
            if (last) { setTrail(trail.slice(0, -1)); setTurn(last); }
            else move("review");
          } : undefined}
          onClose={() => move("plans")}
          onReview={turn.step === "energy" || turn.step === "urge"
            ? () => review() : undefined} />
      )}

      {view === "review" && (
        <PlanReview setup={setup} preferences={preferences} planId={planId} records={records}
          guidance={reviewReply?.text ? reviewReply : reviewGuidance} timing={timing}
          holdCountdown={holdCountdown} paused={paused} pending={!!pending}
          busy={busy} naming={naming} planName={planName} deleting={deleting} error={error} reviewStep={reviewStep}
          applySuggestion={applySuggestion} onNamePlan={namePlan} onPlanName={setPlanName} onSavePlan={savePlan}
          onCancelDelete={() => { setDeleting(false); setError(""); }} onDeletePlan={deletePlan} onAskDelete={() => { setDeleting(true); setError(""); }}
          onResume={() => { setPaused(false); move("survey"); }}
          onStartSession={confirmSetup} onBack={() => move("plans")} />
      )}

      {view === "session" && pending && stopped && initialStopped && (
        <SessionPanel key={pending.id} session={pending} draft={stopped} now={now} busy={busy} resumed={resumed}
          error={error} onCommand={sessionCommand} onChange={(patch) => updateStoppedDraft(pending.id, initialStopped, patch)}
          onSave={saveSession} onBack={fromHomeTimer ? onReturnHome : () => move("plans")} />
      )}
      {view === "untimed" && untimed && (
        <UntimedRecord key={untimed.id} draft={untimed} now={now} busy={busy}
          onChange={(patch) => updateUntimed(untimed.id, patch)} onSave={() => saveUntimed(untimed)}
          onDiscard={() => { clearUntimed(untimed.id); move("plans"); }} onBack={() => move("plans")} />
      )}
      {view === "shops" && <ShopBook onBack={() => move("home")} onNewRecord={onNewShopRecord} onEditRecord={onEditShopRecord} />}
      {replaceSurvey && <SupportConfirm title="準備中の相談を置き換えますか？" label="新しく始める"
        onCancel={() => setReplaceSurvey(null)} onConfirm={() => { replaceSurvey(); setReplaceSurvey(null); }}>
        今の回答は「相談の続き」から開けます。
      </SupportConfirm>}
      {replaceUntimed && <SupportConfirm title="前の記録の下書きを置き換えますか？" label="今回の下書きに置き換える"
        onCancel={() => setReplaceUntimed(false)} onConfirm={createUntimed}>
        <button type="button" className="min-h-11 text-sm font-bold underline underline-offset-4"
          onClick={() => { setReplaceUntimed(false); move("untimed"); }}>前の記録の続きへ</button>
      </SupportConfirm>}
    </div>
  );
}
