import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FlameIcon } from "../../components/markers";
import { URGE_LABELS } from "../../records/labels";
import type { Stats } from "../calculateStats";
import type { ChartData } from "../useChartData";

export function UrgeCharts({ urgeChart, stats }: { urgeChart: ChartData["urgeChart"]; stats: Stats }) {
  return (
    <>
      <h2 className="pt-2 text-base font-bold">ソワソワ</h2>
      <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 flex items-center gap-2 font-bold">
          <FlameIcon size={20} />
          ソワソワ度の推移
        </h2>
        <p className="mb-2 text-sm text-[var(--dim)]">直近20回分のソワソワ度（1〜5）</p>
        {urgeChart.length === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">
            ホームの「今ソワソワしてる」から記録すると、ここに推移が出ます。
          </p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={urgeChart} margin={{ top: 24, right: 12, bottom: 0, left: -26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`Lv${value ?? ""}（${URGE_LABELS[Number(value)] ?? ""}）`, "ソワソワ度"]}
                  contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                />
                <Line type="monotone" dataKey="level" stroke="var(--flame)" strokeWidth={3} dot={{ r: 4, fill: "var(--flame)" }}><LabelList dataKey="level" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 font-bold">ブランクとソワソワ度の関係</h2>
        <p className="mb-2 text-sm text-[var(--dim)]">前回ととのってから何日目のソワソワかで分けた、度合いの平均</p>
        {stats.blankVsUrge.every((b) => b.count === 0) ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">ととのい記録のあとにソワソワを記録すると、ここに関係が出ます。</p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.blankVsUrge} margin={{ top: 24, right: 8, bottom: 0, left: -26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value, _name, item) => [
                    item?.payload?.count ? `平均 Lv${value}（${item.payload.count}回）` : "記録なし",
                    "ソワソワ度",
                  ]}
                  contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                />
                <Bar dataKey="avgLevel" fill="var(--flame)" radius={[8, 8, 0, 0]} maxBarSize={44}><LabelList dataKey="avgLevelLabel" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
          {stats.blankVsUrge.map((b) => `${b.label}：${b.count ? `平均${b.avgLevelLabel}（${b.count}回）` : "記録なし"}`).join(" ／ ")}
        </p>
      </div>

      <div className="rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-1 font-bold">ソワソワから、ととのうまで</h2>
        <p className="mb-2 text-sm text-[var(--dim)]">
          ソワソワ記録のあと、次にととのうまでの時間
          {stats.pendingUrges > 0 && `（まだととのっていないソワソワが${stats.pendingUrges}回あります）`}
        </p>
        {stats.waitCount === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">ソワソワのあとにととのうと、ここに待ち時間が出ます。</p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.waitBuckets} margin={{ top: 24, right: 8, bottom: 0, left: -22 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--dim)" }} axisLine={false} tickLine={false} interval={0} />
                <YAxis allowDecimals={false} domain={[0, "dataMax"]} tick={{ fontSize: 12, fill: "var(--dim)" }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value ?? 0}回`, "回数"]}
                  contentStyle={{ borderRadius: 16, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}
                />
                <Bar dataKey="count" fill="var(--accent)" radius={[8, 8, 0, 0]} maxBarSize={40}><LabelList dataKey="count" position="top" style={{ fontSize: 11, fill: "var(--dim)", fontWeight: 700 }} /></Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </>
  );
}
