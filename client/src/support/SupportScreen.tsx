import { useEffect, useEffectEvent, useRef, useState } from "react";
import { allowsOtomo } from "../../../server/src/record-companion";
import { api } from "../api";
import { CounselingScreen } from "../counseling/CounselingScreen";
import type { CounselingHandoff } from "../counseling/recommendation";
import type { Mood } from "../mascot/types";
import { currentOtomo, otomoLabel } from "../otomo/model";
import { useOtomo } from "../otomo/OtomoProvider";
import type { Mode, RecordItem } from "../records/types";
import { AskTotomaru } from "./AskTotomaru";
import { checkIn, visitHistory } from "./checkIn";
import { entranceDialogue, otomoDialogue, pickDialogue, praiseDialogue, reviewScene, useDialogue, type Dialogue } from "./dialogue";
import { Guide } from "./Guide";
import { HoldPanel } from "./HoldPanel";
import {
  card, emptySetup, field, primaryButton, remaining, secondaryButton, setupSummary, setupWithApplicableOtomo,
  type Setup, type SupportData,
} from "./model";
import { PlanAnswers } from "./PlanAnswers";
import { SaveError } from "./SaveError";
import { SupportEntrance } from "./SupportEntrance";
import { SessionPanel, type SessionCommand, type SessionSave } from "./SessionPanel";
import { Survey } from "./Survey";
import { emptyPreferences, followingStep, type Choice, type PausedSurvey, type Step } from "./surveyFlow";
import { SupportHistory } from "./SupportHistory";
import type { ConfirmHoldImpact } from "./useHoldConfirmation";
import { useClock } from "./useSupport";

type View = "home" | "hold" | "plans" | "survey" | "review" | "session" | "counseling";
type Turn = { step: Step; text: string; mood: Mood };

