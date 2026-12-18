import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { Mode } from "../records/types";
import { pickDialogue, type Dialogue } from "./dialogue";
import { Guide } from "./Guide";

export type ConfirmHoldImpact = (input: {
  dataset: Mode;
  id?: number;
  occurredAt: string | null;
}) => Promise<{ token?: string } | null>;

export function useHoldConfirmation() {
  const [message, setMessage] = useState<{ text: string; dialogue?: Dialogue } | null>(null);
  const pending = useRef<((confirmed: boolean) => void) | null>(null);
  const generation = useRef(0);

  const answer = useCallback((confirmed: boolean) => {
    pending.current?.(confirmed);
    pending.current = null;
    setMessage(null);
  }, []);

  const dismiss = useCallback(() => {
    generation.current += 1;
    answer(false);
  }, [answer]);

  useEffect(() => () => {
    generation.current += 1;
    pending.current?.(false);
  }, []);

  const confirm: ConfirmHoldImpact = async (input) => {
    generation.current += 1;
    const request = generation.current;
    answer(false);
    const result = await api.previewRecordImpact(input);
    if (request !== generation.current) return null;
    if (result.blocked) throw new Error(result.message ?? "この日時では記録できません。");
    if (!result.message) return {};

    const confirmed = await new Promise<boolean>((resolve) => {
      pending.current = resolve;
      const dialogue = result.kind === "current" ? pickDialogue("holdConfirmCurrent")
        : result.kind === "achieved" ? pickDialogue("holdConfirmPast") : undefined;
      setMessage({ text: result.message!, dialogue });
    });
    return confirmed ? { token: result.token ?? undefined } : null;
  };

  return { confirm, message, answer, dismiss };
}

export function HoldConfirmation({ message, onAnswer }: {
  message: { text: string; dialogue?: Dialogue };
  onAnswer: (confirmed: boolean) => void;
}) {
  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/35 p-5"
      role="dialog" aria-modal="true" aria-labelledby="hold-confirm-title"
      onKeyDown={(event) => { if (event.key === "Escape") onAnswer(false); }}>
      <div className="w-full max-w-sm rounded-3xl bg-[var(--surface)] p-5 shadow-lg">
        <h2 id="hold-confirm-title" className="text-lg font-bold">おあずけ期間の確認</h2>
        <p className="mt-3 text-sm leading-relaxed">{message.text}</p>
        {message.dialogue && <div className="mt-3"><Guide mood={message.dialogue.mood}>{message.dialogue.text}</Guide></div>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus className="rounded-full bg-[var(--surface-soft)] px-4 font-bold" onClick={() => onAnswer(false)}>戻る</button>
          <button type="button" className="rounded-full bg-[var(--action)] px-4 font-bold text-[var(--action-ink)]" onClick={() => onAnswer(true)}>変更を確定する</button>
        </div>
      </div>
    </div>
  );
}
