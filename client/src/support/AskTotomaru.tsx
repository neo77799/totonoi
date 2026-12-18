import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useOtomo } from "../otomo/OtomoProvider";
import { useProfile } from "../profile/useProfile";
import type { RecordItem } from "../records/types";
import { primaryButton, secondaryButton, type Setup } from "./model";
import { suggestPlan, suggestionFields, suggestionPatch, type SuggestionTarget } from "./planSuggestions";
import type { Preferences } from "./surveyFlow";

export function AskTotomaru({ setup, preferences, records, target, disabled, onApply }: {
  setup: Setup;
  preferences: Preferences;
  records?: readonly RecordItem[];
  target: SuggestionTarget;
  disabled?: boolean;
  onApply: (patch: Partial<Setup>) => void;
}) {
  const { items, loading, failed } = useOtomo();
  const { otomo } = useProfile();
  const [open, setOpen] = useState(false);
  const [showAlternative, setShowAlternative] = useState(false);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const fields = suggestionFields(setup, target);
  const suggestions = useMemo(() => open ? suggestPlan(setup, target, preferences, records ?? [], items, otomo) : undefined,
    [open, setup, target, preferences, records, items, otomo]);
  const suggestion = showAlternative ? suggestions?.alternative ?? suggestions?.first : suggestions?.first;

  useEffect(() => {
    if (open) panelTitle.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus();
    }
  }, [open]);

  function close() {
    restoreFocus.current = true;
    setOpen(false);
    setShowAlternative(false);
  }

  if (!fields.method && !fields.otomo) return null;
  const label = target === "method" ? "方法のヒント" : target === "inspiration" ? "おとものヒント" : "ととまるのヒント";
  return (
    <div>
      <button ref={trigger} type="button" className="min-h-11 px-1 text-sm font-bold underline underline-offset-4"
        disabled={disabled} aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => { if (open) close(); else setOpen(true); }}>
        {label} <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {open && <div id={panelId} className="space-y-2 rounded-2xl border border-[var(--border)] p-3">
      <h3 ref={panelTitle} tabIndex={-1} className="text-sm font-bold outline-none">ととまるの提案</h3>
      <div aria-live="polite">
          <p className="text-sm text-[var(--dim)]">{suggestion?.reason ?? (suggestions?.manualMethods.length
            ? "前に選んだ方法が見つからなかったよ。選びやすいものがあれば、自分で決めてみようか。"
            : loading ? "おともを読み込んでるよ。" : failed ? "おともを読み込めなかったよ。" : "今選べるおともが見つからなかったよ。空欄のままでも大丈夫。")}</p>
        {suggestion && (
          <dl className="mt-2 space-y-1 rounded-2xl bg-[var(--surface-soft)] px-3 py-2 text-sm">
            {suggestion.method && <div className="flex flex-wrap gap-x-2"><dt>方法</dt><dd className="font-bold">{suggestion.method}</dd></div>}
            {suggestion.otomo && <div className="flex flex-wrap gap-x-2"><dt>おとも</dt><dd className="break-all font-bold">{suggestion.otomo.name}</dd></div>}
          </dl>
        )}
      </div>
      {suggestion && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButton} disabled={disabled} onClick={() => { close(); onApply(suggestionPatch(suggestion)); }}>この案にする</button>
          {suggestions?.alternative && (
            <button type="button" className={secondaryButton} onClick={() => setShowAlternative(!showAlternative)}>
              {showAlternative ? "前の案" : "もう一案"}
            </button>
          )}
        </div>
      )}
      {target === "review" && Boolean(suggestions?.manualMethods.length) && (
        <div className="space-y-2">
          <p className="text-sm font-bold">方法を自分で選ぶ</p>
          <div className="flex flex-wrap gap-2">
            {suggestions?.manualMethods.map((method) => (
              <button type="button" key={method} className={secondaryButton} disabled={disabled}
                onClick={() => { close(); onApply({ method }); }}>{method}</button>
            ))}
          </div>
        </div>
      )}
      </div>}
    </div>
  );
}