export function SupportScreen({ mode, data, records, offset, pausedSurvey, onPause, openHold, openPlanOnEntry, invalidate, confirm, onHoldStarted, onOpenRest }: {
  mode: Mode;
  data: SupportData;
  records?: readonly RecordItem[];
  pausedSurvey?: PausedSurvey;
  onPause: (draft?: PausedSurvey) => void;
  openHold: boolean;
  openPlanOnEntry?: boolean;
  offset: number;
  invalidate: () => Promise<void>;
  confirm: ConfirmHoldImpact;
  onHoldStarted: () => void;
  onOpenRest: (onComplete: () => void) => void;
}) {
  const { items: otomoItems } = useOtomo();
  const pending = data.sessions.find((session) => session.state !== "saved");
  const now = useClock(offset, data.holds.some((hold) => hold.status === "active") || pending?.state === "running");
  const active = data.holds.find((hold) => hold.status === "active" && hold.deadline > now);
  const [view, setView] = useState<View>(openHold ? "hold" : "home");
  const [entrance, setEntrance] = useState(() => entranceDialogue(records, Date.now() + offset, active?.deadline));
  const [setup, setSetup] = useState<Setup>(emptySetup);
  const [planId, setPlanId] = useState<string>();
  const [turn, setTurn] = useState<Turn>({ step: "mood", text: "", mood: "normal" });
  const [trail, setTrail] = useState<Turn[]>([]);
  const [surveyOrigin, setSurveyOrigin] = useState<"new" | "review" | "single">("new");
  const [preferences, setPreferences] = useState(emptyPreferences);
  const [greeting, setGreeting] = useState<ReturnType<typeof checkIn>>();
  const [reviewReply, setReviewReply] = useState<Dialogue>();
  const [reviewGuidance, setReviewGuidance] = useState<Dialogue>();
  const [counselingInput, setCounselingInput] = useState<Pick<CounselingHandoff, "urge" | "rechecked">>();
  const [paused, setPaused] = useState(false);
  const [resumed, setResumed] = useState(false);
  const [planName, setPlanName] = useState("");
  const [naming, setNaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Dialogue>();
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const focusArea = useRef<HTMLDivElement>(null);
  const holdCountdown = active ? remaining(active.deadline - now) : "";
  const holdGuidance = useDialogue("holdActive", { remaining: holdCountdown });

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
      await invalidate();
      next?.();
    } catch (error) {
      await invalidate();
      setError(error instanceof Error ? error.message : "操作を保存できませんでした。");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function move(to: View) {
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
    setPlanName(setup.planName ?? "");
    setNaming(false);
    setDeleting(false);
    setPreferences(handoff?.recommendation.preferences ?? emptyPreferences);
    setCounselingInput(handoff && { urge: handoff.urge, rechecked: handoff.rechecked });
    setGreeting(visit);
    setReviewReply(handoff && { text: handoff.recommendation.reason, mood: "normal" });
    setReviewGuidance(handoff ? undefined : id ? pickDialogue(selectedOtomo?.hidden ? "reviewHiddenOtomo" : "reviewSavedPlan", { days })
      : pickDialogue(reviewScene(count, days), { days }));
    setPaused(false);
    onPause();
    setTurn({ step: "mood", text: visit.text, mood: visit.mood });
    setTrail([]);
    setSurveyOrigin("new");
    move(id || handoff ? "review" : "survey");
  }

  function openSupport() {
    if (pending) {
      setResumed(true);
      move("session");
    } else if (pausedSurvey) {
      setCounselingInput(undefined);
      setReviewReply(undefined);
      setReviewGuidance(undefined);
      setSetup(setupWithApplicableOtomo(pausedSurvey.setup));
      setPreferences(pausedSurvey.preferences);
      setPlanId(pausedSurvey.planId);
      setGreeting(checkIn(records, Date.now() + offset));
      setPaused(true);
      setNaming(false);
      setDeleting(false);
      move("review");
    } else if (data.plans.length === 0) edit(emptySetup);
    else move("plans");
  }

  const enterPlan = useEffectEvent(openSupport);
  useEffect(() => {
    if (openPlanOnEntry) enterPlan();
  }, [openPlanOnEntry]);

  function openCounselingPlan(handoff: CounselingHandoff) {
    if (pending || pausedSurvey) { openSupport(); return; }
    edit({ ...emptySetup, urge: handoff.urge, otomoId: handoff.otomoId ?? null }, undefined, handoff);
  }

  function reviewStep(step: Step, single = true) {
    setReviewReply(undefined);
    setTrail([]);
    setSurveyOrigin(single ? "single" : "review");
    setTurn({ step, text: "", mood: "normal" });
    move("survey");
  }

  function review(reply?: Dialogue, waiting = false) {
    setReviewReply(reply);
    setPaused(waiting);
    if (planId && !waiting) setReviewGuidance(pickDialogue("reviewEditedPlan"));
    onPause(waiting ? { setup, preferences, planId } : undefined);
    move("review");
  }

  function answerSurvey(choice: Choice) {
    const updated = setupWithApplicableOtomo({ ...setup, ...choice.setup });
    const fallback = { text: choice.reply ?? "", mood: choice.mood ?? "normal" } as const;
    setSetup(updated);
    setPreferences({ ...preferences, ...choice.preferences });

    if (choice.next === "home") {
      setPaused(false);
      onPause();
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
      || (turn.step === "partner" && next === "companion");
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
      command === "discard" ? () => move("plans") : undefined);
  }

  function applySuggestion(patch: Partial<Setup>) {
    const updated = setupWithApplicableOtomo({ ...setup, ...patch });
    setSetup(updated);
    setReviewReply({ text: "うん、今回のプランに入れておくね。", mood: "happy" });
    if (paused) onPause({ setup: updated, preferences, planId });
    focusArea.current?.focus();
  }

  function saveSession(save: SessionSave) {
    if (!pending) return;
    let completed = false;
    void run(async () => {
      const approval = save.choice === "record"
        ? await confirm({
          dataset: mode,
          occurredAt: save.occurredAt ?? new Date(pending.stoppedAt ?? now).toISOString(),
        })
        : {};
      if (approval == null) return;
      await api.saveSupportSession({ ...save, dataset: mode, id: pending.id, holdToken: approval.token });
      completed = true;
    }, () => {
      if (!completed) return;
      move("home");
      if (save.choice === "record") {
        const savedLine = pickDialogue("recordSaved");
        const praise = praiseDialogue(save.amount, save.pleasure);
        setNotice({
          mood: praise?.mood ?? savedLine?.mood ?? "happy",
          text: [savedLine?.text, praise?.text].filter(Boolean).join(" "),
        });
      } else {
        setNotice(pickDialogue(pending.cooldownMs > 0 ? "measurementWithCooldown" : "measurementSaved")
          ?? { text: "計測の時間を残したよ。", mood: "happy" });
      }
    });
  }

  return (
    <div ref={focusArea} tabIndex={-1} className="mt-4 space-y-4 outline-none" aria-label="おたのしみ">
      {error && <SaveError message={error} />}

      {view === "home" && (
        <>
          {notice?.text && <Guide mood={notice.mood}>{notice.text}</Guide>}
          <SupportEntrance greeting={entrance} onHold={() => move("hold")} onSupport={openSupport} onCounseling={() => move("counseling")}
            holdStatus={active ? `進行中 · あと${remaining(active.deadline - now)}` : "休む期間を決める"}
            supportStatus={pending?.state === "running" ? "計測に戻る" : pending ? "保存前の計測に戻る"
              : pausedSurvey ? "プランづくりの続きに戻る" : "プランを考えて計測"} />
          <SupportHistory data={data} now={now} />
        </>
      )}

      {view === "counseling" && (
        <CounselingScreen mode={mode} onClose={() => move("home")} onOpenRest={onOpenRest} onSupport={openCounselingPlan}
          resumeLabel={pending?.state === "running" ? "進行中の計測に戻る" : pending ? "保存前の計測に戻る"
            : pausedSurvey ? "準備中のプランに戻る" : undefined} onResume={openSupport} />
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
          <section className={card}>
            <h2 className="mb-3 text-lg font-bold">ととのいサポート</h2>
            <Guide>新しいプランを考える？ いつものプランでもいいよ。</Guide>
            <button type="button" className={"mt-4 w-full " + primaryButton} onClick={() => edit(emptySetup)}>
              ととまるとプランを作る
            </button>
            {pausedSurvey && !pending && (
              <button type="button" className={"mt-2 w-full " + secondaryButton} onClick={openSupport}>相談の続きに戻る</button>
            )}
            {data.plans.length > 0 && (
              <ul className="mt-4 grid gap-2" aria-label="保存したプラン">
                {data.plans.map((plan) => (
                  <li key={plan.id}>
                    <button type="button" className={"w-full text-left " + secondaryButton}
                      onClick={() => edit({ ...emptySetup, ...plan.setup, planName: plan.name }, plan.id)}>
                      {plan.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {view === "survey" && (
        <Survey step={turn.step} setup={setup} preferences={preferences} records={records}
          welcome={turn.step === "mood" && active ? checkIn(undefined, now, active.deadline).text : turn.text}
          mood={turn.step === "mood" && active ? "normal" : turn.mood}
          onChoice={answerSurvey}
          onBack={trail.length || surveyOrigin !== "new" ? () => {
            const last = trail.at(-1);
            if (last) { setTrail(trail.slice(0, -1)); setTurn(last); }
            else move("review");
          } : undefined}
          onClose={() => move(surveyOrigin !== "new" ? "review" : "plans")}
          onReview={turn.step === "energy" || turn.step === "urge"
            ? () => review() : undefined} />
      )}

      {view === "review" && (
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
              onClick={() => { setPlanName(setup.planName ?? setupSummary(setup)); setNaming(true); }}>このプランを保存</button>
          </div>
          {naming && (
            <div className="mt-4 grid gap-2">
              <label className="text-sm font-bold">
                プラン名
                <input className={"mt-1 " + field} value={planName} maxLength={60} onChange={(event) => setPlanName(event.target.value)} />
              </label>
              <button type="button" className={secondaryButton} disabled={busy || !planName.trim()}
                onClick={() => {
                  const id = planId ?? crypto.randomUUID();
                  const name = planName.trim();
                  const { partner, companionKind, method, inspiration, otomoId } = setup;
                  void run(() => api.saveSupportPlan({ dataset: mode, id, name, setup: { partner, companionKind, method, inspiration, otomoId } }),
                    () => {
                      const savedSetup = { ...setup, planName: name };
                      setPlanId(id);
                      setSetup(savedSetup);
                      setNaming(false);
                      if (paused) onPause({ setup: savedSetup, preferences, planId: id });
                    });
                }}>プランを保存する</button>
            </div>
          )}
          {pending && <p className="mt-4 text-sm font-bold">先に前の計測を確認してください。</p>}
          {planId && deleting && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <p className="w-full text-sm">保存したプランを削除しますか？ 過去の計測は残ります。</p>
              <button type="button" className={secondaryButton} onClick={() => setDeleting(false)}>やめる</button>
              <button type="button" className={primaryButton} disabled={busy}
                onClick={() => { void run(() => api.deleteSupportPlan({ dataset: mode, id: planId }), () => {
                  onPause();
                  move("plans");
                }); }}>
                プランを削除する
              </button>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {paused && <button type="button" className={primaryButton} onClick={() => reviewStep("mood", false)}>相談を再開する</button>}
            {!paused && !active && <button type="button" className={primaryButton} disabled={busy || !!pending}
              onClick={() => {
                const id = crypto.randomUUID();
                void run(() => api.startSupportSession({ dataset: mode, id, setup }), () => { setResumed(false); move("session"); });
              }}>スタート</button>}
            <button type="button" className={secondaryButton} onClick={() => move("plans")}>戻る</button>
            {planId && !deleting && <button type="button" className="text-sm text-[var(--dim)] underline" onClick={() => setDeleting(true)}>プランを削除</button>}
          </div>
        </section>
      )}

      {view === "session" && pending && (
        <SessionPanel key={pending.id} session={pending} now={now} busy={busy} resumed={resumed} onCommand={sessionCommand}
          onSave={saveSession} onBack={() => move("home")} />
      )}
    </div>
  );
}
