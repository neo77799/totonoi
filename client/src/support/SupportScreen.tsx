import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { Mode } from "../records/types";
import { HoldPanel } from "./HoldPanel";
import {
  card, emptySetup, field, primaryButton, secondaryButton, setupSummary,
  type Setup, type SupportData,
} from "./model";
import { SessionPanel, type SessionCommand, type SessionSave } from "./SessionPanel";
import { Guide, Survey } from "./Survey";
import { SupportHistory } from "./SupportHistory";
import type { ConfirmHoldImpact } from "./useHoldConfirmation";
import { useClock } from "./useSupport";

type View = "home" | "hold" | "plans" | "survey" | "review" | "session";

export function SupportScreen({ mode, data, offset, invalidate, confirm, onHoldStarted }: {
  mode: Mode;
  data: SupportData;
  offset: number;
  invalidate: () => Promise<void>;
  confirm: ConfirmHoldImpact;
  onHoldStarted: () => void;
}) {
  const pending = data.sessions.find((session) => session.state !== "saved");
  const now = useClock(offset, data.holds.some((hold) => hold.status === "active") || pending?.state === "running");
  const active = data.holds.find((hold) => hold.status === "active" && hold.deadline > now);
  const [view, setView] = useState<View>("home");
  const [setup, setSetup] = useState<Setup>(emptySetup);
  const [planId, setPlanId] = useState<string>();
  const [step, setStep] = useState(0);
  const [firstStep, setFirstStep] = useState(0);
  const [planName, setPlanName] = useState("");
  const [naming, setNaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [achieved, setAchieved] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const focusArea = useRef<HTMLDivElement>(null);
  const latestHold = data.holds[0];
  const [seenAchievement, setSeenAchievement] = useState(() => {
    try { return Number(localStorage.getItem("totonoi-seen-hold-" + mode)); }
    catch { return 0; }
  });

  useEffect(() => {
    if (active || !latestHold || latestHold.deadline > now || latestHold.status === "failed" ||
        latestHold.status === "ended" || latestHold.id === seenAchievement || pending ||
        (view !== "home" && view !== "hold")) return;
    setSeenAchievement(latestHold.id);
    try { localStorage.setItem("totonoi-seen-hold-" + mode, String(latestHold.id)); }
    catch { /* Keep the dismissal for as long as this screen stays open. */ }
    setAchieved(true);
    setView("plans");
  }, [active, latestHold, mode, now, pending, seenAchievement, view]);

  useEffect(() => {
    if (view !== "home") focusArea.current?.focus();
  }, [view, step]);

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
    setError("");
    setNotice("");
    setView(to);
  }

  function edit(setup: Setup, id?: string) {
    setSetup(setup);
    setPlanId(id);
    setPlanName(setup.planName ?? "");
    setNaming(false);
    setDeleting(false);
    setStep(0);
    setFirstStep(0);
    move(id ? "review" : "survey");
  }

  function openSupport() {
    if (pending) move("session");
    else if (data.plans.length === 0) edit(emptySetup);
    else move("plans");
  }

  function sessionCommand(command: SessionCommand) {
    if (!pending) return;
    void run(() => api.changeSupportSession({ dataset: mode, id: pending.id, command }),
      command === "discard" ? () => move("plans") : undefined);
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
      setNotice(save.choice === "record" ? "ととのいの記録を残したよ。" : "計測の時間を残したよ。");
    });
  }

  return (
    <div ref={focusArea} tabIndex={-1} className="mt-4 space-y-4 outline-none" aria-label="おたのしみ">
      {error && <p role="alert" className="rounded-2xl bg-[var(--surface-soft)] p-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}

      {view === "home" && (
        <>
          <h1 className="text-xl font-bold">おたのしみ</h1>
          {notice && <Guide>{notice}</Guide>}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className={card + " min-h-28 text-left"} onClick={() => move("hold")}>
              <span className="block text-base font-bold">おあずけ</span>
              <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">{active ? "進行中" : "休む期間を決める"}</span>
            </button>
            <button type="button" className={card + " min-h-28 text-left"} onClick={openSupport}>
              <span className="block text-base font-bold">ととのいサポート</span>
              <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
                {pending?.state === "running" ? "計測に戻る" : pending ? "保存前の計測に戻る" : "プランを考えてはじめる"}
              </span>
            </button>
          </div>
          <SupportHistory data={data} now={now} />
        </>
      )}

      {view === "hold" && (
        <>
          <button type="button" className={secondaryButton} onClick={() => move("home")}>おたのしみに戻る</button>
          <HoldPanel active={active} now={now} busy={busy} running={pending?.state === "running"}
            onStart={(period) => { void run(() => api.startSupportHold({ dataset: mode, ...period }), () => {
              setAchieved(false);
              onHoldStarted();
            }); }}
            onSupport={openSupport} />
        </>
      )}

      {view === "plans" && (
        <>
          <button type="button" className={secondaryButton} onClick={() => move("home")}>おたのしみに戻る</button>
          <section className={card}>
            <h2 className="mb-3 text-lg font-bold">ととのいサポート</h2>
            <Guide>{achieved ? "おあずけを達成したよ。ひと息ついて、どんなプランでいく？" : "新しいプランを考える？ いつものプランでもいいよ。"}</Guide>
            <button type="button" className={"mt-4 w-full " + primaryButton} onClick={() => edit(emptySetup)}>
              ととまるとプランを作る
            </button>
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
        <Survey step={step} setup={setup}
          onChoice={(patch) => {
            setSetup((current) => ({ ...current, ...patch }));
            if (step === 4) move("review");
            else setStep(step + 1);
          }}
          onBack={() => { if (step <= firstStep) move("review"); else setStep(step - 1); }}
          onClose={() => move(planId || firstStep === 3 ? "review" : "plans")} />
      )}

      {view === "review" && (
        <section className={card}>
          <Guide>このプランでいく？ 準備ができたら、すたーと。</Guide>
          <div className="my-4">
            {setup.planName && <h2 className="text-lg font-bold">{setup.planName}</h2>}
            <p className="text-sm">{setupSummary(setup) || "決めずに進む"}</p>
            {setup.energy != null && <p className="text-sm text-[var(--dim)]">からだの元気度 {setup.energy}</p>}
            {setup.urge != null && <p className="text-sm text-[var(--dim)]">ほてほて度 {setup.urge}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondaryButton}
              onClick={() => { setStep(0); setFirstStep(0); move("survey"); }}>回答を変える</button>
            {planId && (
              <button type="button" className={secondaryButton}
                onClick={() => { setStep(3); setFirstStep(3); move("survey"); }}>いまの状態を入力</button>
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
                  const { partner, method, inspiration } = setup;
                  void run(() => api.saveSupportPlan({ dataset: mode, id, name, setup: { partner, method, inspiration } }),
                    () => { setPlanId(id); setSetup({ ...setup, planName: name }); setNaming(false); });
                }}>プランを保存する</button>
            </div>
          )}
          {active && <p className="mt-4 text-sm font-bold">おあずけが終わったら、すたーとできます。</p>}
          {pending && <p className="mt-4 text-sm font-bold">先に前の計測を確認してください。</p>}
          {planId && deleting && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <p className="w-full text-sm">保存したプランを削除しますか？ 過去の計測は残ります。</p>
              <button type="button" className={secondaryButton} onClick={() => setDeleting(false)}>やめる</button>
              <button type="button" className={primaryButton} disabled={busy}
                onClick={() => { void run(() => api.deleteSupportPlan({ dataset: mode, id: planId }), () => move("plans")); }}>
                プランを削除する
              </button>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={primaryButton} disabled={busy || !!active || !!pending}
              onClick={() => {
                const id = crypto.randomUUID();
                void run(() => api.startSupportSession({ dataset: mode, id, setup }), () => move("session"));
              }}>すたーと</button>
            <button type="button" className={secondaryButton} onClick={() => move("plans")}>戻る</button>
            {planId && !deleting && <button type="button" className="text-sm text-[var(--dim)] underline" onClick={() => setDeleting(true)}>プランを削除</button>}
          </div>
        </section>
      )}

      {view === "session" && pending && (
        <SessionPanel key={pending.id} session={pending} now={now} busy={busy} onCommand={sessionCommand}
          onSave={saveSession} onBack={() => move("home")} />
      )}
    </div>
  );
}
