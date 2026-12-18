export function RecordsStatus({ loading, failed, onRetry }: { loading: boolean; failed: boolean; onRetry: () => void }) {
  return (
    <>
      {loading && !failed && (
        <div role="status" aria-label="読み込み中" className="pt-4">
          <div className="flex items-end gap-2">
            <div className="h-24 w-24 shrink-0 animate-pulse rounded-[28px] bg-[var(--surface-soft)]" />
            <div className="mb-4 h-20 flex-1 animate-pulse rounded-3xl bg-[var(--surface)]" />
          </div>
          <div className="mt-4 h-14 animate-pulse rounded-full bg-[var(--surface-soft)]" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="h-[92px] animate-pulse rounded-3xl bg-[var(--surface)]" />
            <div className="h-[92px] animate-pulse rounded-3xl bg-[var(--surface)]" />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <div className="h-20 animate-pulse rounded-3xl bg-[var(--surface)]" />
            <div className="h-20 animate-pulse rounded-3xl bg-[var(--surface)]" />
          </div>
          <p className="mt-4 text-center text-sm text-[var(--dim)]">ととまるが記録を持ってきています…</p>
        </div>
      )}
      {failed && (
        <div role="alert" className="mt-10 text-center">
          <p className="text-sm font-bold text-[var(--accent-deep)]">読み込みに失敗しました。</p>
          <button type="button" className="mt-3 rounded-full bg-[var(--action)] px-6 py-3 text-sm font-bold text-[var(--action-ink)]" onClick={onRetry}>
            もう一度読み込む
          </button>
        </div>
      )}
    </>
  );
}
