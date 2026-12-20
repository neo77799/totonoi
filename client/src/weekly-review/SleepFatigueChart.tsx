import { counselingQuestions } from "../counseling/questions";
import type { WeeklyReviewChartData } from "./useWeeklyReviews";

const weekdays = ["月", "火", "水", "木", "金", "土", "日"];
export const restChartIds = { sleep: "sleep-days", fatigue: "fatigue-days" } as const;

function valuesByDay(chart?: WeeklyReviewChartData) {
  return new Map(chart?.labels.map((day, index) => [day, chart.series[0]?.values[index] ?? null]));
}

export function SleepFatigueChart({ sleep, fatigue }: { sleep?: WeeklyReviewChartData; fatigue?: WeeklyReviewChartData }) {
  const rows = [
    { metric: "sleep", label: "睡眠", hue: "var(--mint-deep)", values: valuesByDay(sleep) },
    { metric: "fatigue", label: "疲れ", hue: "var(--drop)", values: valuesByDay(fatigue) },
  ];
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2 py-3 sm:px-4">
      <table className="w-full table-fixed border-collapse text-center text-xs tabular-nums">
        <caption className="mb-2 text-left text-base font-bold">睡眠と疲れの日平均</caption>
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface-soft)]">
            <th scope="col" className="w-11"><span className="sr-only">項目</span></th>
            {weekdays.map((day) => <th key={day} scope="col" className="py-2" aria-label={`${day}曜日`}>{day}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ metric, label, hue, values }) => (
            <tr key={metric} className="border-b border-[var(--border)]">
              <th scope="row" className="py-2 text-left">{label}</th>
              {weekdays.map((day) => {
                const value = values.get(day);
                return <td key={day} className="px-px py-2">{value == null
                  ? <><span aria-hidden="true" className="text-[var(--dim)]">—</span><span className="sr-only">この総評に表示する記録なし</span></>
                  : <span className="mx-auto block w-full max-w-10 rounded-md font-bold"
                    style={{ backgroundColor: `color-mix(in srgb, ${hue} ${4 + value * 3}%, var(--surface))` }}>{value}</span>}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 space-y-1 text-xs text-[var(--dim)]">
        {rows.map(({ metric, label }) => {
          const scale = counselingQuestions.find(({ key }) => key === metric)?.labels;
          return <p key={metric}><strong>{label}</strong>　1 {scale?.[0]} ／ 5 {scale?.[4]}</p>;
        })}
        <p>— この総評に表示する記録がありません</p>
      </div>
    </div>
  );
}
