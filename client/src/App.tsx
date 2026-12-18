import { useEffect, useRef, useState } from "react";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { useQuery } from "@tanstack/react-query";
import { TEST_PRESETS, type TestPresetId } from "../../server/src/test-data/presets";
import { api } from "./api";
import { CalendarScreen } from "./calendar/CalendarScreen";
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
import { HomeProfileControls } from "./profile/HomeProfileControls";
import { nextRestQuestion } from "./profile/model";
import { ProfileSetup } from "./profile/ProfileForms";
import { ProfileContext, useProfileSettings } from "./profile/useProfile";
import { dateKey, localInputValue } from "./records/dates";
import { ShopBookProvider } from "./shop/ShopBookProvider";
import { ShopHistoryProvider } from "./records/companion/ShopHistoryProvider";
import type { Mode } from "./records/types";
import { RecordOverlays } from "./records/RecordOverlays";
import { useRecordData } from "./records/useRecordData";
import { useRecordMutations } from "./records/useRecordMutations";
import { useRecordSheets } from "./records/useRecordSheets";
import { useRecordsQuery } from "./records/useRecordsQuery";
import { PrivacyOverlay } from "./settings/PrivacyOverlay";
import { SettingsSheet } from "./settings/SettingsSheet";
import { useAppearance } from "./settings/useAppearance";
import { usePrivacy } from "./settings/usePrivacy";
import { useTestPresetReset } from "./settings/useTestPresetReset";
import { GraphScreen } from "./stats/GraphScreen";
import { RestEntry } from "./support/rest/RestEntry";
import { RestSheet } from "./support/rest/RestSheet";
import { SupportScreen } from "./support/SupportScreen";
import { resetSupportDrafts } from "./support/drafts";
import { HoldConfirmation, useHoldConfirmation } from "./support/useHoldConfirmation";
import { useSupport } from "./support/useSupport";

export function App() {
  const capabilities = useQuery({
    queryKey: ["appCapabilities"],
    queryFn: () => api.getAppCapabilities({}),
    staleTime: Infinity,
  });
  if (!capabilities.data) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-2xl bg-[var(--bg)] px-4 text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <RecordsStatus loading={capabilities.isPending} failed={capabilities.isError} onRetry={() => void capabilities.refetch()} />
      </main>
    );
  }
  const { dataset } = capabilities.data;
  return <SpaceApp key={dataset} effectiveMode={dataset} />;
}

