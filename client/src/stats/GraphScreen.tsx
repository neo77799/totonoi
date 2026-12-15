import { RhythmCharts } from "./charts/RhythmCharts";
import { UrgeCharts } from "./charts/UrgeCharts";
import { WeightChart } from "./charts/WeightChart";
import type { Stats } from "./calculateStats";
import { StatsSummary } from "./StatsSummary";
import type { ChartData } from "./useChartData";

export function GraphScreen({ stats, monthChart, urgeChart, weightChart }: { stats: Stats } & ChartData) {
  return (
    <>
      <StatsSummary stats={stats} />
      <section aria-label="グラフ" className="mt-4 space-y-4">
        <RhythmCharts monthChart={monthChart} gaps={stats.gaps} />
        <UrgeCharts urgeChart={urgeChart} stats={stats} />
        <WeightChart weightChart={weightChart} />
      </section>
      <p className="mt-8 text-center text-sm text-[var(--dim)]">ととまると一緒に、ゆるっとリズムを整えよう。</p>
    </>
  );
}
