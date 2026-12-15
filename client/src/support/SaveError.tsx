import { useMemo } from "react";
import { pickDialogue } from "./dialogue";
import { Guide } from "./Guide";

export function SaveError({ message }: { message: string }) {
  const dialogue = useMemo(() => {
    if (message.startsWith("この日時はおあずけ期間中")) return pickDialogue("holdConfirmFuture");
    if (message.startsWith("おあずけの状況が変わりました")) return pickDialogue("holdConfirmChanged");
    return undefined;
  }, [message]);

  return (
    <div role="alert" className="rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
      <p className="font-bold text-[var(--accent-deep)]">{message}</p>
      {dialogue && <div className="mt-2"><Guide mood={dialogue.mood}>{dialogue.text}</Guide></div>}
    </div>
  );
}
