import { Totomaru } from "../mascot/Totomaru";

export function PrivacyOverlay({ onShow }: { onShow: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[var(--bg)] px-6 text-center" role="dialog" aria-modal="true" aria-label="画面をかくしています">
      <div className="h-32 w-32">
        <Totomaru mood="sleepy" />
      </div>
      <p className="mt-5 font-bold">画面をかくしています</p>
      <p className="mt-1 text-sm text-[var(--dim)]">ととまるが見張ってるよ。</p>
      <button
        type="button"
        className="mt-6 rounded-full bg-[var(--action)] px-8 py-3.5 font-bold text-[var(--action-ink)] shadow-sm transition active:scale-[0.98]"
        onClick={onShow}
      >
        表示する
      </button>
    </div>
  );
}
