import type { RecordItem } from "../records/types";
import type { Toast } from "./useToast";

export function ToastNotice({ toast, onClose, onDetails, onUndoRecord, onUndoUrge }: {
  toast: Toast;
  onClose: () => void;
  onDetails: (record: RecordItem) => void;
  onUndoRecord: (id: number) => void;
  onUndoUrge: (id: number) => void;
}) {
  return (
    <div
      role="status"
      className="pop-in bottom-safe-offset-24 fixed inset-x-4 z-40 mx-auto flex max-w-md items-center gap-2 rounded-full bg-[var(--text)] px-4 py-3 text-sm font-bold text-[var(--bg)] shadow-lg"
    >
      <span className="flex-1">{toast.message}</span>
      {toast.record && (
        <>
          <button
            type="button"
            className="rounded-full bg-[var(--action)] px-4 py-2.5 text-sm font-bold text-[var(--action-ink)]"
            onClick={() => {
              const record = toast.record;
              onClose();
              if (record) onDetails(record);
            }}
          >
            詳細を追加
          </button>
          <button
            type="button"
            className="rounded-full px-3 py-2.5 text-sm font-bold underline"
            onClick={() => {
              const record = toast.record;
              onClose();
              if (record) onUndoRecord(record.id);
            }}
          >
            取り消す
          </button>
        </>
      )}
      {toast.urge && (
        <button
          type="button"
          className="rounded-full px-3 py-2.5 text-sm font-bold underline"
          onClick={() => {
            const urge = toast.urge;
            onClose();
            if (urge) onUndoUrge(urge.id);
          }}
        >
          取り消す
        </button>
      )}
      <button type="button" aria-label="通知を閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
