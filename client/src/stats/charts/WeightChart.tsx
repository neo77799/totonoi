import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartData } from "../useChartData";

export function WeightChart({ weightChart }: { weightChart: ChartData["weightChart"] }) {
  return (
    <>
      <h2 className="pt-2 text-base font-bold">からだ</h2>
      <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 font-bold">体重の推移</h2>
        <p className="mb-2 text-sm text-[var(--dim)]">記録した日すべて（{weightChart.length}日分）</p>
        {weightChart.length < 2 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">
            {weightChart.length === 1
              ? `最新の体重は ${weightChart[0]?.kg}kg です。もう1日分記録するとグラフになります。`
              : "体重を記録すると、ここに推移が出ます。"}
          </p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weightChart} margin={{ top: 24, right: 24, bottom: 0, left: -14 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis
                  domain={[(dataMin: number) => Math.floor(dataMin - 1), (dataMax: number) => Math.ceil(dataMax + 1)]}
                  tick={{ fontSize: 12, fill: "var(--dim)" }}
                  axisLine={false}
                  tickLine={false}
                  unit="kg"
                />
                <Tooltip
                  formatter={(value) => [`${value ?? ""}kg`, "体重"]}
                  contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                />
                <Line type="monotone" dataKey="kg" stroke="var(--mint)" strokeWidth={3} dot={{ r: 4, fill: "var(--mint)" }}><LabelList dataKey="kg" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </>
  );
}
