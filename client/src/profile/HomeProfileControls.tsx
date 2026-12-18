import { secondaryButton } from "../support/model";

export function HomeProfileControls({ showIntro, onStart, onDismiss, shortcut, onCheckIn }: {
  showIntro: boolean;
  onStart: () => void;
  onDismiss: () => void;
  shortcut?: { label: string; open: () => void };
  onCheckIn?: () => void;
}) {
  if (!showIntro && !shortcut && !onCheckIn) return null;
  return (
    <div className="mt-3">
      {showIntro && (
        <section aria-label="ととまるからの案内" className="mb-2 rounded-3xl bg-[var(--surface)] p-3.5">
          <p className="mb-2 text-sm font-bold">ととまるに、きみの好みを教えてくれる？</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondaryButton} onClick={onStart}>答えてみる</button>
            <button type="button" className={secondaryButton} onClick={onDismiss}>今はいい</button>
          </div>
        </section>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {shortcut && <button type="button" className={secondaryButton} onClick={shortcut.open}>{shortcut.label}</button>}
        {onCheckIn && <button type="button" className={secondaryButton} onClick={onCheckIn}>今日の相談</button>}
      </div>
    </div>
  );
}
