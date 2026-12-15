import type { RecordItem } from "../../records/types";
import { duration, formatSupportDate, type SupportData } from "../../support/model";
import { dayMs, holdRows, otomoCounts, recordPoints, sessionRows, type Range } from "../reviewData";
import { ChartCard } from "./ChartCard";
import { RankTimeline } from "./RankTimeline";

const percent = (part: number, total: number) => total ? 100 * part / total : 0;

export function TotonoiReview({ records, range }: { records: RecordItem[]; range: Range }) {
  const amount = recordPoints(records, "amount");
  const pleasure = recordPoints(records, "pleasure");
  const groups = otomoCounts(records);
  const max = Math.max(0, ...groups.map((group) => group.total));
  const otomoTotal = groups.reduce((total, group) => total + group.total, 0);
  const otomoEntered = groups.reduce((total, group) => total + (group.entered ? group.total : 0), 0);
  return (
    <section aria-label="ととのいの振り返り" className="mt-4 grid gap-4">
      <RankTimeline title="量の推移" points={amount} total={records.length} range={range} color="var(--drop)" />
      <RankTimeline title="気持ちよさの推移" points={pleasure} total={records.length} range={range} color="var(--accent-deep)" />
      <ChartCard title="おとも別の記録" description={`おともを入力 ${otomoEntered}件 / 対象 ${otomoTotal}件`}
        table={groups.length ? { columns: ["おとも（記録時の名前）", "回数", "量の入力", "気持ちよさの入力"], rows: groups.map((group) => [
          [...group.labels].map(([label, count]) => group.labels.size > 1 ? `${label}（${count}回）` : label).join("、"),
          group.total, group.amountCount, group.pleasureCount,
        ]) } : undefined}>
        {groups.length ? (
          <ul className="my-3 max-h-72 space-y-3 overflow-y-auto">
            {groups.map((group) => (
              <li key={group.key}>
                <p className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="min-w-0 break-words font-bold">{group.name}</span>
                  <span className="shrink-0 tabular-nums">{group.total}回</span>
                </p>
                <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-[var(--surface-soft)]">
                  <div style={{ width: `${percent(group.total, max)}%` }} className="h-full rounded-full bg-[var(--accent)]" />
                </div>
                {group.labels.size > 1 && (
                  <p className="mt-1 break-words text-xs text-[var(--dim)]">記録時の名前 {Array.from(group.labels.keys()).join("、")}</p>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="py-5 text-sm text-[var(--dim)]">この期間におとも集計の対象になる記録はありません。</p>}
      </ChartCard>
    </section>
  );
}

const statusLabels = {
  achieved: "達成",
  failed: "失敗",
  ended: "途中終了",
  active: "進行中",
};

function holdDuration(milliseconds: number) {
  const days = Math.floor(milliseconds / dayMs);
  const hours = Math.floor(milliseconds % dayMs / 3_600_000);
  const minutes = Math.floor(milliseconds % 3_600_000 / 60_000);
  if (!days && !hours && !minutes) return "1分未満";
  return `${days ? `${days}日` : ""}${hours ? `${hours}時間` : ""}${!days && minutes ? `${minutes}分` : ""}`;
}

export function SupportReview({ support, range, now }: { support: SupportData; range: Range; now: number }) {
  const periods = holdRows(support.holds, range, now);
  const sessions = sessionRows(support.sessions, range);
  const achieved = periods.filter((period) => period.status === "achieved").length;
  const failed = periods.filter((period) => period.status === "failed").length;
  const settled = achieved + failed;
  const counts = [
    ["達成", achieved], ["失敗", failed], ["途中終了", periods.filter((period) => period.status === "ended").length],
    ["進行中", periods.filter((period) => period.status === "active").length],
  ] as const;
  const maxHold = Math.max(0, ...periods.map((period) => period.duration));
  const maxSession = Math.max(0, ...sessions.map((session) => session.elapsed));
  return (
    <section aria-label="おあずけと計測" className="mt-4 grid gap-4">
      <ChartCard title="おあずけの結果と継続時間"
        description={settled ? `達成率 ${Math.round(percent(achieved, settled))}%（達成 ${achieved} / 達成・失敗 ${settled}件）` : "達成・失敗がまだありません。"}
        table={periods.length ? { columns: ["開始日時", "結果", "継続時間"], rows: periods.map((period) => [
          formatSupportDate(period.startedAt), statusLabels[period.status], holdDuration(period.duration),
        ]) } : undefined}>
        {periods.length ? (
          <>
            <dl className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {counts.map(([label, count]) => (
                <div key={label} className="rounded-2xl bg-[var(--surface-soft)] p-2 text-center">
                  <dt className="text-xs text-[var(--dim)]">{label}</dt><dd className="text-sm font-bold tabular-nums">{count}件</dd>
                </div>
              ))}
            </dl>
            <ul className="my-3 max-h-64 space-y-3 overflow-y-auto">
              {periods.map((period) => (
                <li key={period.id}>
                  <p className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums">
                    <span>{formatSupportDate(period.startedAt)} <strong>{statusLabels[period.status]}</strong></span>
                    <span>{holdDuration(period.duration)}</span>
                  </p>
                  <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-[var(--surface-soft)]">
                    <div style={{ width: `${percent(period.duration, maxHold)}%` }} className="h-full rounded-full bg-[var(--hold-line)]" />
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="py-5 text-sm text-[var(--dim)]">この期間におあずけはありません。</p>}
      </ChartCard>
      <ChartCard title="計測とクールダウンの内訳" description={`保存した計測 ${sessions.length}件（計測のみ ${sessions.filter((session) => !session.recorded).length}件）`}
        table={sessions.length ? { columns: ["終了日時", "保存方法", "全体", "クールダウン"], rows: sessions.map((session) => [
          formatSupportDate(session.time), session.recorded ? "ととのい" : "計測のみ", duration(session.elapsed), duration(session.cooldown),
        ]) } : undefined}>
        {sessions.length ? (
          <>
            <ul aria-label="凡例" className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--dim)]">
              <li className="flex items-center gap-1"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[var(--accent)]" />通常の計測</li>
              <li className="flex items-center gap-1"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[var(--drop)]" />クールダウン</li>
            </ul>
            <ul className="my-3 max-h-64 space-y-3 overflow-y-auto">
              {sessions.map((session) => (
                <li key={session.id}>
                  <p className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums">
                    <span>{formatSupportDate(session.time)} <strong>{session.recorded ? "ととのい" : "計測のみ"}</strong></span>
                    <span>全体 {duration(session.elapsed)} / クールダウン {duration(session.cooldown)}</span>
                  </p>
                  <div aria-hidden="true" className="mt-1 flex h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
                    <span style={{ width: `${percent(session.elapsed - session.cooldown, maxSession)}%` }} className="bg-[var(--accent)]" />
                    <span style={{ width: `${percent(session.cooldown, maxSession)}%` }} className="bg-[var(--drop)]" />
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="py-5 text-sm text-[var(--dim)]">この期間に保存された計測はありません。</p>}
      </ChartCard>
    </section>
  );
}