function SpaceApp({ effectiveMode }: { effectiveMode: Mode }) {
  const { appearance, changeAppearance } = useAppearance();
  const { query, invalidate } = useRecordsQuery(effectiveMode);
  const profileSettings = useProfileSettings(effectiveMode);
  const { profile } = profileSettings;
  const [tab, setTab] = useState<Tab>("home");
  const [supportEntry, setSupportEntry] = useState<"hold" | "plan">();
  const [rest, setRest] = useState<{ onFinished?: () => void }>();
  const restOpen = rest != null;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [testPresetRevision, setTestPresetRevision] = useState(0);
  const { hideOnOpen, hidden, setHidden, changeHideOnOpen } = usePrivacy();
  const { toast, showToast, dismissToast } = useToast();
  const support = useSupport(effectiveMode, true);
  const counseling = useCounseling(effectiveMode, tab === "graph");
  const holds = support.data?.holds ?? [];
  const activeHold = holds.find((hold) => hold.status === "active");
  const timeOffset = support.data?.offset ?? 0;
  const { confirm, message: holdMessage, answer, dismiss } = useHoldConfirmation();

  useEffect(() => {
    if (hidden) dismiss();
  }, [hidden, dismiss]);

  useEffect(() => {
    if (hidden || holdMessage) {
      setRest(undefined);
      setProfileOpen(false);
    }
  }, [hidden, holdMessage]);

  const today = dateKey(new Date());
  const { monthCursor, selected, selectDay, dayOpen, setDayOpen, calendarCells, moveMonth, goToToday, view, setView } = useCalendar(today);
  const { records, urges, weights, weightByDate, todayWeight, previousWeight, byDate, urgesByDate, stats } =
    useRecordData(query.data, today);
  const { mood, message, nextMessage, showReaction, clearReaction } = useTotomaru(stats, records, urges, weights, profile);
  const sheets = useRecordSheets(weightByDate);
  const {
    sheet, urgeSheet, weightSheetOpen,
    setSheetError, setUrgeError, setWeightError,
    openSheet, openUrgeSheet, openWeightSheet, formFromRecord, blankForm, editRecord, editUrge,
    closeRecord, closeUrge, closeWeight,
  } = sheets;

  const closeDay = () => setDayOpen(false);
  const closeSettings = () => setSettingsOpen(false);
  const mutations = useRecordMutations({
    effectiveMode, today, invalidate, showToast, showReaction, clearReaction,
    closeDay, closeRecord, closeUrge, closeWeight,
    setSheetError, setUrgeError, setWeightError, confirmHold: confirm,
  });
  const { undoUrge, stamp, undoStamp } = mutations;
  const resetTest = useTestPresetReset(invalidate, openTestPreset);

  function openTestPreset(preset: TestPresetId) {
    profileSettings.resetTest();
    setTestPresetRevision((revision) => revision + 1);
    setSupportEntry(undefined);
    dismiss();
    clearReaction();
    resetSupportDrafts("test");
    setRest(undefined);
    setProfileOpen(false);
    setHistoryOpen(false);
    closeDay();
    closeRecord();
    closeUrge();
    closeWeight();
    closeSettings();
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
    setSupportEntry("hold");
    setTab("support");
  };

  const ready = query.data;
  const homeVisible = tab === "home" && !!ready && !hidden;
  const homeAvailable = homeVisible && !restOpen && !holdMessage && !settingsOpen && !profileOpen && !dayOpen &&
    !sheet && !urgeSheet && !weightSheetOpen && !historyOpen;
  const daily = useDailyCheckIn({ mode: effectiveMode, enabled: homeVisible, manual: profile.checkIn === "manual", invalidateRecords: invalidate,
    canOpen: homeAvailable && support.isSuccess && !support.data?.sessions.some((session) => session.state === "running") });
  const showProfileIntro = !profile.introduced && homeAvailable && !daily.dialogVisible;
  const { outcome, dismissOutcome } = useHoldOutcome(effectiveMode, support.data, homeAvailable && !daily.dialogVisible);
  const recordUrgeNow = () => openUrgeSheet({ id: null, datetime: localInputValue(new Date()), showDatetime: false });
  const shortcuts = {
    record: { label: "記録を追加", open: () => openSheet("記録を追加", blankForm(localInputValue(new Date()))) },
    weight: { label: "体重を入力", open: openWeightSheet },
    hold: { label: "おあずけを開く", open: openHoldDetails },
    support: { label: "ととのいサポートを開く", open: () => { setSupportEntry("plan"); setTab("support"); } },
  };
  const shortcut = profile.shortcut && shortcuts[profile.shortcut];

  return (
    <ProfileContext.Provider value={profile}>
    <OtomoProvider mode={effectiveMode}>
    <ShopBookProvider mode={effectiveMode}>
    <ShopHistoryProvider records={records}>
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div inert={hidden || holdMessage != null || restOpen || daily.dialogVisible || profileOpen}>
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

        <div inert={settingsOpen}>
        <main className="mx-auto w-full max-w-2xl px-4 pb-32">
          <AppHeader mode={effectiveMode} settingsButton={settingsButton} onHide={() => setHidden(true)} onSettings={() => {
            resetTest.reset();
            setSettingsOpen(true);
          }} />
          <RecordsStatus loading={query.isPending} failed={Boolean(query.error)} onRetry={() => query.refetch()} />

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
              profileControls={<HomeProfileControls showIntro={showProfileIntro} onStart={() => setProfileOpen(true)}
                onDismiss={() => profileSettings.update({ introduced: true })} shortcut={shortcut}
                onCheckIn={daily.manualAvailable ? daily.openManually : undefined} />}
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

          {tab === "support" && (
            support.data ? (
              <SupportScreen key={effectiveMode === "test" ? `test-${testPresetRevision}` : "prod"}
                mode={effectiveMode} data={support.data} offset={support.data.offset}
                onNewShopRecord={(shopDetails) => openSheet("記録を追加", {
                  ...blankForm(localInputValue(new Date())), partner: "partner", companionKind: "shop", shopDetails,
                })}
                onEditShopRecord={editRecord}
                openHold={supportEntry === "hold"} openPlanOnEntry={supportEntry === "plan"} onOpenRest={(onFinished) => setRest({ onFinished })}
                records={!query.data || query.isError ? undefined : records}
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
          setSupportEntry(undefined);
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
        </div>

        {settingsOpen && (
          <SettingsSheet
            mode={effectiveMode}
            appearance={appearance}
            profile={profile}
            onProfile={profileSettings.update}
            onProfileSetup={() => { closeSettings(); setProfileOpen(true); }}
            onAppearance={changeAppearance}
            hideOnOpen={hideOnOpen}
            onHideOnOpen={changeHideOnOpen}
            resetting={resetTest.isPending}
            testPreset={query.data?.testPreset ?? "standard"}
            testResetError={resetTest.isError ? "検証データを入れ替えられませんでした。もう一度お試しください。" : ""}
            onReset={(preset) => {
              if (effectiveMode !== "test" || resetTest.isPending) return;
              daily.discardDraft("test");
              resetTest.mutate(preset);
            }}
            onClose={() => {
              closeSettings();
              requestAnimationFrame(() => settingsButton.current?.focus({ preventScroll: true }));
            }}
          />
        )}

        <RecordOverlays effectiveMode={effectiveMode} today={today} selected={selected} dayOpen={dayOpen} closeDay={closeDay}
          historyOpen={tab === "calendar" && historyOpen} onCloseHistory={() => setHistoryOpen(false)}
          records={records} byDate={byDate} urgesByDate={urgesByDate} weightByDate={weightByDate}
          todayWeight={todayWeight} previousWeight={previousWeight} holds={holds} timeOffset={timeOffset}
          sheets={sheets} mutations={mutations} />
      </div>
      {rest && !hidden && !holdMessage && (
        <RestSheet onClose={() => setRest(undefined)} onHide={() => setHidden(true)}
          question={!rest.onFinished ? nextRestQuestion(profile, daily.day) : undefined}
          onQuestionOpen={(field) => profileSettings.update({ lastRestQuestion: { field, day: daily.day } })}
          onAnswer={(field, value) => profileSettings.update({ [field]: value })}
          onFinished={rest.onFinished && (() => { setRest(undefined); rest.onFinished?.(); })}
          onRecord={rest.onFinished ? undefined : () => { setRest(undefined); recordUrgeNow(); }} />
      )}
      {profileOpen && !hidden && !holdMessage && <ProfileSetup profile={profile}
        onSave={(changes) => { profileSettings.update(changes); setProfileOpen(false); }}
        onClose={() => { profileSettings.update({ introduced: true }); setProfileOpen(false); }} />}
      {daily.claim && <DailyPrompt key={daily.claim.token} consultationDate={daily.claim.day} weightsByDate={weightByDate}
        visible={daily.dialogVisible} getNow={daily.getNow} busy={daily.busy} error={daily.error}
        onSubmit={daily.submit} onSkip={daily.skip} onClose={daily.close} onHide={() => setHidden(true)} />}
      {hidden && <PrivacyOverlay onShow={() => setHidden(false)} />}
      {!hidden && holdMessage && <HoldConfirmation message={holdMessage} onAnswer={answer} />}
    </div>
    </ShopHistoryProvider>
    </ShopBookProvider>
    </OtomoProvider>
    </ProfileContext.Provider>
  );
}
