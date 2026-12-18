import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { TestPresetId } from "../../../server/src/test-data/presets";
import type { Mode } from "../records/types";
import type { Profile } from "../profile/model";
import { ProfileSettings, UnansweredProfileQuestions } from "../profile/ProfileForms";
import { secondaryButton } from "../support/model";
import { OtomoSettings } from "./OtomoSettings";
import { TestPresetSettings } from "./TestPresetSettings";
import { appearanceChoices, type Appearance } from "./useAppearance";

const titles = { top: "設定", profile: "ととまるの設定", questions: "未回答の質問", test: "検証ツール", otomo: "おともを整える" };
type SettingsPage = keyof typeof titles;

function SettingsLink({ children, onOpen, verification }: { children: ReactNode; onOpen: () => void; verification?: boolean }) {
  return (
    <button type="button" onClick={onOpen} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold ${verification ? "bg-[var(--test-bg)] text-[var(--test-text)]" : "bg-[var(--surface-soft)]"}`}>
      <span className="min-w-0 break-words">{children}</span><span aria-hidden="true">›</span>
    </button>
  );
}

export function SettingsSheet({
  mode,
  appearance,
  onAppearance,
  profile,
  onProfile,
  onProfileSetup,
  resetting,
  testPreset,
  testResetError,
  hideOnOpen,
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
  resetting: boolean;
  testPreset: TestPresetId;
  testResetError: string;
  hideOnOpen: boolean;
  onReset: (preset: TestPresetId) => void;
  onHideOnOpen: (v: boolean) => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState<SettingsPage>("top");
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const returnTo = useRef<SettingsPage | undefined>(undefined);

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
    if (panel.current) panel.current.scrollTop = 0;
    const label = returnTo.current && titles[returnTo.current];
    returnTo.current = undefined;
    const trigger = label && Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])
      .find((button) => button.textContent?.trim().startsWith(label));
    if (trigger) trigger.focus();
    else if (page === "top" || page === "profile" || page === "test") heading.current?.focus();
  }, [page]);

  function back() {
    if (resetting) return;
    if (page === "top") onClose();
    else if (page === "questions") setPage("profile");
    else {
      returnTo.current = page;
      setPage("top");
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      back();
    }
    if (event.key !== "Tab") return;
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>("button, input, select, summary") ?? [])
      .filter((item) => !item.matches(":disabled") && item.getClientRects().length > 0);
    const first = items[0];
    const last = items.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  if (page === "otomo") return <OtomoSettings mode={mode} onBack={back} />;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label={titles[page]} onKeyDown={onKeyDown}>
      <div aria-hidden="true" className="absolute inset-0" onClick={back} />
      <div ref={panel} className="sheet-up relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          {page !== "top" && <button type="button" disabled={resetting} className={secondaryButton} onClick={back}>{page === "questions" ? "‹ ととまるの設定" : "‹ 設定に戻る"}</button>}
          <h2 ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">{titles[page]}</h2>
          {page === "top" && <button type="button" aria-label="設定を閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>}
        </header>
        <fieldset className="pb-safe min-w-0 px-4 pt-4" disabled={resetting}>
          <div className="grid gap-4 pb-4">
            {page === "top" && <>
              <section>
                <h3 id="appearance-title" className="mb-2 text-sm font-bold">画面の明るさ</h3>
                <div role="group" aria-labelledby="appearance-title" className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-soft)] p-1">
                  {(Object.keys(appearanceChoices) as Appearance[]).map((choice) => (
                    <button key={choice} type="button" aria-pressed={appearance === choice} onClick={() => onAppearance(choice)}
                      className={`min-h-11 rounded-xl px-1 text-xs font-bold ${appearance === choice
                        ? "bg-[var(--surface)] ring-1 ring-inset ring-[var(--accent-deep)]" : ""}`}>
                      {appearanceChoices[choice]}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-sm font-bold">プライバシー</h3>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hideOnOpen}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl bg-[var(--surface-soft)] px-3 py-2.5 text-left text-sm font-bold"
                  onClick={() => onHideOnOpen(!hideOnOpen)}
                >
                  <span>開いたとき・戻ったときに画面をかくす</span>
                  <span aria-hidden="true" className={`flex h-8 w-14 shrink-0 items-center rounded-full px-1 transition ${hideOnOpen ? "justify-end bg-[var(--mint)]" : "justify-start bg-[var(--border)]"}`}>
                    <span className="h-6 w-6 rounded-full bg-white shadow" />
                  </span>
                </button>
              </section>
              <div className="grid gap-2">
                <SettingsLink onOpen={() => setPage("profile")}>
                  ととまるの設定<span className="block text-xs font-normal text-[var(--dim)]">{profile.nickname ? `呼び方 ${profile.nickname}` : "呼び方・声かけなど"}</span>
                </SettingsLink>
                <SettingsLink onOpen={() => setPage("otomo")}>おともを整える</SettingsLink>
              </div>
              {mode === "test" && <SettingsLink verification onOpen={() => setPage("test")}>検証ツール</SettingsLink>}
            </>}
            {page === "profile" && <ProfileSettings profile={profile} onChange={onProfile} onSetup={onProfileSetup} onQuestions={() => setPage("questions")} />}
            {page === "questions" && <UnansweredProfileQuestions profile={profile} onAnswer={onProfile} onDone={back} />}
            {page === "test" && mode === "test" && <TestPresetSettings current={testPreset} resetting={resetting} error={testResetError} onReset={onReset} />}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
