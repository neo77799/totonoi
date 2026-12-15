import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { counselingQueryKey } from "../counseling/useCounseling";
import { dailyCheckInQueryKey } from "../daily/useDailyCheckIn";
import type { Reaction, ReactionDetail } from "../mascot/types";
import { localInputValue, toOccurredAt } from "./dates";
import type { FormState, Mode, RecordItem, UrgeItem } from "./types";
import type { ConfirmHoldImpact } from "../support/useHoldConfirmation";
import { pickDialogue } from "../support/dialogue";
import { remaining } from "../support/model";

export function useRecordMutations({
  effectiveMode, today, invalidate, showToast, showReaction, clearReaction,
  closeDay, closeRecord, closeUrge, closeWeight, closeSettings,
  setSheetError, setUrgeError, setWeightError, confirmHold,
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
  confirmHold: ConfirmHoldImpact;
}) {
  const queryClient = useQueryClient();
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
    mutationFn: (requestKey: string) => api.stampRecord({ dataset: effectiveMode, requestKey }),
    retry: 1,
    onSuccess: ({ record, endedHold }) => {
      const location = effectiveMode === "test" ? "検証データに記録しました" : "本番データに記録しました";
      showToast(endedHold ? location + "。おあずけは失敗として残しました。" : location, record);
      if (endedHold) clearReaction();
      else showReaction("happy");
    },
    onError: () => showToast("記録に失敗しました。もう一度お試しください。"),
    onSettled: invalidate,
  });

  const undoStamp = useMutation({
    mutationFn: (id: number) => api.undoStamp({ id, dataset: effectiveMode }),
    ...undoOptions,
    onSuccess: ({ restoredDeadline }) => {
      undoOptions.onSuccess();
      if (restoredDeadline != null) showReaction("happy", {
        dialogue: pickDialogue("holdRestored", { remaining: remaining(restoredDeadline - Date.now()) }),
      });
    },
    onError: (error) => showToast(error.message || "取り消しに失敗しました。"),
  });

  const save = useMutation({
    mutationFn: async (f: FormState) => {
      const originalTime = f.originalOccurredAt;
      const occurredAt = originalTime && f.datetime === localInputValue(new Date(originalTime))
        ? originalTime : toOccurredAt(f.datetime);
      const approval = await confirmHold({ dataset: effectiveMode, occurredAt, id: f.id ?? undefined });
      if (approval == null) return null;
      const payload = {
        dataset: effectiveMode,
        occurredAt,
        holdToken: approval.token,
        method: f.method.trim() || null,
        inspiration: f.inspiration,
        otomoId: f.otomoId,
        partner: f.partner,
        companionKind: f.partner === "partner" ? f.companionKind ?? null : null,
        shopDetails: f.partner === "partner" && f.companionKind === "shop" ? f.shopDetails ?? null : null,
        amount: f.amount,
        pleasure: f.pleasure,
        memo: f.memo.trim() || null,
        weightKg: f.weight.trim() ? Number(f.weight) : null,
        weightDate: f.datetime.slice(0, 10),
      };
      return f.id != null
        ? await api.updateRecord({ id: f.id, ...payload })
        : await api.addRecord({ ...payload, requestKey: crypto.randomUUID() });
    },
    onSuccess: (data, f) => {
      if (!data) return;
      closeRecord();
      closeDay();
      showToast(effectiveMode === "test" ? "検証データに保存しました" : "本番データに保存しました");
      if (f.id == null) showReaction("happy");
    },
    onError: (error) => setSheetError(error.message || "保存に失敗しました。入力を確認してもう一度どうぞ。"),
    onSettled: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: number) => {
      const approval = await confirmHold({ id, dataset: effectiveMode, occurredAt: null });
      if (approval == null) return null;
      return api.deleteRecord({ id, dataset: effectiveMode, holdToken: approval.token });
    },
    onSuccess: (data) => {
      if (!data) return;
      closeRecord();
      showToast("記録を消しました");
    },
    onError: (error) => setSheetError(error.message || "削除に失敗しました。"),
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
    onSuccess: async () => {
      closeSettings();
      showToast("検証データをサンプルに戻しました");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: counselingQueryKey("test") }),
        queryClient.invalidateQueries({ queryKey: dailyCheckInQueryKey("test") }),
      ]);
    },
    onError: () => showToast("初期化に失敗しました。"),
    onSettled: invalidate,
  });

  return { saveUrge, removeUrge, undoUrge, stamp, undoStamp, save, remove, saveDayWeight, saveTodayWeight, deleteTodayWeight, resetTest };
}
