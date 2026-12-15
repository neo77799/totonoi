/* 未来日時の確認トグル（シートの保存フッター用） */
export function FutureConfirm({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      className={`mb-3 flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-bold ${
        checked ? "bg-[var(--mint-soft)]" : "bg-[var(--test-bg)] text-[var(--test-text)]"
      }`}
      onClick={() => onChange(!checked)}
    >
      <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--surface)] text-base">
        {checked ? "✓" : ""}
      </span>
      未来の日時で記録することを確認しました
    </button>
  );
}
