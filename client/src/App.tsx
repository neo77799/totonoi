import { useEffect, useState } from "react";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { TEST_PRESETS, type TestPresetId } from "../../server/src/test-data/presets";
import { CalendarScreen } from "./calendar/CalendarScreen";
import { calendarHoldLabel, failedHoldDays, holdFailureLabel, holdsOnDay } from "./calendar/holdPeriods";
import { useCalendar } from "./calendar/useCalendar";
import { AppHeader } from "./components/AppHeader";
import { BottomTabs, type Tab } from "./components/BottomTabs";
import { RecordsStatus } from "./components/RecordsStatus";
import { ToastNotice } from "./components/ToastNotice";
import { useToast } from "./components/useToast";
import { useCounseling } from "./counseling/useCounseling";
import { DailyIntentionCard } from "./daily/DailyIntentionCard";
import { DailyPrompt } from "./daily/DailyPrompt";
import { useDailyCheckIn } from "./daily/useDailyCheckIn";
import { HomeScreen } from "./home/HomeScreen";
import { useHoldOutcome } from "./home/useHoldOutcome";
import { useTotomaru } from "./mascot/useTotomaru";
import { OtomoProvider } from "./otomo/OtomoProvider";
import { dateKey, localInputValue, tokyoParts } from "./records/dates";
import { HistorySheet } from "./records/history/HistorySheet";
import { ShopHistoryProvider } from "./records/companion/ShopHistoryProvider";
import { DaySheet } from "./records/sheets/DaySheet";
import { RecordSheet } from "./records/sheets/RecordSheet";
import { UrgeSheet } from "./records/sheets/UrgeSheet";
import { WeightSheet } from "./records/sheets/WeightSheet";
import type { Mode } from "./records/types";
import { useRecordData } from "./records/useRecordData";
import { useRecordMutations } from "./records/useRecordMutations";
import { useRecordSheets } from "./records/useRecordSheets";
import { persistMode, useRecordsQuery } from "./records/useRecordsQuery";
import { PrivacyOverlay } from "./settings/PrivacyOverlay";
import { SettingsSheet } from "./settings/SettingsSheet";
import { useAppearance } from "./settings/useAppearance";
import { usePrivacy } from "./settings/usePrivacy";
import { GraphScreen } from "./stats/GraphScreen";
import { RestEntry } from "./support/rest/RestEntry";
import { RestSheet } from "./support/rest/RestSheet";
import { SupportScreen } from "./support/SupportScreen";
import type { PausedSurvey } from "./support/surveyFlow";
import { HoldConfirmation, useHoldConfirmation } from "./support/useHoldConfirmation";
import { useSupport } from "./support/useSupport";

