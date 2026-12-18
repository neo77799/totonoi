import { useId, useState } from "react";
import { EstimatedMinutesField } from "../records/EstimatedMinutesField";
import { localInputValue } from "../records/dates";
import type { RecordDraft, UntimedDraft } from "./drafts";
import { card, field, primaryButton, secondaryButton, setupSummary } from "./model";
import { RecordDraftFields } from "./RecordDraftFields";
import { SupportConfirm } from "./SupportConfirm";

export function UntimedRecord({ draft, now, busy, onChange, onSave, onDiscard, onBack }: {
  draft: UntimedDraft;
  now: number;
  busy: boolean;
  onChange: (patch: Partial<RecordDraft>) => void;
  onSave: () => void;
  onDiscard: () => void;
  onBack: () => void;
}) {
  const [discarding, setDiscarding] = useState(false);
  const estimateId = useId();
  const datetime = draft.record.datetime ?? localInputValue(new Date(draft.startedAt));
  const future = datetime > localInputValue(new Date(now));
  const summary = setupSummary(draft.setup);
  return (
    <section className={`mx-auto max-w-lg ${card}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">ととのいを記録</h2>
        <button type="button" className={secondaryButton} onClick={onBack}>あとで記録</button>
      </div>
      {summary && <p className="mt-2 break-words text-sm text-[var(--dim)]">{summary}</p>}
      <div className="mt-4 grid gap-3">
        <label className="text-sm font-bold">
          ととのった日時（日本時間）
          <input type="datetime-local" className={`mt-1 ${field}`} value={datetime}
            onChange={(event) => onChange({ datetime: event.target.value })} />
        </label>
        {future && <p className="text-sm" role="status">実際にととのってから記録してね。</p>}
        {draft.timing === "estimate" && (
          <EstimatedMinutesField id={estimateId} value={draft.record.estimatedMinutes}
            onChange={(estimatedMinutes) => onChange({ estimatedMinutes })} />
        )}
        <button type="button" className={primaryButton} disabled={busy || !datetime || future} onClick={onSave}>ととのいとして保存</button>
        <details open={draft.record.expanded} onToggle={(event) => {
          if (draft.record.expanded !== event.currentTarget.open) onChange({ expanded: event.currentTarget.open });
        }}>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">詳細を追加</summary>
          <div className="grid gap-3 border-t border-[var(--border)] pt-3">
            <RecordDraftFields draft={draft.record} onChange={onChange} />
          </div>
        </details>
        <button type="button" className="min-h-11 justify-self-start text-sm text-[var(--dim)] underline" disabled={busy}
          onClick={() => setDiscarding(true)}>下書きを破棄</button>
      </div>
      {discarding && <SupportConfirm title="今回の下書きを破棄しますか？" label="破棄する"
        onCancel={() => setDiscarding(false)} onConfirm={onDiscard} />}
    </section>
  );
}
