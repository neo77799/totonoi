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
import { HoldStatus } from "../support/HoldPanel";
import { RestEntry } from "../support/rest/RestEntry";
import { remaining, type Hold } from "../support/model";
import { useClock } from "../support/useSupport";

function StampControl({ hold, offset, stamping, stampedToday, onStamp }: {
  hold?: Hold;
  offset: number;
  stamping: boolean;
  stampedToday: boolean;
  onStamp: () => void;
}) {
  const now = useClock(offset, hold != null);
  const active = hold && hold.deadline > now;
  return (
    <>
      {active && <p id="stamp-hold-hint" className="mt-2 mb-1 text-center text-xs font-medium text-[var(--dim)]">
        ここで記録すると、おあずけは終了して「失敗」になります。
      </p>}
      <button type="button" aria-describedby={active ? "stamp-hold-hint" : undefined} disabled={stamping} onClick={onStamp}
        className="w-full rounded-full bg-[var(--accent)] py-4 text-xl font-bold text-[var(--on-accent)] shadow-md transition active:scale-[0.98] disabled:opacity-60">
        {stamping ? "記録中…" : stampedToday ? "＋ もう1回ととのった" : "いまととのった"}
      </button>
    </>
  );
}

function TotomaruGreeting({ hold, offset, mood, message, onNext }: {
  hold?: Hold;
  offset: number;
  mood: Mood;
  message: string;
  onNext: () => void;
}) {
  const now = useClock(offset, hold != null);
  const greetings = holdGreetingFor(hold, now);
  const [line, setLine] = useState(() => Math.floor(Math.random() * 10_000));
  const greeting = greetings?.[line % greetings.length];
  return (
    <div className="flex items-end gap-2">
      <div className="h-24 w-24 shrink-0 sm:h-32 sm:w-32">
        <Totomaru mood={greeting?.mood ?? mood} />
      </div>
      <button
        type="button"
        aria-label="ととまるのひとことを変える"
        className="relative mb-3 min-w-0 flex-1 rounded-3xl bg-[var(--surface)] p-3.5 text-left shadow-sm transition active:scale-[0.99]"
        onClick={() => greeting ? setLine((previous) => previous + 1) : onNext()}
      >
        <span className="absolute -left-2 bottom-6 h-4 w-4 rotate-45 bg-[var(--surface)]" aria-hidden="true" />
        <span className="relative block break-words text-[15px] leading-relaxed font-bold">
          {greeting && hold ? greeting.text.replaceAll("{remaining}", remaining(hold.deadline - now)) : message}
        </span>
      </button>
    </div>
  );
}

export function HomeScreen({
  today, records, urges, stats, todayWeight, previousWeight, mood, message, stamping, hold, timeOffset,
  dailyIntention, profileControls, outcome, onDismissOutcome, onNextMessage, onStamp, onAddUrge, onAddWeight, onOpenHold, onOpenRest, editRecord, editUrge,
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
  editRecord: (record: RecordItem) => void;
  editUrge: (urge: UrgeItem) => void;
}) {
  const timeline = buildTimeline(records, urges);
  const todayItems = timeline.filter((i) => dateKey(new Date(i.at)) === today);
  /* 最近の記録は今日分を除いて重複させない */
  const recentItems = timeline.filter((i) => dateKey(new Date(i.at)) < today).slice(0, 5);

  return (
    <>
      <section className="pt-3">
        <TotomaruGreeting hold={hold} offset={timeOffset} mood={mood} message={message} onNext={onNextMessage} />

        {profileControls}
        {dailyIntention}
        {outcome && <HoldOutcomeCard key={`${outcome.mode}:${outcome.id}:${outcome.result}`} outcome={outcome} onDismiss={onDismissOutcome} />}
        {hold && <HoldStatus hold={hold} offset={timeOffset} onOpen={onOpenHold} />}
        {hold && <RestEntry hold={hold} offset={timeOffset} onOpen={onOpenRest} />}
        <StampControl hold={hold} offset={timeOffset} stamping={stamping} stampedToday={stats.todayCount > 0} onStamp={onStamp} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onAddUrge}
            className="flex flex-col items-center gap-0.5 rounded-3xl bg-[var(--flame-soft)] px-2 py-3 shadow-sm transition active:scale-[0.98]"
          >
            <FlameIcon size={24} />
            <span className="text-[15px] font-bold whitespace-nowrap text-[var(--flame-deep)]">今ほてほてしてる</span>
            <span className="text-[11px] font-bold text-[var(--dim)]">
              {stats.todayUrgeCount > 0
                ? `今日${stats.todayUrgeCount}回・最新Lv${stats.todayUrgeLevel}`
                : "タップで度合いを選ぶ"}
            </span>
          </button>
          <button
            type="button"
            onClick={onAddWeight}
            className="flex flex-col items-center gap-0.5 rounded-3xl bg-[var(--mint-soft)] px-2 py-3 shadow-sm transition active:scale-[0.98]"
          >
            <ScaleIcon size={24} />
            <span className="text-[15px] font-bold whitespace-nowrap text-[var(--mint-deep)]">体重を記録</span>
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

      <section aria-label="リズムのまとめ" className="mt-5 grid grid-cols-2 gap-2">
        {[
          { label: "今月", value: `${stats.monthCount}`, unit: "回" },
          {
            label: "前回から",
            value: stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : `${stats.sinceLast}`,
            unit: stats.sinceLast != null && stats.sinceLast > 0 ? "日" : "",
          },
        ].map((tile) => (
          <div key={tile.label} className="rounded-3xl bg-[var(--surface)] px-2 py-3 text-center shadow-sm">
            <p className="text-xs font-bold text-[var(--dim)]">{tile.label}</p>
            <p className="mt-0.5 text-xl leading-tight font-bold">
              {tile.value}
              <span className="ml-0.5 text-xs font-bold text-[var(--dim)]">{tile.unit}</span>
            </p>
          </div>
        ))}
      </section>

      <section aria-label="今日の記録" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 font-bold">今日の記録</h2>
        {todayItems.length === 0 ? (
          <p className="py-2 text-sm text-[var(--dim)]">まだ記録はありません。気が向いたときに、ゆるっとどうぞ。</p>
        ) : (
          <TimelineList items={todayItems} onEdit={editRecord} onEditUrge={editUrge} />
        )}
      </section>

      {recentItems.length > 0 && (
        <section aria-label="最近の記録" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
          <h2 className="mb-1 font-bold">最近の記録<span className="ml-2 text-xs font-bold text-[var(--dim)]">今日より前</span></h2>
          <TimelineList items={recentItems} showDate onEdit={editRecord} onEditUrge={editUrge} />
        </section>
      )}
    </>
  );
}