export function App() {
  const { appearance, changeAppearance } = useAppearance();
  const { mode, effectiveMode, query, invalidate, setMode } = useRecordsQuery();
  const [tab, setTab] = useState<Tab>("home");
  const [openHold, setOpenHold] = useState(false);
  const [rest, setRest] = useState<{ onFinished?: () => void }>();
  const restOpen = rest != null;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [testPresetRevision, setTestPresetRevision] = useState(0);
  const [pausedSurvey, setPausedSurvey] = useState<PausedSurvey>();
  const { hideOnOpen, hidden, setHidden, changeHideOnOpen } = usePrivacy();
  const { toast, showToast, dismissToast } = useToast();
  const support = useSupport(effectiveMode, mode !== null);
  const counseling = useCounseling(effectiveMode, tab === "graph" && mode !== null);
  const holds = support.data?.holds ?? [];
  const activeHold = holds.find((hold) => hold.status === "active");
  const timeOffset = support.data?.offset ?? 0;
  const { confirm, message: holdMessage, answer, dismiss } = useHoldConfirmation();

  useEffect(() => {
    if (hidden) dismiss();
  }, [hidden, dismiss]);

  useEffect(() => {
    if (hidden || holdMessage) setRest(undefined);
  }, [hidden, holdMessage]);

  const today = dateKey(new Date());
  const { monthCursor, selected, setSelected, selectDay, dayOpen, setDayOpen, calendarCells, moveMonth, goToToday, view, setView } = useCalendar(today);
  const { records, urges, weights, weightByDate, todayWeight, previousWeight, byDate, urgesByDate, stats } =
    useRecordData(query.data, today);
  const { mood, message, nextMessage, showReaction, clearReaction } = useTotomaru(stats, records, urges, weights);
  const {
    sheet, urgeSheet, weightSheetOpen, sheetError, urgeError, weightError,
    setSheetError, setUrgeError, setWeightError,
    openSheet, openUrgeSheet, openWeightSheet, formFromRecord, blankForm, editRecord, editUrge,
    closeRecord, closeUrge, closeWeight,
  } = useRecordSheets(weightByDate);

  const closeDay = () => setDayOpen(false);
  const closeSettings = () => setSettingsOpen(false);
  const { saveUrge, removeUrge, undoUrge, stamp, undoStamp, save, remove, saveDayWeight, saveTodayWeight, deleteTodayWeight, resetTest } =
    useRecordMutations({
      effectiveMode, today, invalidate, showToast, showReaction, clearReaction,
      closeDay, closeRecord, closeUrge, closeWeight, onTestReset: openTestPreset,
      setSheetError, setUrgeError, setWeightError, confirmHold: confirm,
    });

  const switchMode = (m: Mode) => {
    dismiss();
    clearReaction();
    setPausedSurvey(undefined);
    setRest(undefined);
    setHistoryOpen(false);
    setMode(m);
    setSelected(today);
    closeDay();
    closeRecord();
    closeUrge();
    closeWeight();
    closeSettings();
    persistMode(m);
    showToast(m === "test" ? "検証データを表示しています" : "本番データを表示しています");
  };

  function openTestPreset(preset: TestPresetId) {
    setTestPresetRevision((revision) => revision + 1);
    setOpenHold(false);
    switchMode("test");
    goToToday();
    setTab(preset === "timer" ? "support" : preset === "history" ? "calendar" : "home");
    const option = TEST_PRESETS.find(({ id }) => id === preset);
    if (option) showToast(`検証シナリオ「${option.label}」に切り替えました`);
  }

  const openDay = (key: string) => {
    setSheetError("");
    selectDay(key);
  };

  const openHoldDetails = () => {
    setOpenHold(true);
    setTab("support");
  };

  const ready = query.data && mode !== null;
  const homeVisible = tab === "home" && !!ready && !hidden;
  const homeAvailable = homeVisible && !restOpen && !holdMessage && !settingsOpen && !dayOpen &&
    !sheet && !urgeSheet && !weightSheetOpen && !historyOpen;
  const daily = useDailyCheckIn({ mode: effectiveMode, enabled: homeVisible, invalidateRecords: invalidate,
    canOpen: homeAvailable && support.isSuccess && !support.data?.sessions.some((session) => session.state === "running") });
  const { outcome, dismissOutcome } = useHoldOutcome(effectiveMode, support.data, homeAvailable && !daily.dialogVisible);
  const recordUrgeNow = () => openUrgeSheet({ id: null, datetime: localInputValue(new Date()), showDatetime: false });

  return (
    <OtomoProvider mode={effectiveMode}>
    <ShopHistoryProvider records={records}>
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div inert={hidden || holdMessage != null || restOpen || daily.dialogVisible}>
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        {/* クレヨンのかすれ・ゆがみ用フィルタ（カレンダーマーク用） */}
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <defs>
            <filter id="crayon-rough" x="-30%" y="-30%" width="160%" height="160%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
            </filter>
          </defs>
        </svg>

        <main className="mx-auto w-full max-w-2xl px-4 pb-32">
            <AppHeader mode={effectiveMode} onHide={() => setHidden(true)} onSettings={() => {
              resetTest.reset();
              setSettingsOpen(true);
            }} />
          <RecordsStatus loading={query.isPending || mode === null} failed={Boolean(query.error)} onRetry={() => query.refetch()} />

          {tab === "home" && !ready && activeHold && (
            <RestEntry hold={activeHold} offset={timeOffset} onOpen={() => setRest({})} />
          )}
          {tab === "home" && ready && (
            <HomeScreen
              today={today}
              records={records}
              urges={urges}
              stats={stats}
              todayWeight={todayWeight}
              previousWeight={previousWeight}
              mood={mood}
              message={message}
              stamping={stamp.isPending}
              dailyIntention={daily.intention && <DailyIntentionCard consultationDate={daily.day} calendarDate={daily.calendarDay}
                intention={daily.intention} busy={daily.changing} error={daily.intentionError} onChange={daily.changeIntention} />}
              hold={activeHold}
              timeOffset={timeOffset}
              outcome={outcome}
              onDismissOutcome={dismissOutcome}
              onOpenHold={openHoldDetails}
              onOpenRest={() => setRest({})}
              onNextMessage={nextMessage}
              onStamp={() => stamp.mutate({ dataset: effectiveMode, requestKey: crypto.randomUUID() })}
              onAddUrge={recordUrgeNow}
              onAddWeight={openWeightSheet}
              editRecord={editRecord}
              editUrge={editUrge}
            />
          )}

          {tab === "support" && mode !== null && (
            support.data ? (
              <SupportScreen key={effectiveMode === "test" ? `test-${testPresetRevision}` : "prod"}
                mode={effectiveMode} data={support.data} offset={support.data.offset}
                openHold={openHold} onOpenRest={(onFinished) => setRest({ onFinished })}
                records={!query.data || query.isError ? undefined : records} pausedSurvey={pausedSurvey} onPause={setPausedSurvey}
                invalidate={invalidate} confirm={confirm} onHoldStarted={dismissToast} />
            ) : (
              <RecordsStatus loading={support.isPending} failed={support.isError} onRetry={() => support.refetch()} />
            )
          )}

          {tab === "calendar" && ready && (
            <CalendarScreen
              today={today}
              selected={selected}
              monthCursor={monthCursor}
              calendarCells={calendarCells}
              byDate={byDate}
              urgesByDate={urgesByDate}
              weightByDate={weightByDate}
              holds={holds}
              offset={timeOffset}
              view={view}
              onView={setView}
              onToday={goToToday}
              onMoveMonth={moveMonth}
              onSelect={openDay}
              onOpenHistory={() => setHistoryOpen(true)}
            />
          )}

          {tab === "graph" && ready && (
            <GraphScreen records={records} urges={urges} weights={weights} today={today} stats={stats}
              support={support.data} counseling={counseling.data} serverNow={Date.now() + timeOffset}
              onRetrySupport={support.isError ? () => void support.refetch() : undefined}
              onRetryCounseling={counseling.isError ? () => void counseling.refetch() : undefined} />
          )}
        </main>

        <BottomTabs tab={tab} onChange={(next) => {
          setOpenHold(false);
          setHistoryOpen(false);
          setTab(next);
          if (next === "home") daily.enterHome();
        }} />

        {toast && (toast.dataset == null || toast.dataset === effectiveMode) && (
          <ToastNotice
            key={toast.id}
            toast={toast}
            onClose={dismissToast}
            onDetails={(record) =>
              openSheet("詳細を追加", formFromRecord(record), "もう記録済みです。閉じても記録は残ります。")
            }
            onUndoRecord={(id) => undoStamp.mutate({ dataset: toast.dataset ?? effectiveMode, id })}
            onUndoUrge={(id) => undoUrge.mutate({ dataset: toast.dataset ?? effectiveMode, id })}
          />
        )}

        {settingsOpen && (
          <SettingsSheet
            mode={effectiveMode}
            appearance={appearance}
            onAppearance={changeAppearance}
            hideOnOpen={hideOnOpen}
            onHideOnOpen={changeHideOnOpen}
            counts={query.data?.counts}
            resetting={resetTest.isPending}
            testPreset={query.data?.testPreset ?? "standard"}
            testResetError={resetTest.isError ? "検証データを入れ替えられませんでした。もう一度お試しください。" : ""}
            onMode={switchMode}
            onReset={(preset) => {
              if (resetTest.isPending) return;
              daily.discardDraft("test");
              resetTest.mutate(preset);
            }}
            onClose={closeSettings}
          />
        )}

        {dayOpen && (
          <DaySheet
            key={selected}
            date={selected}
            isToday={selected === today}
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

        {tab === "calendar" && historyOpen && (
          <HistorySheet key={effectiveMode} records={records} today={today} active={!sheet}
            onSelect={editRecord} onClose={() => setHistoryOpen(false)} />
        )}

        {sheet && (
          <RecordSheet
            key={sheet.key}
            title={sheet.title}
            subtitle={sheet.subtitle}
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
      </div>
      {rest && !hidden && !holdMessage && (
        <RestSheet onClose={() => setRest(undefined)} onHide={() => setHidden(true)}
          onFinished={rest.onFinished && (() => { setRest(undefined); rest.onFinished?.(); })}
          onRecord={mode == null || rest.onFinished ? undefined : () => { setRest(undefined); recordUrgeNow(); }} />
      )}
      {daily.claim && <DailyPrompt key={daily.claim.token} consultationDate={daily.claim.day} weightsByDate={weightByDate}
        visible={daily.dialogVisible} getNow={daily.getNow} busy={daily.busy} error={daily.error}
        onSubmit={daily.submit} onSkip={daily.skip} onClose={daily.close} onHide={() => setHidden(true)} />}
      {hidden && <PrivacyOverlay onShow={() => setHidden(false)} />}
      {!hidden && holdMessage && <HoldConfirmation message={holdMessage} onAnswer={answer} />}
    </div>
    </ShopHistoryProvider>
    </OtomoProvider>
  );
}
