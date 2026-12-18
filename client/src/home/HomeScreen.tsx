import { useState, type ReactNode } from "react";
import { FlameIcon, ScaleIcon } from "../components/markers";
import { holdGreetingFor } from "./holdGreetings";
import { HoldOutcomeCard } from "./HoldOutcomeCard";
import type { HoldOutcome } from "./useHoldOutcome";
import { Totomaru } from "../mascot/Totomaru";
import type { Mood } from "../mascot/types";
import { dateKey, fmtShortDate } from "../records/dates";
import { buildTimeline } from "../records/timeline";
import { TimelineList } from "../records/TimelineList";
import type { RecordItem, UrgeItem, WeightItem } from "../records/types";
import type { Stats } from "../stats/calculateStats";
import { RestEntry } from "../support/rest/RestEntry";
import { formatSupportDate, remaining, type Hold, type Session } from "../support/model";
import { useClock } from "../support/useSupport";

function StampControl({ active, stamping, stampedToday, onStamp }: {
  active: boolean;
  stamping: boolean;
  stampedToday: boolean;
  onStamp: () => void;
}) {
  return (
    <>
      {active && <p id="stamp-hold-hint" className="mb-2 px-1 text-center text-xs font-medium text-[var(--dim)]">
        ここで記録すると、おあずけは終了して「失敗」になります。
      </p>}
      <button type="button" aria-describedby={active ? "stamp-hold-hint" : undefined} disabled={stamping} onClick={onStamp}
        className="w-full rounded-2xl bg-[var(--action)] px-3 py-3.5 text-xl font-bold text-[var(--action-ink)] transition active:scale-[0.98] disabled:opacity-60">
        {stamping ? "記録中…" : stampedToday ? "＋ もう1回ととのった" : "いまととのった"}
      </button>
    </>
  );
}

function TotomaruGreeting({ hold, now, mood, message, onNext }: {
  hold?: Hold;
  now: number;
  mood: Mood;
  message: string;
  onNext: () => void;
}) {
  const greetings = holdGreetingFor(hold, now);
  const [line, setLine] = useState(() => Math.floor(Math.random() * 10_000));
  const greeting = greetings?.[line % greetings.length];
  return (
    <div className="flex items-center gap-2">
      <div className="size-[4.5rem] shrink-0 sm:size-24">
        <Totomaru mood={greeting?.mood ?? mood} />
      </div>
      <button
        type="button"
        aria-label="ととまるのひとことを変える"
        className="relative min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition active:scale-[0.99]"
        onClick={() => greeting ? setLine((previous) => previous + 1) : onNext()}
      >
        <span className="absolute -left-1.5 top-1/2 size-3 -translate-y-1/2 rotate-45 border-b border-l border-[var(--border)] bg-[var(--surface)]" aria-hidden="true" />
        <span className="relative block break-words text-[15px] leading-relaxed font-bold">
          {greeting && hold ? greeting.text.replaceAll("{remaining}", remaining(hold.deadline - now)) : message}
        </span>
      </button>
    </div>
  );
}

