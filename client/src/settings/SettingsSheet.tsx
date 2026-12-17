import { useLayoutEffect, useRef, useState } from "react";
import type { TestPresetId } from "../../../server/src/test-data/presets";
import type { Data, Mode } from "../records/types";
import type { Profile } from "../profile/model";
import { ProfileSettings } from "../profile/ProfileForms";
import { OtomoSettings } from "./OtomoSettings";
import { TestPresetSettings } from "./TestPresetSettings";
import { appearanceChoices, type Appearance } from "./useAppearance";

export function SettingsSheet({
  mode,
  appearance,
  onAppearance,
  profile,
  onProfile,
  onProfileSetup,
  counts,
  resetting,
  testPreset,
  testResetError,
  hideOnOpen,
  onMode,
  onReset,
  onHideOnOpen,
  onClose,
}: {
  mode: Mode;
  appearance: Appearance;
  onAppearance: (appearance: Appearance) => void;
  profile: Profile;
  onProfile: (changes: Partial<Profile>) => void;
  onProfileSetup: () => void;
  counts: Data["counts"] | undefined;
  resetting: boolean;
  testPreset: TestPresetId;
  testResetError: string;
  hideOnOpen: boolean;
  onMode: (m: Mode) => void;
  onReset: (preset: TestPresetId) => void;
  onHideOnOpen: (v: boolean) => void;
  onClose: () => void;
}) {
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  const [showOtomo, setShowOtomo] = useState(false);
  const openOtomo = useRef<HTMLButtonElement>(null);
  const returnToOtomo = useRef(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const { style } = document.body;
    const { scrollX, scrollY } = window;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    const previousOverflow = root.style.overflow;
    const previous = { position: style.position, top: style.top, left: style.left, width: style.width };
    // Fix the document in place so touch gestures on the settings sheet can't scroll it.
    root.style.overflow = "hidden";
    Object.assign(style, {
      position: "fixed", top: `${-scrollY}px`, left: `${-scrollX}px`,
      width: scrollbarWidth > 0 ? `calc(100% - ${scrollbarWidth}px)` : "100%",
    });
    return () => {
      root.style.overflow = previousOverflow;
      Object.assign(style, previous);
      if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
        window.scrollTo({ top: scrollY, left: scrollX, behavior: "instant" });
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (!showOtomo && returnToOtomo.current) {
      returnToOtomo.current = false;
      openOtomo.current?.focus();
    }
  }, [showOtomo]);

  if (showOtomo) return <OtomoSettings mode={mode} onBack={() => setShowOtomo(false)} />;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="設定">
      <button type="button" aria-label="閉じる" disabled={resetting} className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up pb-safe relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] bg-[var(--surface)] p-5 sm:rounded-[28px]">
        <fieldset className="min-w-0" disabled={resetting}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">設定</h2>
            <button type="button" aria-label="設定を閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
          </div>

          <p id="appearance-title" className="mb-2 text-sm font-bold">画面の明るさ</p>
          <div role="group" aria-labelledby="appearance-title" className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-soft)] p-1">
            {(Object.keys(appearanceChoices) as Appearance[]).map((choice) => (
              <button key={choice} type="button" aria-pressed={appearance === choice} onClick={() => onAppearance(choice)}
                className={`min-h-11 rounded-xl px-1 text-xs font-bold ${appearance === choice
                  ? "bg-[var(--surface)] ring-1 ring-inset ring-[var(--accent-deep)]" : ""}`}>
                {appearanceChoices[choice]}
              </button>
            ))}
          </div>

          <ProfileSettings key={mode} profile={profile} onChange={onProfile} onSetup={onProfileSetup} />

          <p className="mt-5 mb-2 text-sm font-bold">表示・記録するデータ</p>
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

          <TestPresetSettings current={testPreset} resetting={resetting} error={testResetError} onReset={onReset} />

          <button ref={openOtomo} type="button" className="mt-5 flex min-h-11 w-full items-center justify-between gap-3 rounded-3xl bg-[var(--surface-soft)] px-4 py-3 text-left text-sm font-bold"
            onClick={() => { returnToOtomo.current = true; setShowOtomo(true); }}>
            おともを整える <span aria-hidden="true">›</span>
          </button>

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

        </fieldset>
      </div>
    </div>
  );
}
