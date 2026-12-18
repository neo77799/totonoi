import { useId, useState } from "react";
import { FutureConfirm } from "../components/FutureConfirm";
import type { CompanionKind, ShopDetails } from "../records/companion/model";
import { localInputValue, toOccurredAt } from "../records/dates";
import { useDialogue, type Scene } from "./dialogue";
import type { RecordDraft } from "./drafts";
import { card, duration, field, formatSupportDate, primaryButton, secondaryButton, setupSummary, setupWithApplicableOtomo, type Session } from "./model";
import { Guide } from "./Guide";
import { RecordDraftFields } from "./RecordDraftFields";
import { SupportConfirm } from "./SupportConfirm";

export type SessionCommand = "cooldownStart" | "cooldownEnd" | "stop" | "discard";
export type SessionSave = {
  choice: "record" | "measurement";
  occurredAt?: string;
  amount?: number | null;
  pleasure?: number | null;
  memo?: string;
  partner?: Session["setup"]["partner"];
  companionKind?: CompanionKind | null;
  shopDetails?: ShopDetails | null;
};

export function SessionPanel({ session, draft, now, busy, resumed, onChange, onCommand, onSave, onBack, error }: {
  session: Session;
  draft: RecordDraft;
  now: number;
  busy: boolean;
  resumed: boolean;
  error?: string;
  onChange: (patch: Partial<RecordDraft>) => void;
  onCommand: (command: SessionCommand) => void;
  onSave: (choice: SessionSave) => void;
  onBack: () => void;
}) {
  const end = session.stoppedAt ?? now;
  const saveLabel = useId();
  const total = Math.max(0, end - session.startedAt);
  const cooldown = session.cooldownMs + (session.cooldownSince != null ? Math.max(0, now - session.cooldownSince) : 0);
  const controlledTime = localInputValue(new Date(end));
  const { datetime, amount, pleasure, memo, partner, companionKind, shopDetails } = draft;
  const [discarding, setDiscarding] = useState(false);
  const [futureOk, setFutureOk] = useState(false);
  const running = session.state === "running";
  const cooling = session.cooldownSince != null;
  const [resumedAt] = useState(() => resumed ? { stopped: !running, cooledSince: session.cooldownSince } : undefined);
  const [stopDuringCooldown, setStopDuringCooldown] = useState(false);
  const scene: Scene = !running
    ? resumedAt?.stopped ? "timerResumeStopped" : stopDuringCooldown ? "cooldownStop" : "timerStop"
    : cooling ? resumedAt?.cooledSince === session.cooldownSince ? "cooldownResume"
      : session.cooldownMs > 0 ? "cooldownRepeat" : "cooldownStart"
      : session.cooldownMs > 0 ? "cooldownEnd" : "timerStart";
  const dialogue = useDialogue(scene);
  const future = datetime != null && datetime > localInputValue(new Date(now));
  const displayedSetup = setupWithApplicableOtomo({
    ...setupWithApplicableOtomo(session.setup), partner, companionKind,
    method: partner === session.setup.partner ? session.setup.method : null,
  });

  return (
    <section className={`mx-auto max-w-lg ${card}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{running ? "計測中" : "計測の記録"}</h2>
        <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>
      </div>
      <Guide compact mood={dialogue?.mood ?? (!running ? "happy" : "normal")}>
        {resumed && <span>続きからだね。 </span>}
        {dialogue?.text ?? (running
          ? cooling ? "ひと息つこう。全体のタイマーは進んでいるよ。" : "計測中だよ。ひと息つきたいときは、クールダウンを押してね。"
          : "おつかれさま。ととのいとして残す？ 時間だけ残す？")}
      </Guide>
      <div className="my-5 text-center">
        <p className="text-xs font-bold text-[var(--dim)]">{session.setup.planName ?? (setupSummary(displayedSetup) || "タイマー")}</p>
        <p aria-label="全体の計測時間" className="my-1 text-4xl font-bold tabular-nums">{duration(total)}</p>
        <p className="text-sm text-[var(--dim)]">うちクールダウン <span className="tabular-nums">{duration(cooldown)}</span></p>
      </div>
      {running ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={secondaryButton} disabled={busy}
            onClick={() => onCommand(cooling ? "cooldownEnd" : "cooldownStart")}>
            {cooling ? "クールダウンを終える" : "クールダウン"}
          </button>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => {
            setStopDuringCooldown(cooling);
            onCommand("stop");
          }}>おしまい</button>
          <p className="col-span-2 text-sm text-[var(--dim)]">画面を離れても計測は続きます。</p>
        </div>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm text-[var(--dim)]">記録日時 {datetime ? datetime.replace("T", " ") : formatSupportDate(end)}</p>
          {future && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
          <button type="button" className={primaryButton} disabled={busy || datetime === "" || (future && !futureOk)}
            aria-labelledby={`${saveLabel}-record`} aria-describedby={`${saveLabel}-record-description`}
            onClick={() => onSave({
              choice: "record",
              occurredAt: datetime && datetime !== controlledTime ? toOccurredAt(datetime) : new Date(end).toISOString(),
              amount, pleasure, memo,
              partner: partner === session.setup.partner ? undefined : partner,
              companionKind: partner === "partner" ? companionKind : null,
              shopDetails: partner === "partner" && companionKind === "shop" ? shopDetails : null,
            })}>
            <span id={`${saveLabel}-record`} className="block">ととのいとして保存</span>
            <span id={`${saveLabel}-record-description`} className="block text-xs font-normal">計測結果に加え、カレンダーに1件記録</span>
          </button>
          <button type="button" className={secondaryButton} disabled={busy}
            aria-labelledby={`${saveLabel}-timer`} aria-describedby={`${saveLabel}-timer-description`}
            onClick={() => onSave({ choice: "measurement" })}>
            <span id={`${saveLabel}-timer`} className="block">タイマーの結果だけ保存</span>
            <span id={`${saveLabel}-timer-description`} className="block text-xs font-normal">計測の履歴に保存。ととのい回数はそのまま</span>
          </button>
          <details open={draft.expanded} onToggle={(event) => {
            if (draft.expanded !== event.currentTarget.open) onChange({ expanded: event.currentTarget.open });
          }}>
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">ととのい記録の詳細を追加</summary>
            <div className="grid gap-3 border-t border-[var(--border)] pt-3">
              <label className="text-sm font-bold">
                日時（日本時間）
                <input type="datetime-local" className={"mt-1 " + field}
                  value={datetime ?? controlledTime} onChange={(event) => {
                    onChange({ datetime: event.target.value });
                    setFutureOk(false);
                  }} />
              </label>
              <RecordDraftFields draft={draft} onChange={onChange} />
            </div>
          </details>
        </div>
      )}
      <button type="button" className="mt-2 min-h-11 text-sm text-[var(--dim)] underline" disabled={busy}
        onClick={() => setDiscarding(true)}>この計測を破棄</button>
      {discarding && <SupportConfirm title="この計測を破棄しますか？" label="破棄する" busy={busy} error={error}
        onCancel={() => setDiscarding(false)} onConfirm={() => onCommand("discard")} />}
    </section>
  );
}
