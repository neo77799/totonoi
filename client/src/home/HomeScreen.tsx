import { useState, type ReactNode } from "react";
import { FlameIcon, ScaleIcon } from "../components/markers";
import { holdGreetingFor } from "./holdGreetings";
import { HoldOutcomeCard } from "./HoldOutcomeCard";
import type { HoldOutcome } from "./useHoldOutcome";
import { Totomaru } from "../mascot/Totomaru";
import type { Mood } from "../mascot/types";
import { HomeHistory } from "./HomeHistory";
import { HomeOverview } from "./HomeOverview";
import { dateKey } from "../records/dates";
import type { RecordItem, UrgeItem, WeightItem } from "../records/types";
import { dailyUrgeAverage } from "../records/urgeAverage";
import type { Stats } from "../stats/calculateStats";
import { RestEntry } from "../support/rest/RestEntry";
import { formatSupportDate, remaining, type Hold, type Session } from "../support/model";
import { useClock } from "../support/useSupport";

function withoutRepeatedGap(message: string) {
  const sentences = message.match(/[^。！？]+[。！？]*/g);
  if (!sentences || sentences.length < 2) return message;
  const relevant = sentences.filter((sentence) => !/(前回から\d+日|\d+日(?:ぶり|空い|過ぎ|経っ))/.test(sentence));
  return relevant.length ? relevant.join("") : message;
}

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
        className="w-full rounded-2xl bg-[var(--action)] px-3 py-3.5 text-xl font-extrabold text-[var(--action-ink)] transition active:scale-[0.98] disabled:opacity-60 sm:py-4 sm:text-2xl">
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
    <div className="flex w-full min-w-0 items-center gap-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 sm:gap-4 sm:px-3 sm:py-2.5">
      <div className="size-11 shrink-0 sm:size-13">
        <Totomaru mood={greeting?.mood ?? mood} />
      </div>
      <button type="button" aria-label="ととまるのひとことを変える"
        onClick={() => greeting ? setLine((previous) => previous + 1) : onNext()}
        className="min-h-11 min-w-0 flex-1 border-l border-[var(--border)] py-1 pl-3 text-left text-sm leading-snug font-semibold break-words sm:pl-4">
        {greeting && hold ? greeting.text.replaceAll("{remaining}", remaining(hold.deadline - now)) : withoutRepeatedGap(message)}
      </button>
    </div>
  );
}

