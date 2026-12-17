import { useEffect, useMemo, useRef, useState } from "react";
import { useOtomo } from "../otomo/OtomoProvider";
import { useProfile } from "../profile/useProfile";
import type { RecordItem } from "../records/types";
import { Guide } from "./Guide";
import { primaryButton, secondaryButton, type Setup } from "./model";
import { suggestPlan, suggestionFields, suggestionPatch, type SuggestionTarget } from "./planSuggestions";
import type { Preferences } from "./surveyFlow";

export function AskTotomaru({ setup, preferences, records, target, disabled, onApply, onLeaveBlank }: {
  setup: Setup;
  preferences: Preferences;
  records?: readonly RecordItem[];
  target: SuggestionTarget;
  disabled?: boolean;
  onApply: (patch: Partial<Setup>) => void;
  onLeaveBlank?: () => void;
}) {
  const { items, loading, failed } = useOtomo();
  const { otomo } = useProfile();
  const [open, setOpen] = useState(false);
  const [showAlternative, setShowAlternative] = useState(false);
  const panelTitle = useRef<HTMLHeadingElement>(null);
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
  if (!open) return (
    <button ref={trigger} type="button" className={secondaryButton} disabled={disabled} onClick={() => setOpen(true)}>
      ととまるに聞く
    </button>
  );

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border)] p-3">
      <h3 ref={panelTitle} tabIndex={-1} className="text-sm font-bold outline-none">ととまるの提案</h3>
      <div aria-live="polite">
        <Guide mood={suggestion ? "happy" : "normal"}>
          <p>{suggestion?.reason ?? (suggestions?.manualMethods.length
            ? "前に選んだ方法が見つからなかったよ。選びやすいものがあれば、自分で決めてみようか。"
            : loading ? "おともを読み込んでるよ。" : failed ? "おともを読み込めなかったよ。" : "今選べるおともが見つからなかったよ。空欄のままでも大丈夫。")}</p>
        </Guide>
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
      <button type="button" className={secondaryButton} onClick={() => { close(); onLeaveBlank?.(); }}>空欄のまま</button>
    </div>
  );
}
