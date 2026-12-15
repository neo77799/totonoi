import { useState } from "react";
import type { Data, Mode } from "../records/types";
import { OtomoSettings } from "./OtomoSettings";

export function SettingsSheet({
  mode,
  counts,
  resetting,
  hideOnOpen,
  onMode,
  onReset,
  onHideOnOpen,
  onClose,
}: {
  mode: Mode;
  counts: Data["counts"] | undefined;
  resetting: boolean;
  hideOnOpen: boolean;
  onMode: (m: Mode) => void;
  onReset: () => void;
  onHideOnOpen: (v: boolean) => void;
  onClose: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="設定">
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up pb-safe relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-[var(--surface)] p-5 sm:rounded-[28px]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">設定</h2>
          <button type="button" aria-label="設定を閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
        </div>

        <p className="mb-2 text-sm font-bold">表示・記録するデータ</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={mode === "test"}
            className={`rounded-3xl p-4 text-left transition active:scale-[0.98] ${mode === "test" ? "bg-[var(--test-bg)] ring-2 ring-[var(--test-ring)]" : "bg-[var(--surface-soft)]"}`}
            onClick={() => mode !== "test" && setPendingMode("test")}
          >
            <span className="block font-bold">検証データ{mode === "test" ? "（表示中）" : ""}</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
              サンプル記録で自由に試せる場所{counts ? `（${counts.test}件）` : ""}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "prod"}
            className={`rounded-3xl p-4 text-left transition active:scale-[0.98] ${mode === "prod" ? "bg-[var(--surface-soft)] ring-2 ring-[var(--accent)]" : "bg-[var(--surface-soft)]"}`}
            onClick={() => mode !== "prod" && setPendingMode("prod")}
          >
            <span className="block font-bold">本番データ{mode === "prod" ? "（表示中）" : ""}</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--dim)]">
              実際に記録していく場所{counts ? `（${counts.prod}件）` : ""}
            </span>
          </button>
        </div>
        {pendingMode && (
          <div role="alert" className="mt-3 rounded-3xl bg-[var(--surface-soft)] p-4 text-sm">
            <p className="font-bold">
              {pendingMode === "prod" ? "本番データ" : "検証データ"}に切り替えますか？
            </p>
            <p className="mt-1 text-[var(--dim)]">
              表示だけでなく、これからの記録先も{pendingMode === "prod" ? "本番データ" : "検証データ（サンプル側）"}に変わります。
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]" onClick={() => onMode(pendingMode)}>
                切り替える
              </button>
              <button type="button" className="flex-1 rounded-full bg-[var(--surface)] py-3 font-bold" onClick={() => setPendingMode(null)}>
                やめる
              </button>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          検証データと本番データは完全に分かれて保存されます。切り替えても、もう一方の記録には影響しません。
        </p>

        <OtomoSettings key={mode} />

        <div className="mt-6 border-t border-[var(--border)] pt-4">
          <p className="mb-2 text-sm font-bold">プライバシー</p>
          <button
            type="button"
            aria-pressed={hideOnOpen}
            className="flex w-full items-center justify-between rounded-3xl bg-[var(--surface-soft)] px-4 py-3.5 text-left text-sm font-bold"
            onClick={() => onHideOnOpen(!hideOnOpen)}
          >
            <span>
              開いたとき・戻ったとき画面をかくす
              <span className="mt-0.5 block text-xs font-normal text-[var(--dim)]">タップするまで記録が見えません。上の目のボタンで今すぐかくすこともできます。</span>
            </span>
            <span aria-hidden="true" className={`ml-3 flex h-8 w-14 shrink-0 items-center rounded-full px-1 transition ${hideOnOpen ? "justify-end bg-[var(--mint)]" : "justify-start bg-[var(--border)]"}`}>
              <span className="h-6 w-6 rounded-full bg-white shadow" />
            </span>
          </button>
        </div>

        <div className="mt-6 border-t border-[var(--border)] pt-4">
          <p className="mb-2 text-sm font-bold">検証データの初期化</p>
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>検証データをサンプルに戻しますか？</span>
              <button type="button" disabled={resetting} className="rounded-full bg-[var(--test-ring)] px-5 py-2.5 font-bold text-[var(--on-test)] disabled:opacity-50" onClick={onReset}>
                {resetting ? "初期化中…" : "戻す"}
              </button>
              <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmReset(false)}>
                やめる
              </button>
            </div>
          ) : (
            <button type="button" className="rounded-full bg-[var(--test-bg)] px-5 py-3 text-sm font-bold text-[var(--test-text)]" onClick={() => setConfirmReset(true)}>
              サンプル記録に戻す
            </button>
          )}
          <p className="mt-2 text-xs text-[var(--dim)]">本番データは消えません。</p>
        </div>
      </div>
    </div>
  );
}
