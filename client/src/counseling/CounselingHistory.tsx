import { useState } from "react";
import { fmtDate, tokyoParts } from "../records/dates";
import { secondaryButton } from "../support/model";
import { counselingAnswerLabel, counselingQuestions } from "./questions";
import type { CounselingEntry } from "./useCounseling";

const clock = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

export function CounselingHistory({ entries, loading, failed, busy, onRetry, onEdit, onDelete }: {
  entries: readonly CounselingEntry[];
  loading: boolean;
  failed: boolean;
  busy: boolean;
  onRetry: () => void;
  onEdit: (entry: CounselingEntry) => void;
  onDelete: (entry: CounselingEntry) => Promise<boolean>;
}) {
  const [deleting, setDeleting] = useState<string>();
  const byDay = new Map<string, CounselingEntry[]>();
  for (const entry of entries) {
    const { date } = tokyoParts(new Date(entry.recordedAt));
    const group = byDay.get(date);
    if (group) group.push(entry);
    else byDay.set(date, [entry]);
  }

  if (loading) return <p role="status" className="text-sm text-[var(--dim)]">履歴を読み込んでいます。</p>;
  if (failed) return (
    <div role="alert" className="space-y-2 text-sm">
      <p>履歴を読み込めませんでした。</p>
      <button type="button" className={secondaryButton} onClick={onRetry}>もう一度読み込む</button>
    </div>
  );
  if (!entries.length) return <p className="text-sm text-[var(--dim)]">まだ保存した「今日のようす」はありません。</p>;

  return (
    <div className="space-y-4">
      {[...byDay].map(([date, day]) => (
        <section key={date} aria-label={`${date.slice(0, 4)}年${fmtDate(date)}`} className="space-y-2">
          <h3 className="text-sm font-bold">{date.slice(0, 4)}年{fmtDate(date)}</h3>
          <ul className="space-y-2">
            {day.map((entry) => {
              const time = clock.format(entry.recordedAt);
              const answered = counselingQuestions.filter(({ key }) => entry[key] != null);
              return (
                <li key={entry.id} className="rounded-2xl border border-[var(--border)] p-3">
                  <time dateTime={new Date(entry.recordedAt).toISOString()} className="font-bold tabular-nums">{time}</time>
                  {answered.length ? (
                    <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                      {answered.map((question) => (
                        <div key={question.key} className="flex flex-wrap items-baseline gap-x-2">
                          <dt className="text-[var(--dim)]">{question.label}</dt>
                          <dd>{counselingAnswerLabel(question, entry[question.key])}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : <p className="mt-2 text-sm text-[var(--dim)]">回答なし</p>}
                  {deleting === entry.id ? (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm">{time}の記録を削除しますか？</p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className={secondaryButton} disabled={busy} onClick={() => setDeleting(undefined)}>戻る</button>
                        <button type="button" className={secondaryButton + " text-[var(--accent-deep)]"} disabled={busy} onClick={async () => {
                          if (await onDelete(entry)) setDeleting(undefined);
                        }}>削除する</button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={secondaryButton} aria-label={`${time}の記録を訂正`} disabled={busy} onClick={() => onEdit(entry)}>訂正する</button>
                      <button type="button" className={secondaryButton} aria-label={`${time}の記録を削除`} disabled={busy} onClick={() => setDeleting(entry.id)}>削除</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
