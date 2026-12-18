import { allowsOtomo } from "../../../server/src/record-companion";
import { currentOtomo, otomoLabel } from "../otomo/model";
import { useOtomo } from "../otomo/OtomoProvider";
import { COMPANION_LABELS } from "../records/companion/model";
import { type Setup } from "./model";
import { paceLabels, type Preferences, type Step } from "./surveyFlow";

export function PlanAnswers({ setup, preferences, onEdit }: {
  setup: Setup;
  preferences: Preferences;
  onEdit: (step: Step) => void;
}) {
  const { items } = useOtomo();
  const otomo = currentOtomo(setup, items);
  const rows: [Step, string, string][] = [
    ["mood", "今日の気分", preferences.pace ? paceLabels[preferences.pace] : ""],
    ["time", "時間の目安", preferences.minutes ? `${preferences.minutes}分くらい` : ""],
    ["partner", "だれと", setup.partner === "self" ? "ひとり" : setup.partner === "partner" ? "相手と" : ""],
    ["companion", "相手の区分", setup.companionKind ? COMPANION_LABELS[setup.companionKind] : ""],
    ["shop", "今回のおみせ", setup.shopDetails?.name ?? ""],
    ["method", "方法", setup.method ?? ""],
    ["inspiration", "おとも", otomo ? `${otomo.name}${otomo.hidden ? "（非表示）" : ""}` : otomoLabel(setup)],
    ["energy", "カチカチ度", setup.energy?.toString() ?? ""],
    ["urge", "ほてほて度", setup.urge?.toString() ?? ""],
  ];
  return (
    <dl className="grid gap-1.5">
      {rows.filter(([step]) => (step !== "method" || setup.partner || setup.method) &&
        (step !== "companion" || setup.partner === "partner") &&
        (step !== "shop" || setup.partner === "partner" && setup.companionKind === "shop") &&
        (step !== "inspiration" || allowsOtomo(setup.partner))).map(([step, label, value]) => (
        <div key={step} className="flex items-center justify-between gap-3 border-b border-[var(--border)] text-sm">
          <dt className="shrink-0 text-[var(--dim)]">{label}</dt>
          <dd className="min-w-0 text-right">
            <button type="button" className="min-h-11 break-words font-bold underline decoration-[var(--border)] underline-offset-4"
              aria-label={`${label}を変更（${value || "未入力"}）`} onClick={() => onEdit(step)}>{value || "未入力"}</button>
          </dd>
        </div>
      ))}
    </dl>
  );
}
