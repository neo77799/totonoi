import { useId, useState } from "react";
import { dateKey, fmtDate, fmtTime } from "../records/dates";
import { useDialogue } from "./dialogue";
import { Guide } from "./Guide";
import { card, field, formatSupportDate, holdPhase, inputDate, primaryButton, remaining, secondaryButton, type Hold } from "./model";

const DAY_MS = 86400000;
const presets = [1, 3, 7] as const;
type Duration = (typeof presets)[number] | "custom";

export function HoldPanel({ active, now, busy, running, onStart, onSupport }: {
  active?: Hold;
  now: number;
  busy: boolean;
  running: boolean;
  onStart: (period: { days: 1 | 3 | 7 } | { deadline: number }) => void;
  onSupport: () => void;
}) {
  const headingId = useId();
  const optionName = useId();
  const errorId = useId();
  const [duration, setDuration] = useState<Duration>(1);
  const [custom, setCustom] = useState(() => inputDate(now + DAY_MS));
  const deadline = duration === "custom" ? Date.parse(custom + "+09:00") : now + duration * DAY_MS;
  const validDate = Number.isFinite(deadline) && (duration !== "custom" || inputDate(deadline) === custom);
  const error = duration !== "custom" ? null
    : !custom ? "終了日時を入力してね。"
    : !validDate ? "日付と時刻を確認してね。"
    : deadline <= now ? "今よりあとの日時を選んでね。" : null;
  const canStart = !error && !busy && !running;
  const left = active ? active.deadline - now : 0;
  const scene = active ? holdPhase(active, now) : running ? "holdBlockedByTimer" : "holdSetup";
  const dialogue = useDialogue(scene, { remaining: active ? remaining(left) : undefined });
  const deadlineDate = validDate ? new Date(deadline) : null;
  const deadlineDay = deadlineDate ? dateKey(deadlineDate) : "";
  const deadlineYear = deadlineDay.slice(0, 4);
  const yearPrefix = deadlineYear !== dateKey(new Date(now)).slice(0, 4) ? deadlineYear + "年" : "";

  if (active) {
    return (
      <section className={card} aria-labelledby={headingId}>
        <h2 id={headingId} className="text-lg font-bold">おあずけ</h2>
        {dialogue && <div className="mt-3"><Guide mood={dialogue.mood}>{dialogue.text}</Guide></div>}
        <p className="mt-3 text-lg font-bold">あと{remaining(left)}</p>
        <p className="mt-1 text-sm text-[var(--dim)]">終了予定　{formatSupportDate(active.deadline)}</p>
        <button type="button" className={"mt-4 " + secondaryButton} onClick={onSupport}>ととのいサポートを準備する</button>
      </section>
    );
  }

  return (
    <section className={card + " mx-auto w-full max-w-lg min-w-0 sm:p-6"} aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-bold">おあずけ</h2>
      <div className="mt-3">
        <Guide mood={dialogue?.mood} compact>いつまでにしようか？</Guide>
      </div>
      <form className="mt-5 grid gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (canStart) onStart(duration === "custom" ? { deadline } : { days: duration });
      }}>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-bold">おあずけの長さ</legend>
          <div className="grid grid-cols-3 gap-2">
            {presets.map((days) => (
              <label key={days} className="relative cursor-pointer">
                <input className="peer sr-only" type="radio" name={optionName} checked={duration === days}
                  onChange={() => setDuration(days)} />
                <span className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-[var(--border)] px-2 text-sm font-bold peer-checked:border-[var(--hold-line)] peer-checked:bg-[var(--hold-panel)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--hold-line)]">
                  {duration === days && <span aria-hidden="true">✓</span>}
                  {days}日
                </span>
              </label>
            ))}
          </div>
          <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input className="size-4 accent-[var(--action)]" type="radio" name={optionName}
              checked={duration === "custom"} onChange={() => setDuration("custom")} />
            終了日時を指定する
          </label>
          {duration === "custom" && (
            <div className="mt-1">
              <label className="block text-sm font-bold">
                終了日時（日本時間）
                <input type="datetime-local" className={"mt-1 min-w-0 min-h-11 " + field} value={custom}
                  aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
                  onChange={(event) => setCustom(event.target.value)} />
              </label>
              {error && <p id={errorId} className="mt-2 text-sm text-[var(--text)]">{error}</p>}
            </div>
          )}
        </fieldset>
        <div className="border-t border-[var(--border)] pt-3" aria-live="polite">
          <p className="text-sm font-bold text-[var(--dim)]">終了予定</p>
          {deadlineDate && !error ? (
            <time dateTime={deadlineDate.toISOString()} className="mt-1 block text-lg font-bold tabular-nums">
              {yearPrefix}{fmtDate(deadlineDay)} {fmtTime(deadlineDate.toISOString())}
            </time>
          ) : <p className="mt-1 text-[var(--dim)]">—</p>}
        </div>
        {running ? (
          <div>
            <p className="mb-2 text-sm text-[var(--dim)]">計測を終えてから、おあずけをはじめられます。</p>
            <button type="button" className={"min-h-11 w-full " + secondaryButton} onClick={onSupport}>計測に戻る</button>
          </div>
        ) : (
          <button type="submit" className={"min-h-11 w-full " + primaryButton} disabled={!canStart}>おあずけをはじめる</button>
        )}
      </form>
    </section>
  );
}
