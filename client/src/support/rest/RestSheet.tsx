import { useEffect, useId, useRef, useState } from "react";
import { Guide } from "../Guide";
import { primaryButton, secondaryButton } from "../model";

const REST_MS = 60_000;

export function RestSheet({ onClose, onRecord, onHide, onFinished }: {
  onClose: () => void;
  onRecord: (() => void) | undefined;
  onHide: () => void;
  onFinished?: () => void;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const clock = useRef<HTMLParagraphElement>(null);
  const finishReported = useRef(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(60);
  const running = deadline != null && seconds > 0;
  const finished = deadline != null && seconds === 0;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (element.showModal) {
      if (!element.open) element.showModal();
    } else {
      element.open = true;
    }
    heading.current?.focus();
    return () => {
      if (element.close && element.open) element.close();
    };
  }, []);

  useEffect(() => {
    if (running) clock.current?.focus();
    if (finished) heading.current?.focus();
  }, [running, finished]);

  useEffect(() => {
    if (!finished || !onFinished || finishReported.current) return;
    finishReported.current = true;
    onFinished();
  }, [finished, onFinished]);

  useEffect(() => {
    if (deadline == null) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) window.clearInterval(timer);
    }, 200);
    return () => window.clearInterval(timer);
  }, [deadline]);

  const start = () => {
    finishReported.current = false;
    setSeconds(60);
    setDeadline(Date.now() + REST_MS);
  };

  return (
    <dialog ref={dialog} aria-labelledby={title} aria-modal="true"
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] bg-[var(--surface)] p-0 text-[var(--text)] backdrop:bg-black/35 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-[28px]"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id={title} ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">ひと息つく</h2>
          <button type="button" className={secondaryButton} onClick={onHide}>画面をかくす</button>
        </div>
        <Guide mood={finished ? "happy" : "normal"}>
          {finished ? "少し落ち着いた？ 今の気分で、次を選んでいいよ。"
            : running ? "ここで少し待とうか。途中で戻っても大丈夫だよ。"
              : "ここに来てくれたね。まず、ひと息つこっか。"}
        </Guide>
        {running && (
          <p ref={clock} role="timer" tabIndex={-1} aria-label="休憩の残り時間" className="my-4 rounded-2xl bg-[var(--mint-soft)] p-3 text-center text-3xl font-bold tabular-nums text-[var(--mint-deep)] outline-none">
            {seconds === 60 ? "1:00" : `0:${String(seconds).padStart(2, "0")}`}
          </p>
        )}
        <div className="mt-4 grid gap-2">
          {!running && <button type="button" className={primaryButton} onClick={start}>{finished ? "もう1分休む" : "1分だけ休む"}</button>}
          {onRecord && <button type="button" className={secondaryButton} onClick={onRecord}>今のほてほて度を記録</button>}
          <button type="button" className={secondaryButton} onClick={onClose}>閉じる</button>
        </div>
      </div>
    </dialog>
  );
}
