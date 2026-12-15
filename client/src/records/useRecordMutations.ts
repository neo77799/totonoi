import { useMutation } from "@tanstack/react-query";
import { api } from "../api";
import type { Reaction, ReactionDetail } from "../mascot/types";
import { toOccurredAt } from "./dates";
import type { FormState, Mode, RecordItem, UrgeItem } from "./types";

export function useRecordMutations({
  effectiveMode, today, invalidate, showToast, showReaction, clearReaction,
  closeDay, closeRecord, closeUrge, closeWeight, closeSettings,
  setSheetError, setUrgeError, setWeightError,
}: {
  effectiveMode: Mode;
  today: string;
  invalidate: () => Promise<void>;
  showToast: (message: string, record?: RecordItem, urge?: UrgeItem) => void;
  showReaction: (reaction: Reaction, detail?: ReactionDetail) => void;
  clearReaction: () => void;
  closeDay: () => void;
  closeRecord: () => void;
  closeUrge: () => void;
  closeWeight: () => void;
  closeSettings: () => void;
  setSheetError: (error: string) => void;
  setUrgeError: (error: string) => void;
  setWeightError: (error: string) => void;
}) {
  const saveUrge = useMutation({
    mutationFn: async (args: { level: number; datetime: string; id: number | null }) => {
      const occurredAt = toOccurredAt(args.datetime);
      return args.id != null
        ? await api.updateUrge({ id: args.id, dataset: effectiveMode, occurredAt, level: args.level })
        : await api.addUrge({ dataset: effectiveMode, occurredAt, level: args.level });
    },
    onSuccess: ({ urge }, args) => {
      closeUrge();
      closeDay();
      if (args.id != null) showToast("ほてほて記録を更新しました");
      else {
        showToast(`ほてほて Lv${urge.level} を${effectiveMode === "test" ? "検証データに" : "本番データに"}記録しました`, undefined, urge);
        showReaction("shy", { level: urge.level });
      }
    },
    onError: () => setUrgeError("保存に失敗しました。もう一度どうぞ。"),
    onSettled: invalidate,
  });

  const removeUrge = useMutation({
    mutationFn: (id: number) => api.deleteUrge({ id, dataset: effectiveMode }),
    onSuccess: () => {
      closeUrge();
      showToast("ほてほて記録を消しました");
    },
    onError: () => setUrgeError("削除に失敗しました。"),
    onSettled: invalidate,
  });

  const undoOptions = {
    onSuccess: () => { clearReaction(); showToast("取り消しました"); },
    onError: () => showToast("取り消しに失敗しました。"),
    onSettled: invalidate,
  };

  const undoUrge = useMutation({
    mutationFn: (id: number) => api.deleteUrge({ id, dataset: effectiveMode }),
    ...undoOptions,
  });

  /* 打刻は1タップで確定。詳細はトーストから任意で追加できる */
  const stamp = useMutation({
    mutationFn: () => api.addRecord({ dataset: effectiveMode, occurredAt: new Date().toISOString(), partner: "self" }),
    onSuccess: ({ record }) => {
      showToast(effectiveMode === "test" ? "検証データに記録しました" : "本番データに記録しました", record);
      showReaction("happy");
    },
    onError: () => showToast("記録に失敗しました。もう一度お試しください。"),
    onSettled: invalidate,
  });

  const undoStamp = useMutation({
    mutationFn: (id: number) => api.deleteRecord({ id, dataset: effectiveMode }),
    ...undoOptions,
  });

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      const payload = {
        dataset: effectiveMode,
        occurredAt: toOccurredAt(f.datetime),
        method: f.method.trim() || null,
        inspiration: f.inspiration,
        partner: f.partner,
        amount: f.amount,
        pleasure: f.pleasure,
        memo: f.memo.trim() || null,
        weightKg: f.weight.trim() ? Number(f.weight) : null,
        weightDate: f.datetime.slice(0, 10),
      };
      return f.id != null ? await api.updateRecord({ id: f.id, ...payload }) : await api.addRecord(payload);
    },
    onSuccess: (_data, f) => {
      closeRecord();
      closeDay();
      showToast(effectiveMode === "test" ? "検証データに保存しました" : "本番データに保存しました");
      if (f.id == null) showReaction("happy");
    },
    onError: () => setSheetError("保存に失敗しました。入力を確認してもう一度どうぞ。"),
    onSettled: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.deleteRecord({ id, dataset: effectiveMode }),
    onSuccess: () => {
      closeRecord();
      showToast("記録を消しました");
    },
    onError: () => setSheetError("削除に失敗しました。"),
    onSettled: invalidate,
  });

  const saveDayWeight = useMutation({
    mutationFn: (args: { date: string; kg: number | null }) => api.setWeight({ dataset: effectiveMode, ...args }),
    onSuccess: (_data, args) => {
      showToast(args.kg == null ? "体重記録を消しました" : "体重を保存しました");
      if (args.kg == null) clearReaction();
      else showReaction("weight", { kg: args.kg });
    },
    onError: () => showToast("体重の保存に失敗しました。20〜300kgの範囲で入力してください。"),
    onSettled: invalidate,
  });

  /* ホームの体重ボタンから、今日の体重をその場で記録する（検証／本番は既存の体重と同じ分離） */
  const saveTodayWeight = useMutation({
    mutationFn: (kg: number) => api.setWeight({ dataset: effectiveMode, date: today, kg }),
    onSuccess: (_data, kg) => {
      closeWeight();
      showToast(`体重 ${kg}kg を${effectiveMode === "test" ? "検証データに" : "本番データに"}記録しました`);
      showReaction("weight", { kg });
    },
    onError: () => setWeightError("保存に失敗しました。20〜300kgの範囲で入力してください。"),
    onSettled: invalidate,
  });

  const deleteTodayWeight = useMutation({
    mutationFn: () => api.setWeight({ dataset: effectiveMode, date: today, kg: null }),
    onSuccess: () => {
      closeWeight();
      clearReaction();
      showToast("今日の体重記録を消しました");
    },
    onError: () => setWeightError("削除に失敗しました。"),
    onSettled: invalidate,
  });

  const resetTest = useMutation({
    mutationFn: () => api.resetTestData({}),
    onSuccess: () => {
      closeSettings();
      showToast("検証データをサンプルに戻しました");
    },
    onError: () => showToast("初期化に失敗しました。"),
    onSettled: invalidate,
  });

  return { saveUrge, removeUrge, undoUrge, stamp, undoStamp, save, remove, saveDayWeight, saveTodayWeight, deleteTodayWeight, resetTest };
}
