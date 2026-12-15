import type { RecordItem } from "../types";
import { COMPANION_KINDS, COMPANION_LABELS, type CompanionKind } from "./model";

export function PartnerChoices({ value, onChange }: {
  value: RecordItem["partner"];
  onChange: (value: RecordItem["partner"]) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="だれと">
      {([["self", "じぶんで"], ["partner", "あいてと"]] as const).map(([kind, label]) => (
        <button key={kind} type="button" aria-pressed={value === kind}
          className={`rounded-2xl py-3 text-sm font-bold transition ${value === kind
            ? "bg-[var(--mint)] text-white" : "bg-[var(--mint-soft)] text-[var(--text)]"}`}
          onClick={() => onChange(value === kind ? null : kind)}>{label}</button>
      ))}
    </div>
  );
}

export function CompanionChoices({ value, onChange }: {
  value: CompanionKind | null | undefined;
  onChange: (value: CompanionKind | null) => void;
}) {
  return (
    <div role="group" aria-label="相手の区分">
      <p className="mb-2 text-sm font-bold">相手の区分 <span className="text-[var(--dim)]">任意</span></p>
      <div className="flex flex-wrap gap-2">
        {COMPANION_KINDS.map((kind) => (
          <button key={kind} type="button" aria-pressed={value === kind}
            className={`min-h-11 rounded-full px-4 text-sm font-bold ${value === kind
              ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-soft)]"}`}
            onClick={() => onChange(value === kind ? null : kind)}>{COMPANION_LABELS[kind]}</button>
        ))}
        {value && <button type="button" className="min-h-11 rounded-full bg-[var(--surface-soft)] px-4 text-sm"
          onClick={() => onChange(null)}>区分を外す</button>}
      </div>
    </div>
  );
}
