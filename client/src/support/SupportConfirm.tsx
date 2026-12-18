import { useEffect, useId, useRef, type ReactNode } from "react";
import { primaryButton, secondaryButton } from "./model";

export function SupportConfirm({ title, children, label, error, busy, onCancel, onConfirm }: {
  title: string;
  children?: ReactNode;
  label: string;
  error?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-[var(--surface)] p-5 text-[var(--text)] shadow-lg backdrop:bg-black/35"
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id={titleId} className="text-lg font-bold">{title}</h2>
      {children && <div className="mt-2 text-sm text-[var(--dim)]">{children}</div>}
      {error && <p className="mt-2 text-sm" role="alert">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" autoFocus className={secondaryButton} disabled={busy} onClick={onCancel}>やめる</button>
        <button type="button" className={primaryButton} disabled={busy} onClick={onConfirm}>{label}</button>
      </div>
    </dialog>
  );
}
