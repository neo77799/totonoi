import { FlameIcon } from "../components/markers";
import type { Stats } from "./calculateStats";

export function StatsSummary({ stats }: { stats: Stats }) {
  return (
    <section aria-label="これまでのまとめ" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
      <h2 className="font-bold">これまでのまとめ</h2>
      <h3 className="mt-3 mb-1 text-sm font-bold text-[var(--accent-deep)]">ととのい</h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {[
          ["これまで", `${stats.total} 回`],
          ["今月（途中）", `${stats.monthCount} 回`],
          ["平均ペース", stats.avgGap == null ? "—" : `${stats.avgGap.toFixed(1)} 日ごと`],
          ["週あたり（28日）", `${stats.perWeek.toFixed(1)} 回`],
          ["最長ブランク", stats.longestGap == null ? "—" : `${stats.longestGap} 日`],
          ["前回から", stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : `${stats.sinceLast} 日`],
          ["じぶんで", `${stats.selfCount} 回`],
          ["あいてと", `${stats.partnerCount} 回`],
          ["量の平均", stats.avgAmount == null ? "—" : stats.avgAmount.toFixed(1)],
          ["気持ちよさ平均", stats.avgPleasure == null ? "—" : stats.avgPleasure.toFixed(1)],
        ].map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
            <dt className="text-[var(--dim)]">{label}</dt>
            <dd className="font-bold whitespace-nowrap">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-4 mb-1 flex items-center gap-1.5 text-sm font-bold text-[var(--flame-deep)]">
        <FlameIcon size={16} />ほてほて
      </h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {[
          ["ほてほて記録", `${stats.urgeTotal} 回`],
          ["度合いの平均", stats.avgUrgeLevel == null ? "—" : stats.avgUrgeLevel.toFixed(1)],
          ["24時間以内にととのった", stats.within24Rate == null ? "—" : `${Math.round(stats.within24Rate * 100)}%`],
          [
            "ととのうまで（中央値）",
            stats.medianWait == null ? "—" : stats.medianWait < 24 ? `約${Math.round(stats.medianWait)}時間` : `約${(stats.medianWait / 24).toFixed(1)}日`,
          ],
        ].map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2">
            <dt className="text-[var(--dim)]">{label}</dt>
            <dd className="font-bold whitespace-nowrap">{value}</dd>
          </div>
        ))}
      </dl>
      {stats.within24Total > 0 && (
        <p className="mt-2 text-xs text-[var(--dim)]">
          24時間の結果が確定した{stats.within24Total}件が割合の対象です。
        </p>
      )}
    </section>
  );
}