export function HomeScreen({
  today, records, urges, stats, weights, mood, message, stamping, hold, timeOffset,
  dailyIntention, profileControls, outcome, onDismissOutcome, onNextMessage, onStamp, onAddUrge, onAddWeight, onOpenHold, onOpenRest,
  timer, onOpenTimer, onOpenHistory, editRecord, editUrge,
}: {
  today: string;
  records: RecordItem[];
  urges: UrgeItem[];
  stats: Stats;
  weights: WeightItem[];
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
  onOpenHistory: () => void;
  editRecord: (record: RecordItem) => void;
  editUrge: (urge: UrgeItem) => void;
}) {
  const now = useClock(timeOffset, hold != null);
  const activeHold = hold?.status === "active" && hold.deadline > now ? hold : undefined;
  const timerBlocked = !!activeHold && !timer;
  const timerLabel = timer?.state === "running" ? "計測に戻る"
    : timer?.state === "stopped" ? "計測結果を確認" : "タイマーではかる";
  const currentTime = Date.now() + timeOffset;
  const todayUrgeAverage = dailyUrgeAverage(urges.filter(({ occurredAt }) => {
    const date = new Date(occurredAt);
    return date.getTime() <= currentTime && dateKey(date) === today;
  }));
  const measuredToday = weights.some(({ date }) => date === today);
  const control = "flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] px-1.5 py-2 text-left text-xs font-bold leading-snug transition active:scale-[0.98] sm:min-h-14 sm:gap-2 sm:text-sm";

  return (
    <div className="space-y-3 pt-3">
      <HomeOverview today={today} weights={weights} stats={stats} />
      <section aria-label="記録する" className="space-y-2">
        <StampControl active={Boolean(activeHold)} stamping={stamping} stampedToday={stats.todayCount > 0} onStamp={onStamp} />
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={onOpenTimer} disabled={timerBlocked} aria-labelledby="home-timer-label"
            aria-describedby={timerBlocked ? "home-timer-hint" : undefined}
            className={`${control} bg-[var(--surface)] disabled:opacity-70 ${timer ? "text-[var(--mint-deep)]" : ""}`}>
            <svg width="19" height="19" className="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="14" r="7" /><path d="M10 3h4m-2 8v3l2 1.5M17.5 7.5l1.5-1.5" />
            </svg>
            <span id="home-timer-label" className={timer ? undefined : "max-[359px]:sr-only"}>{timerLabel}</span>
            {!timer && <span aria-hidden="true" className="min-[360px]:hidden">タイマー</span>}
          </button>
          <button type="button" onClick={onAddUrge} className={`${control} bg-[var(--surface)] text-[var(--flame-ink)]`}>
            <span className="shrink-0"><FlameIcon size={19} /></span>
            <span>
              <span className="block">ほてほて</span>
              {todayUrgeAverage != null && <span className="block whitespace-nowrap text-[10px] font-medium">平均 Lv{todayUrgeAverage}</span>}
            </span>
          </button>
          <button type="button" onClick={onAddWeight} aria-label="体重を記録" aria-describedby="home-weight-status"
            className={`${control} text-[var(--mint-deep)] ${measuredToday ? "bg-[var(--mint-soft)]" : "bg-[var(--surface)]"}`}>
            <span className="shrink-0"><ScaleIcon size={19} /></span>
            <span>
              <span aria-hidden="true" className="max-[359px]:hidden">体重を記録</span>
              <span aria-hidden="true" className="min-[360px]:hidden">体重</span>
              <span id="home-weight-status" className={`flex items-center gap-0.5 whitespace-nowrap text-[10px] ${measuredToday ? "font-bold" : "font-medium text-[var(--dim)]"}`}>
                {measuredToday && <svg aria-hidden="true" width="10" height="10" viewBox="0 0 12 12" fill="none"
                  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m2.5 6 2 2L9.5 3" />
                </svg>}
                {measuredToday ? "計測済み" : "未計測"}
              </span>
            </span>
          </button>
        </div>
        {activeHold && (
          <section aria-label="おあずけ中" className="rounded-xl border border-[var(--hold-line-past)] bg-[var(--hold-panel)] px-2.5 py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <button type="button" onClick={onOpenHold} aria-label="おあずけの詳細を開く"
                className="min-h-11 flex-1 rounded-lg px-1 text-left">
                <span className="block text-xs font-bold">おあずけ中・あと{remaining(activeHold.deadline - now)}</span>
                <span className="block text-[11px] text-[var(--dim)]">終了予定 {formatSupportDate(activeHold.deadline)}</span>
              </button>
              <div className="w-full min-[350px]:w-auto"><RestEntry hold={activeHold} offset={timeOffset} onOpen={onOpenRest} compact /></div>
            </div>
            {timerBlocked && <p id="home-timer-hint" className="px-1 pb-1 text-xs text-[var(--dim)]">タイマーはおあずけが終わったら使えます。</p>}
          </section>
        )}
      </section>
      {outcome
        ? <HoldOutcomeCard key={`${outcome.mode}:${outcome.id}:${outcome.result}`} outcome={outcome} onDismiss={onDismissOutcome} />
        : <TotomaruGreeting hold={activeHold} now={now} mood={mood} message={message} onNext={onNextMessage} />}
      {dailyIntention}
      <HomeHistory key={today} today={today} now={now} records={records} urges={urges} onOpenHistory={onOpenHistory}
        onEdit={editRecord} onEditUrge={editUrge} />
      {profileControls}
    </div>
  );
}
