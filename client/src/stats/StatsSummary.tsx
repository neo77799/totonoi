import { FlameIcon } from "../components/markers";
import type { Stats } from "./calculateStats";

export function StatsSummary({ stats, monthUrges, startDate }: { stats: Stats; monthUrges: number; startDate: string | null }) {
  return (
    <section aria-label="これまでのまとめ" className="mt-4 border-y border-[var(--border)] px-1 py-4">
      <h2 className="font-bold">これまでのまとめ</h2>
      <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center text-xs tabular-nums sm:gap-2">
        {[
          ["ととのい・今月", `${stats.monthCount}回`],
          ["前回から", stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : `${stats.sinceLast}日`],
          ["ほてほて・今月", `${monthUrges}回`],
        ].map(([label, value]) => (
          <div key={label} className="border-l border-[var(--border)] px-1 py-1 first:border-l-0">
            <dt className="text-[var(--dim)]">{label}</dt><dd className="mt-0.5 text-base font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <details className="mt-3 border-t border-[var(--border)]">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">詳しい集計</summary>
        <h3 className="mt-3 mb-1 text-sm font-bold text-[var(--selected-ink)]">ととのい</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {[
            [startDate ? "開始日以降" : "全期間", `${stats.total} 件`],
            ["今月（途中）", `${stats.monthCount} 回`],
            ["平均ペース", stats.avgGap == null ? "—" : `${stats.avgGap.toFixed(1)} 日ごと`],
            ["週あたり（28日）", stats.perWeek == null ? "—" : `${stats.perWeek.toFixed(1)} 回`],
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
        <h3 className="mt-4 mb-1 flex items-center gap-1.5 text-sm font-bold text-[var(--flame-ink)]">
          <FlameIcon size={16} />ほてほて <span className="text-xs font-normal text-[var(--dim)]">{startDate ? "開始日以降" : "全期間"}</span>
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
      </details>
    </section>
  );
}
