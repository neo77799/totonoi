import type { Ref } from "react";
import type { Mode } from "../records/types";

export function AppHeader({ mode, onSettings, settingsButton }: {
  mode: Mode;
  onSettings: () => void;
  settingsButton: Ref<HTMLButtonElement>;
}) {
  return (
    <header className="flex items-center gap-2 pt-3">
      <div className="min-w-0 flex-1">
        {mode === "test" ? (
          <span role="status" className="inline-flex max-w-full flex-wrap items-baseline gap-x-2 rounded-2xl bg-[var(--test-bg)] px-2.5 py-1 text-xs font-bold text-[var(--test-text)] ring-1 ring-[var(--test-ring)] sm:px-3">
            <span>検証環境</span><span>記録はサンプル側へ</span>
          </span>
        ) : <span className="text-lg font-bold sm:text-xl">ととのい日和</span>}
      </div>
      <button
        type="button"
        aria-label="設定を開く"
        ref={settingsButton}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface)] px-3.5 text-sm font-bold shadow-sm transition active:scale-95"
        onClick={onSettings}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
        </svg>
        設定
      </button>
    </header>
  );
}
