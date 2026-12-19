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
  byDate, urgesByDate, weightByDate, weights, holds, timeOffset, sheets, mutations, graphStartDate,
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
  weights: WeightItem[];
  holds: readonly Hold[];
  timeOffset: number;
  graphStartDate: string | null;
  sheets: ReturnType<typeof useRecordSheets>;
  mutations: ReturnType<typeof useRecordMutations>;
}) {
  const {
    sheet, urgeSheet, weightSheetDate, sheetError, urgeError, weightError, blankForm,
    editRecord, editUrge, closeRecord, closeUrge, closeWeight, openSheet, openUrgeSheet, openWeightSheet,
  } = sheets;
  const { save, remove, saveWeight, saveUrge, removeUrge } = mutations;
  const dayAvailable = dayOpen && !sheet && !urgeSheet && !weightSheetDate && !historyOpen;
  const currentKg = weightSheetDate ? weightByDate.get(weightSheetDate) : undefined;
  const previous = weightSheetDate ? weights.filter(({ date }) => date < weightSheetDate).at(-1) ?? null : null;
  const dayDatetime = (fallbackTime: string) => `${selected}T${selected === today ? tokyoParts(new Date()).time : fallbackTime}`;

  return (
    <>
      {dayAvailable && (
        <DaySheet
          key={selected}
          date={selected}
          isToday={selected === today}
          records={byDate.get(selected) ?? []}
          urges={urgesByDate.get(selected) ?? []}
          weight={weightByDate.get(selected)}
          holdLabel={[calendarHoldLabel(holdsOnDay(selected, holds), Date.now() + timeOffset),
            failedHoldDays(holds).has(selected) && holdFailureLabel].filter(Boolean).join(" ・ ")}
          onAddRecord={() => openSheet("ととのいを追加", blankForm(dayDatetime("23:00")))}
          onEdit={editRecord}
          onEditUrge={editUrge}
          onAddUrge={() =>
            openUrgeSheet({
              id: null,
              datetime: dayDatetime("22:00"),
              showDatetime: true,
            })
          }
          onOpenWeight={() => openWeightSheet(selected)}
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
          returnToDay={dayOpen}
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
          returnToDay={dayOpen}
          onClose={closeUrge}
        />
      )}

      {weightSheetDate && (
        <WeightSheet
          key={`${effectiveMode}-${weightSheetDate}`}
          date={weightSheetDate}
          isToday={weightSheetDate === today}
          future={weightSheetDate > today}
          initialKg={currentKg ?? previous?.kg ?? null}
          recordedKg={currentKg}
          previous={previous}
          saving={saveWeight.isPending}
          error={weightError}
          onSave={(kg) => saveWeight.mutate({ date: weightSheetDate, kg })}
          onDelete={currentKg != null ? () => saveWeight.mutate({ date: weightSheetDate, kg: null }) : null}
          returnToDay={dayOpen}
          onClose={closeWeight}
        />
      )}
    </>
  );
}
