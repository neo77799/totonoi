import { useEffect, useRef } from "react";

export function RecordSheetClose({ returnToDay, closeLabel, onClose }: {
  returnToDay: boolean;
  closeLabel: string;
  onClose: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (returnToDay) button.current?.focus({ preventScroll: true });
  }, [returnToDay]);

  return (
    <button
      type="button"
      aria-label={returnToDay ? "その日の記録に戻る" : closeLabel}
      ref={button}
      className={`flex h-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] ${returnToDay ? "px-4 text-sm font-bold" : "w-11 text-lg"}`}
      onClick={onClose}
    >
      {returnToDay ? "戻る" : "×"}
    </button>
  );
}
