import { useEffect, useId, useRef, useState } from "react";
import type { Mode } from "../records/types";
import { weeklyReviewMusePrompts } from "./musePrompt";

export function WeeklyReviewSetup({ mode }: { mode: Mode }) {
  const [preview, setPreview] = useState(false);
  const [copyResult, setCopyResult] = useState<"copied" | "unavailable">();
  const field = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const prompt = weeklyReviewMusePrompts[mode];

  useEffect(() => {
    if (copyResult === "unavailable" && preview) {
      field.current?.focus();
      field.current?.select();
    }
  }, [copyResult, preview]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyResult("copied");
    } catch {
      setPreview(true);
      setCopyResult("unavailable");
      field.current?.focus();
      field.current?.select();
    }
  }

  return (
    <section aria-label="Museへの依頼" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="font-bold">Museに週間総評を頼む</h3>
      <p className="mt-1 text-sm text-[var(--dim)]">{mode === "test" ? "この検証スペース用の依頼文をMuseのチャットに貼り付けてください。" : "依頼文をMuseのチャットに貼り付けてください。"}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="min-h-11 rounded-xl bg-[var(--action)] px-4 text-sm font-bold text-[var(--action-ink)]"
          onClick={() => void copyPrompt()}>依頼文をコピー</button>
        <button type="button" className="min-h-11 rounded-xl bg-[var(--surface-soft)] px-4 text-sm font-bold"
          aria-expanded={preview} aria-controls={fieldId}
          onClick={() => setPreview(!preview)}>{preview ? "依頼文を閉じる" : "依頼文を表示"}</button>
      </div>
      <div aria-live="polite">
        {copyResult && <p className="mt-2 text-sm text-[var(--dim)]">{copyResult === "copied"
          ? "コピーしました。" : "コピーできませんでした。依頼文を選択してコピーしてください。"}</p>}
      </div>
      <textarea ref={field} id={fieldId} aria-label="Museへの依頼文" readOnly hidden={!preview} rows={6} value={prompt}
        className="mt-2 w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 text-sm" />
    </section>
  );
}
