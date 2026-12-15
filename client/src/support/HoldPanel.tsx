import { useState } from "react";
import { useDialogue } from "./dialogue";
import { Guide } from "./Guide";
import { card, field, formatSupportDate, inputDate, primaryButton, remaining, secondaryButton, type Hold } from "./model";
import { useClock } from "./useSupport";

const DAY_MS = 86400000;
type Duration = 1 | 3 | 7 | "custom";

export function HoldStatus({ hold, offset, onOpen }: { hold: Hold; offset: number; onOpen: () => void }) {
  const now = useClock(offset, true);
  if (hold.deadline <= now) return null;
  return (
    <button type="button" onClick={onOpen}
      className="my-2 flex w-full items-center justify-between gap-2 rounded-2xl bg-[var(--hold-panel)] px-4 py-2.5 text-left text-sm text-[var(--text)]">
      <span>
        <span className="block font-bold">おあずけ中・あと{remaining(hold.deadline - now)}</span>
        <span className="block text-xs text-[var(--dim)]">終了予定 {formatSupportDate(hold.deadline)}</span>
        <span className="sr-only">。いまととのったを押すと失敗として記録します。おあずけの詳細を開く。</span>
      </span>
      <span className="text-xl" aria-hidden="true">›</span>
    </button>
  );
}

export function HoldPanel({ active, now, busy, running, onStart, onSupport }: {
  active?: Hold;
  now: number;
  busy: boolean;
  running: boolean;
  onStart: (period: { days: 1 | 3 | 7 } | { deadline: number }) => void;
  onSupport: () => void;
}) {
  const [duration, setDuration] = useState<Duration>(1);
  const [custom, setCustom] = useState(() => inputDate(now + DAY_MS));
  const deadline = duration === "custom" ? new Date(custom + "+09:00").getTime() : now + duration * DAY_MS;
  const canStart = deadline > now && !busy && !running;
  const left = active ? active.deadline - now : 0;
  const scene = active ? left <= 60 * 60000 ? "holdSoon" : active.deadline - active.startedAt >= 3 * DAY_MS ? "holdLong" : "holdActive"
    : running ? "holdBlockedByTimer" : "holdSetup";
  const dialogue = useDialogue(scene, { remaining: active ? remaining(left) : undefined });

  return (
    <section className={card}>
      <h2 className="text-lg font-bold">おあずけ</h2>
      {dialogue && <div className="mt-3"><Guide mood={dialogue.mood}>{dialogue.text}</Guide></div>}
      {active ? (
        <>
          <p className="mt-3 text-lg font-bold">あと{remaining(active.deadline - now)}</p>
          <p className="mt-1 text-sm text-[var(--dim)]">終了予定　{formatSupportDate(active.deadline)}</p>
          <button type="button" className={"mt-4 " + secondaryButton} onClick={onSupport}>ととのいサポートを準備する</button>
        </>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-2" aria-label="おあずけ期間">
            {([1, 3, 7, "custom"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={duration === value}
                className={duration === value ? primaryButton : secondaryButton} onClick={() => setDuration(value)}>
                {value === "custom" ? "終了日時を指定" : value + "日"}
              </button>
            ))}
          </div>
          {duration === "custom" && (
            <label className="mt-4 block text-sm font-bold">
              終了日時（日本時間）
              <input type="datetime-local" className={"mt-1 " + field} value={custom} onChange={(event) => setCustom(event.target.value)} />
            </label>
          )}
          {deadline > now && <p className="mt-4 text-sm font-bold">終了予定　{formatSupportDate(deadline)}</p>}
          {running && <p className="mt-3 text-sm text-[var(--dim)]">計測を終えてから、おあずけをはじめられます。</p>}
          <button type="button" className={"mt-4 " + primaryButton} disabled={!canStart}
            onClick={() => onStart(duration === "custom" ? { deadline } : { days: duration })}>
            おあずけをはじめる
          </button>
        </>
      )}
    </section>
  );
}
