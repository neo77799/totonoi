import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Stats } from "../calculateStats";
import type { ChartData } from "../useChartData";

export function RhythmCharts({ monthChart, gaps }: { monthChart: ChartData["monthChart"]; gaps: Stats["gaps"] }) {
  return (
    <>
      <h2 className="pt-2 text-base font-bold">リズム</h2>
      <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 font-bold">月ごとの回数</h2>
        <p className="mb-2 text-sm text-[var(--dim)]">
          直近6か月（今月は途中まで）・ <span className="font-bold text-[var(--accent-deep)]">ピンク＝ととのい</span> ・{" "}
          <span className="font-bold text-[var(--flame-deep)]">オレンジ＝ほてほて</span>
        </p>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthChart} margin={{ top: 24, right: 8, bottom: 0, left: -22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} domain={[0, "dataMax"]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(value, name) => [`${value ?? 0}回`, name === "urgeCount" ? "ほてほて" : "ととのい"]}
                contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
              />
              <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={22}>
                {monthChart.map((entry) => (
                  <Cell key={entry.label} fill={entry.current ? "var(--accent)" : "var(--chart-soft)"} />
                ))}
                <LabelList dataKey="count" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} />
              </Bar>
              <Bar dataKey="urgeCount" radius={[8, 8, 0, 0]} maxBarSize={22}>
                {monthChart.map((entry) => (
                  <Cell key={entry.label} fill={entry.current ? "var(--flame)" : "var(--chart-flame-soft)"} />
                ))}
                <LabelList dataKey="urgeCount" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
          {monthChart.map((m) => `${m.label} ととのい${m.count}回・ほてほて${m.urgeCount}回`).join(" ／ ")}
        </p>
      </div>

      <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 font-bold">ブランクの推移</h2>
        <p className="mb-2 text-sm text-[var(--dim)]">前回から何日空いたか（直近12回分）</p>
        {gaps.length === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">記録が2日分たまると、ここに間隔が出ます。</p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gaps.slice(-12)} margin={{ top: 24, right: 8, bottom: 0, left: -22 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} domain={[0, "dataMax"]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value ?? 0}日`, "ブランク"]}
                  contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                />
                <Bar dataKey="days" fill="var(--mint)" radius={[8, 8, 0, 0]} maxBarSize={28}><LabelList dataKey="days" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </>
  );
}
