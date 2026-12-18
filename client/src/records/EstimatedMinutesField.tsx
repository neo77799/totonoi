import { invalidEstimatedMinutesMessage, parseEstimatedMinutes } from "./estimatedMinutes";

export function EstimatedMinutesField({ id, value, onChange }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  let invalid = false;
  try {
    parseEstimatedMinutes(value);
  } catch {
    invalid = true;
  }

  return (
    <div className="mb-3">
      <label className="mb-1 block text-sm font-bold" htmlFor={id}>だいたい何分？ <span className="text-[var(--dim)]">任意</span></label>
      <div className="flex items-center gap-2">
        <input id={id} type="text" inputMode="numeric" aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-hint` : undefined}
          className="min-h-11 w-24 min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3"
          value={value} onChange={(event) => onChange(event.currentTarget.value)} />
        <span className="text-sm text-[var(--dim)]">分</span>
      </div>
      {invalid && <p id={`${id}-hint`} className="mt-1 text-sm text-[var(--dim)]">{invalidEstimatedMinutesMessage}</p>}
    </div>
  );
}
