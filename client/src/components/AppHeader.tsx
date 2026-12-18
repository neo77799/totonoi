import type { Ref } from "react";
import type { Mode } from "../records/types";

export function AppHeader({ mode, onHide, onSettings, settingsButton }: {
  mode: Mode;
  onHide: () => void;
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
        aria-label="画面をかくす"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm transition active:scale-95"
        onClick={onHide}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3l18 18" />
          <path d="M10.6 5.2A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7a12.6 12.6 0 0 1-3.3 3.9M6.6 6.9A12.3 12.3 0 0 0 2.5 12c1 2.5 4.5 7 9.5 7 1.5 0 2.9-.4 4.1-1" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </svg>
      </button>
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
