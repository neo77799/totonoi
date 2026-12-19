import { calendarHoldLabel, failedHoldDays, holdFailureLabel, holdsOnDay } from "../calendar/holdPeriods";
import type { Hold } from "../support/model";
import { tokyoParts } from "./dates";
import { HistorySheet } from "./history/HistorySheet";
import { DaySheet } from "./sheets/DaySheet";
import { RecordSheet } from "./sheets/RecordSheet";
import { UrgeSheet } from "./sheets/UrgeSheet";
import { WeightSheet } from "./sheets/WeightSheet";
import type { Mode, RecordItem, UrgeItem, WeightItem } from "./types";
import type { useRecordMutations } from "./useRecordMutations";
import type { useRecordSheets } from "./useRecordSheets";

export function RecordOverlays({
  effectiveMode, today, selected, dayOpen, closeDay, historyOpen, onCloseHistory, records,
  byDate, urgesByDate, weightByDate, todayWeight, previousWeight, holds, timeOffset, sheets, mutations, graphStartDate,
}: {
  effectiveMode: Mode;
  today: string;
  selected: string;
  dayOpen: boolean;
  closeDay: () => void;
  historyOpen: boolean;
  onCloseHistory: () => void;
  records: RecordItem[];
  byDate: Map<string, RecordItem[]>;
  urgesByDate: Map<string, UrgeItem[]>;
  weightByDate: Map<string, number>;
  todayWeight: number | undefined;
  previousWeight: WeightItem | null;
  holds: readonly Hold[];
  timeOffset: number;
  graphStartDate: string | null;
  sheets: ReturnType<typeof useRecordSheets>;
  mutations: ReturnType<typeof useRecordMutations>;
}) {
  const {
    sheet, urgeSheet, weightSheetOpen, sheetError, urgeError, weightError, blankForm,
    editRecord, editUrge, closeRecord, closeUrge, closeWeight, openUrgeSheet,
  } = sheets;
  const { save, remove, saveDayWeight, saveTodayWeight, deleteTodayWeight, saveUrge, removeUrge } = mutations;

  return (
    <>
      {dayOpen && (
        <DaySheet
          key={selected}
          date={selected}
          isToday={selected === today}
          graphStartDate={graphStartDate}
          records={byDate.get(selected) ?? []}
          urges={urgesByDate.get(selected) ?? []}
          weight={weightByDate.get(selected)}
          holdLabel={[calendarHoldLabel(holdsOnDay(selected, holds), Date.now() + timeOffset),
            failedHoldDays(holds).has(selected) && holdFailureLabel].filter(Boolean).join(" ・ ")}
          initialForm={blankForm(`${selected}T${selected === today ? tokyoParts(new Date()).time : "23:00"}`)}
          saving={save.isPending}
          error={sheetError}
          onSave={(f) => save.mutate(f)}
          onEdit={editRecord}
          onEditUrge={editUrge}
          onAddUrge={() =>
            openUrgeSheet({
              id: null,
              datetime: `${selected}T${selected === today ? tokyoParts(new Date()).time : "22:00"}`,
              showDatetime: true,
            })
          }
          onDeleteWeight={() => saveDayWeight.mutate({ date: selected, kg: null })}
          onClose={closeDay}
        />
      )}

      {historyOpen && (
        <HistorySheet key={effectiveMode} records={records} today={today} active={!sheet}
          onSelect={editRecord} onClose={onCloseHistory} />
      )}

      {sheet && (
        <RecordSheet
          key={sheet.key}
          title={sheet.title}
          subtitle={sheet.subtitle}
          graphStartDate={graphStartDate}
          initial={sheet.form}
          saving={save.isPending}
          error={sheetError}
          onSave={(f) => save.mutate(f)}
          onDelete={sheet.form.id != null ? () => remove.mutate(sheet.form.id as number) : null}
          onClose={closeRecord}
        />
      )}

      {urgeSheet && (
        <UrgeSheet
          key={urgeSheet.key}
          initial={urgeSheet.form}
          graphStartDate={graphStartDate}
          saving={saveUrge.isPending}
          error={urgeError}
          onPick={(level, datetime) => saveUrge.mutate({ dataset: effectiveMode, level, datetime, id: urgeSheet.form.id })}
          onDelete={urgeSheet.form.id != null ? () => removeUrge.mutate(urgeSheet.form.id as number) : null}
          onClose={closeUrge}
        />
      )}

      {weightSheetOpen && (
        <WeightSheet
          key={`${effectiveMode}-${today}`}
          date={today}
          initialKg={todayWeight ?? previousWeight?.kg ?? null}
          todayKg={todayWeight}
          previous={previousWeight}
          saving={saveTodayWeight.isPending || deleteTodayWeight.isPending}
          error={weightError}
          onSave={(kg) => saveTodayWeight.mutate(kg)}
          onDelete={todayWeight != null ? () => deleteTodayWeight.mutate() : null}
          onClose={closeWeight}
        />
      )}
    </>
  );
}
