import { useState } from "react";
import { dateKey, localInputValue } from "./dates";
import type { FormState, RecordItem, UrgeFormState, UrgeItem } from "./types";

export function useRecordSheets(weightByDate: Map<string, number>) {
  const [sheet, setSheet] = useState<{ title: string; subtitle?: string; form: FormState; key: number } | null>(null);
  const [urgeSheet, setUrgeSheet] = useState<{ form: UrgeFormState; key: number } | null>(null);
  const [urgeError, setUrgeError] = useState("");
  const [weightSheetDate, setWeightSheetDate] = useState<string | null>(null);
  const [weightError, setWeightError] = useState("");
  const [sheetError, setSheetError] = useState("");

  const openSheet = (title: string, form: FormState, subtitle?: string) => {
    setSheetError("");
    setSheet({ title, subtitle, form, key: Date.now() });
  };
  const formFromRecord = (r: RecordItem): FormState => ({
    id: r.id,
    datetime: localInputValue(new Date(r.occurredAt)),
    originalOccurredAt: r.occurredAt,
    method: r.method ?? "",
    inspiration: r.inspiration ?? null,
    otomoId: r.otomoId,
    otomoLabel: r.otomoLabel,
    partner: r.partner,
    companionKind: r.companionKind,
    shopDetails: r.shopDetails,
    estimatedMinutes: r.estimatedMinutes?.toString() ?? "",
    hasMeasurement: r.measurement != null,
    amount: r.amount,
    pleasure: r.pleasure,
    memo: r.memo ?? "",
    weight: weightByDate.get(dateKey(new Date(r.occurredAt)))?.toString() ?? "",
  });
  const blankForm = (datetime: string): FormState => ({
    id: null,
    datetime,
    method: "",
    inspiration: null,
    partner: "self",
    companionKind: null,
    shopDetails: null,
    amount: null,
    pleasure: null,
    memo: "",
    weight: weightByDate.get(datetime.slice(0, 10))?.toString() ?? "",
  });
  const editRecord = (r: RecordItem) => openSheet("記録を編集", formFromRecord(r));

  const openUrgeSheet = (form: UrgeFormState) => {
    setUrgeError("");
    setUrgeSheet({ form, key: Date.now() });
  };
  const editUrge = (u: UrgeItem) =>
    openUrgeSheet({ id: u.id, datetime: localInputValue(new Date(u.occurredAt)), showDatetime: true });

  const openWeightSheet = (date: string) => {
    setWeightError("");
    setWeightSheetDate(date);
  };

  return {
    sheet, urgeSheet, weightSheetDate, sheetError, urgeError, weightError,
    setSheetError, setUrgeError, setWeightError,
    openSheet, openUrgeSheet, openWeightSheet, formFromRecord, blankForm, editRecord, editUrge,
    closeRecord: () => setSheet(null),
    closeUrge: () => setUrgeSheet(null),
    closeWeight: () => setWeightSheetDate(null),
  };
}