export function HomeScreen({
  today, records, urges, stats, todayWeight, previousWeight, mood, message, stamping, hold, timeOffset,
  dailyIntention, profileControls, outcome, onDismissOutcome, onNextMessage, onStamp, onAddUrge, onAddWeight, onOpenHold, onOpenRest,
  timer, onOpenTimer, editRecord, editUrge,
}: {
  today: string;
  records: RecordItem[];
  urges: UrgeItem[];
  stats: Stats;
  todayWeight: number | undefined;
  previousWeight: WeightItem | null;
  dailyIntention?: ReactNode;
  profileControls?: ReactNode;
  mood: Mood;
  message: string;
  stamping: boolean;
  hold?: Hold;
  outcome?: HoldOutcome;
  onDismissOutcome: () => void;
  timeOffset: number;
  onNextMessage: () => void;
  onStamp: () => void;
  onAddUrge: () => void;
  onAddWeight: () => void;
  onOpenHold: () => void;
  onOpenRest: () => void;
  timer?: Session;
  onOpenTimer: () => void;
  editRecord: (record: RecordItem) => void;
  editUrge: (urge: UrgeItem) => void;
}) {
  const timeline = buildTimeline(records, urges);
  const todayItems = timeline.filter((i) => dateKey(new Date(i.at)) === today);
  const now = useClock(timeOffset, hold != null);
  const activeHold = hold?.status === "active" && hold.deadline > now ? hold : undefined;
  const timerBlocked = !!activeHold && !timer;
  /* 最近の記録は今日分を除いて重複させない */
  const recentItems = timeline.filter((i) => dateKey(new Date(i.at)) < today).slice(0, 5);

  return (
    <>
      <section className="space-y-3 pt-3">
        {outcome
          ? <HoldOutcomeCard key={`${outcome.mode}:${outcome.id}:${outcome.result}`} outcome={outcome} onDismiss={onDismissOutcome} />
          : <TotomaruGreeting hold={activeHold} now={now} mood={mood} message={message} onNext={onNextMessage} />}
        {activeHold && (
          <section aria-label="おあずけ中" className="rounded-2xl border border-[var(--hold-line-past)] bg-[var(--hold-panel)] p-3">
            <button type="button" onClick={onOpenHold} aria-label="おあずけの詳細を開く"
              className="mb-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1 text-left">
              <span>
                <span className="block text-sm font-bold">おあずけ中・あと{remaining(activeHold.deadline - now)}</span>
                <span className="block text-xs text-[var(--dim)]">終了予定 {formatSupportDate(activeHold.deadline)}</span>
              </span>
              <span aria-hidden="true">›</span>
            </button>
            <RestEntry hold={activeHold} offset={timeOffset} onOpen={onOpenRest} compact />
          </section>
        )}
        <div><StampControl active={Boolean(activeHold)} stamping={stamping} stampedToday={stats.todayCount > 0} onStamp={onStamp} /></div>
        <button type="button" onClick={onOpenTimer} disabled={timerBlocked}
          aria-labelledby="home-timer-label"
          aria-describedby={timerBlocked ? "home-timer-hint" : undefined}
          className="flex min-h-11 w-full flex-wrap items-center justify-center gap-x-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-bold transition active:scale-[0.99] disabled:opacity-70">
          <span id="home-timer-label">{timer?.state === "running" ? "計測に戻る" : timer?.state === "stopped" ? "計測を保存する" : "タイマーではかる"}</span>
          {timerBlocked && <span id="home-timer-hint" className="text-xs font-normal text-[var(--dim)]">おあずけが終わったら使えます</span>}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onAddUrge}
            className="flex min-w-0 flex-col items-center gap-0.5 rounded-2xl bg-[var(--flame-soft)] px-2 py-2 transition active:scale-[0.98]"
          >
            <FlameIcon size={20} />
            <span className="text-sm font-bold text-[var(--flame-ink)]">今ほてほてしてる</span>
            <span className="text-[11px] font-bold text-[var(--dim)]">
              {stats.todayUrgeCount > 0
                ? `今日${stats.todayUrgeCount}回・最新Lv${stats.todayUrgeLevel}`
                : "タップで度合いを選ぶ"}
            </span>
          </button>
          <button
            type="button"
            onClick={onAddWeight}
            className="flex min-w-0 flex-col items-center gap-0.5 rounded-2xl bg-[var(--mint-soft)] px-2 py-2 transition active:scale-[0.98]"
          >
            <ScaleIcon size={20} />
            <span className="text-sm font-bold text-[var(--mint-deep)]">体重を記録</span>
            <span className="text-[11px] font-bold text-[var(--dim)]">
              {todayWeight != null
                ? `今日 ${todayWeight}kg`
                : previousWeight
                  ? `前回 ${previousWeight.kg}kg（${fmtShortDate(previousWeight.date)}）`
                  : "タップで入力"}
            </span>
          </button>
        </div>
      </section>

      {dailyIntention}
      <dl aria-label="リズムのまとめ" className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-b border-[var(--border)] px-1 pb-3 text-sm tabular-nums">
        <div className="flex gap-1.5"><dt className="text-[var(--dim)]">今月</dt><dd className="font-bold">{stats.monthCount}回</dd></div>
        <div className="flex gap-1.5"><dt className="text-[var(--dim)]">前回から</dt>
          <dd className="font-bold">{stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : `${stats.sinceLast}日`}</dd>
        </div>
      </dl>

      <section aria-label="今日の記録" className="mt-4 px-1">
        <h2 className="mb-1 font-bold">今日の記録</h2>
        {todayItems.length === 0 ? (
          <p className="py-2 text-sm text-[var(--dim)]">まだ記録はありません。気が向いたときに、ゆるっとどうぞ。</p>
        ) : (
          <TimelineList items={todayItems} onEdit={editRecord} onEditUrge={editUrge} />
        )}
      </section>

      {profileControls}

      {recentItems.length > 0 && (
        <section aria-label="最近の記録" className="mt-4 border-t border-[var(--border)] px-1 pt-4">
          <h2 className="mb-1 font-bold">最近の記録<span className="ml-2 text-xs font-bold text-[var(--dim)]">今日より前</span></h2>
          <TimelineList items={recentItems} showDate onEdit={editRecord} onEditUrge={editUrge} />
        </section>
      )}
    </>
  );
}
