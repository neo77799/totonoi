import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api";
import type { Mode } from "../records/types";
import { field, primaryButton } from "../support/model";

export function GraphSettings({ mode, startDate, today, onSaved }: {
  mode: Mode; startDate: string | null; today: string; onSaved: () => void;
}) {
  const [date, setDate] = useState(startDate ?? today);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () => api.setGraphStartDate({ dataset: mode, startDate: date }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["all", mode] });
      onSaved();
    },
  });
  return (
    <form className="grid gap-3" onSubmit={(event) => {
      event.preventDefault();
      if (!save.isPending && date && date <= today) save.mutate();
    }}>
      <label className="grid gap-1 text-sm font-bold">
        集計の開始日
        <input required type="date" className={field} max={today} value={date} disabled={save.isPending}
          onChange={(event) => { setDate(event.target.value); save.reset(); }} />
      </label>
      <p className="text-sm text-[var(--dim)]">継続して記録を始めた日を選んでください。前の記録もカレンダーや履歴で見られます。</p>
      <button type="submit" className={primaryButton} disabled={!date || date > today || save.isPending}>
        {save.isPending ? "保存中…" : "開始日を保存"}
      </button>
      {save.isError && <p role="alert" className="text-sm">開始日を保存できませんでした。日付を確認して、もう一度お試しください。</p>}
    </form>
  );
}
