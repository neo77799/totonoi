import { useState } from "react";
import { FutureConfirm } from "../components/FutureConfirm";
import { RankPicker } from "../components/ranks";
import { CompanionChoices, PartnerChoices } from "../records/companion/CompanionChoices";
import type { CompanionKind, ShopDetails } from "../records/companion/model";
import { ShopDetailsFields } from "../records/companion/ShopDetailsFields";
import { localInputValue, toOccurredAt } from "../records/dates";
import { useDialogue, type Scene } from "./dialogue";
import { card, duration, field, primaryButton, secondaryButton, setupSummary, setupWithApplicableOtomo, type Session } from "./model";
import { Guide } from "./Guide";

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

export function SessionPanel({ session, now, busy, resumed, onCommand, onSave, onBack }: {
  session: Session;
  now: number;
  busy: boolean;
  resumed: boolean;
  onCommand: (command: SessionCommand) => void;
  onSave: (choice: SessionSave) => void;
  onBack: () => void;
}) {
  const end = session.stoppedAt ?? now;
  const total = Math.max(0, end - session.startedAt);
  const cooldown = session.cooldownMs + (session.cooldownSince != null ? Math.max(0, now - session.cooldownSince) : 0);
  const controlledTime = localInputValue(new Date(end));
  const [datetime, setDatetime] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [pleasure, setPleasure] = useState<number | null>(null);
  const [memo, setMemo] = useState("");
  const [partner, setPartner] = useState(session.setup.partner);
  const [companionKind, setCompanionKind] = useState<CompanionKind | null>(session.setup.companionKind ?? null);
  const [shopDetails, setShopDetails] = useState<ShopDetails | null>(null);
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
  const future = datetime != null && datetime > localInputValue(new Date());
  const displayedSetup = setupWithApplicableOtomo({
    ...setupWithApplicableOtomo(session.setup), partner, companionKind,
    method: partner === session.setup.partner ? session.setup.method : null,
  });

  return (
    <section className={card}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{running ? "計測中" : "計測の記録"}</h2>
        <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>
      </div>
      <Guide mood={dialogue?.mood ?? (!running ? "happy" : "normal")}>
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
        </div>
      ) : (
        <div className="grid gap-3">
          <label className="text-sm font-bold">
            日時（日本時間）
            <input type="datetime-local" className={"mt-1 " + field}
              value={datetime ?? controlledTime} onChange={(event) => {
                setDatetime(event.target.value);
                setFutureOk(false);
              }} />
          </label>
          <div className="space-y-2 [&>div]:flex-wrap">
            <RankPicker label="量" kind="drop" value={amount} onChange={setAmount} />
            <RankPicker label="気持ちよさ" kind="heart" value={pleasure} onChange={setPleasure} />
          </div>
          <p className="text-sm font-bold">だれと</p>
          <PartnerChoices value={partner} onChange={(next) => {
            setPartner(next);
            if (next !== "partner") setCompanionKind(null);
          }} />
          {partner === "partner" && <CompanionChoices value={companionKind} onChange={setCompanionKind} />}
          {partner === "partner" && companionKind === "shop" && (
            <ShopDetailsFields value={shopDetails} onChange={setShopDetails} />
          )}
          <label className="text-sm font-bold">
            ひとこと
            <input type="text" maxLength={200} className={"mt-1 " + field} value={memo} onChange={(event) => setMemo(event.target.value)} />
          </label>
          {future && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
          <button type="button" className={primaryButton} disabled={busy || datetime === "" || (future && !futureOk)}
            onClick={() => onSave({
              choice: "record",
              occurredAt: datetime && datetime !== controlledTime ? toOccurredAt(datetime) : new Date(end).toISOString(),
              amount, pleasure, memo,
              partner: partner === session.setup.partner ? undefined : partner,
              companionKind: partner === "partner" ? companionKind : null,
              shopDetails: partner === "partner" && companionKind === "shop" ? shopDetails : null,
            })}>
            ととのいとして保存
          </button>
          <button type="button" className={secondaryButton} disabled={busy}
            onClick={() => onSave({ choice: "measurement" })}>
            計測だけ残す
          </button>
        </div>
      )}
      {discarding ? (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border)] pt-3">
          <span className="mr-auto text-sm">この計測を破棄しますか？</span>
          <button type="button" className={secondaryButton} onClick={() => setDiscarding(false)}>戻る</button>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => onCommand("discard")}>破棄する</button>
        </div>
      ) : (
        <button type="button" className="mt-2 text-sm text-[var(--dim)] underline" onClick={() => setDiscarding(true)}>この計測を破棄</button>
      )}
    </section>
  );
}
