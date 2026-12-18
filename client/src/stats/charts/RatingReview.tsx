import { useState, type ReactNode } from "react";
import { tokyoParts } from "../../records/dates";
import type { RecordItem } from "../../records/types";
import { ratingBreakdown, ratingLevels, type Range } from "../reviewData";
import { ChartCard } from "./ChartCard";
import { DailyRatingChart, ratingMetrics } from "./DailyRatingChart";

export function RatingReview({ records, range, period }: { records: RecordItem[]; range: Range; period: string }) {
  const metrics = ratingMetrics.map(({ field, ...metric }) => ({ ...metric, field, ...ratingBreakdown(records, field) }));
  const max = Math.max(1, ...metrics.flatMap(({ counts }) => [...counts.values()]));

  return (
    <ChartCard title="評価の内訳" description={`${period}・ととのい記録 ${records.length}件`}>
      <table aria-label="評価の内訳（件数）" className="mt-3 w-full table-fixed border-collapse text-left text-sm tabular-nums">
        <colgroup><col className="w-12" /><col /><col /></colgroup>
        <thead>
          <tr className="border-b border-[var(--border)]">
            <th scope="col" className="pb-2 text-xs text-[var(--dim)]">評価</th>
            {metrics.map(({ field, label, entered, missing }) => (
              <th scope="col" key={field} className="px-1 pb-2 align-top sm:px-3">
                {label}
                <span className="block text-xs font-normal leading-relaxed text-[var(--dim)]">
                  <span className="inline-block">入力 {entered}件</span>{" "}
                  <span className="inline-block">未入力 {missing}件</span>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ratingLevels.map((level) => (
            <tr key={level} className="border-b border-[var(--border)] last:border-b-0">
              <th scope="row" className="py-2">{level}</th>
              {metrics.map(({ field, color, counts }) => {
                const count = counts.get(level) ?? 0;
                return (
                  <td key={field} className="px-1 sm:px-3">
                    <div className="grid grid-cols-[minmax(0,1fr)_4ch] items-center gap-1.5 sm:gap-3">
                      <div aria-hidden="true" className="h-2.5 rounded-full bg-[var(--surface-soft)]">
                        <div className="h-full rounded-full" style={{ width: `${100 * count / max}%`, backgroundColor: color }} />
                      </div>
                      <span className="text-right font-bold">{count}</span>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Disclosure title="記録を見る"><RatingRecords records={records} /></Disclosure>
      <Disclosure title="日付別の推移"><DailyRatingChart records={records} range={range} /></Disclosure>
    </ChartCard>
  );
}

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="mt-2 border-t border-[var(--border)]" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">{title}</summary>
      {open && <div className="pb-2">{children}</div>}
    </details>
  );
}

function RatingRecords({ records }: { records: RecordItem[] }) {
  if (!records.length) return <p className="py-2 text-sm text-[var(--dim)]">この期間にととのい記録はありません。</p>;
  const ordered = [...records].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.id - a.id);
  return (
    <div role="region" aria-label="ととのいの記録一覧" tabIndex={0} className="max-h-72 overflow-auto rounded-xl">
      <table className="w-full border-collapse text-left text-xs tabular-nums sm:text-sm">
        <thead className="sticky top-0 bg-[var(--surface-soft)]">
          <tr>
            <th scope="col" className="px-2 py-2">日時</th>
            {ratingMetrics.map(({ field, label }) => <th scope="col" className="px-2 py-2" key={field}>{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {ordered.map((record) => {
            const { date, time } = tokyoParts(new Date(record.occurredAt));
            return (
              <tr key={record.id} className="border-b border-[var(--border)] last:border-b-0">
                <th scope="row" className="px-2 py-2 font-normal">
                  <time dateTime={record.occurredAt}>
                    <span className="inline-block">{date.replaceAll("-", "/")}</span>{" "}
                    <span className="inline-block">{time}</span>
                  </time>
                </th>
                {ratingMetrics.map(({ field }) => (
                  <td className="px-2 py-2" key={field}>
                    {record[field] ?? <span className="text-[var(--dim)]">未入力</span>}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
