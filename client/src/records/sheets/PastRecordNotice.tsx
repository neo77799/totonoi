export function PastRecordNotice({ datetime, startDate }: { datetime: string; startDate: string | null }) {
  if (!startDate || !datetime || datetime.slice(0, 10) >= startDate) return null;
  return <p className="my-2 text-sm text-[var(--dim)]">過去の記録として残します。</p>;
}
