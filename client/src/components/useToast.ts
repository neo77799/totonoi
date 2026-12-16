import { useRef, useState } from "react";
import type { Mode, RecordItem, UrgeItem } from "../records/types";

export type Toast = { id: number; message: string; record?: RecordItem; urge?: UrgeItem; dataset?: Mode };

export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (message: string, record?: RecordItem, urge?: UrgeItem, dataset?: Mode) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, record, urge, dataset });
    toastTimer.current = window.setTimeout(() => setToast(null), record || urge ? 12000 : 5000);
  };

  return { toast, showToast, dismissToast: () => setToast(null) };
}
