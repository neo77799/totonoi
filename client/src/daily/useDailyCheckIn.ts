import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DAILY_CLAIM_LEASE_MS, dailyCheckInDay, jstCalendarDay, type DailyIntention } from "../../../server/src/daily/day";
import { api, type ApiResponse } from "../api";
import type { Mode } from "../records/types";
import { clearClaimToken, lockClaim, readClaimToken, storeClaimToken } from "./claimStorage";
import type { DailyAnswers } from "./model";

const dayMs = 86_400_000;
export const dailyCheckInQueryKey = (mode: Mode) => ["dailyCheckIn", mode] as const;
type Snapshot = ApiResponse<typeof api, "getDailyCheckIn"> & { receivedAt: number; offset: number };
type Claim = { mode: Mode; day: string; token: string; release: () => void };

export function useDailyCheckIn({ mode, enabled, canOpen, manual = false, invalidateRecords }: {
  mode: Mode;
  enabled: boolean;
  canOpen: boolean;
  manual?: boolean;
  invalidateRecords: () => Promise<void>;
}) {
  const client = useQueryClient();
  const key = dailyCheckInQueryKey(mode);
  const status = useQuery({ queryKey: key, enabled, queryFn: async (): Promise<Snapshot> => {
    const data = await api.getDailyCheckIn({ dataset: mode });
    const receivedAt = Date.now();
    return { ...data, receivedAt, offset: data.serverNow - receivedAt };
  } });
  const snapshot = status.data;
  const offset = snapshot?.offset ?? 0;
  const [clock, setClock] = useState(Date.now);
  const [visit, setVisit] = useState(0);
  const [, refreshPriority] = useState(0);
  const [manualDay, setManualDay] = useState<string>();
  const [visible, setVisible] = useState(() => !document.hidden);
  const [claims, setClaims] = useState<Partial<Record<Mode, Claim>>>({});
  const claim = claims[mode];
  const displayed = useRef(new Set<string>());
  const inFlight = useRef(new Set<string>());
  const retryTokens = useRef(new Map<string, string>());
  const failedVisit = useRef(new Map<string, number>());
  const closedVisit = useRef(new Map<string, number>());
  const held = useRef(new Map<Mode, Claim>());
  const claimGeneration = useRef({ prod: 0, test: 0 });
  const mounted = useRef(false);
  const [error, setError] = useState("");
  const [intentionError, setIntentionError] = useState("");

  const now = Math.max(clock, snapshot?.receivedAt ?? clock) + offset;
  const day = dailyCheckInDay(now);
  const calendarDay = jstCalendarDay(now);
  const current = snapshot?.day === day ? snapshot : undefined;
  const manualKey = `${mode}:${day}`;
  const shouldOpen = canOpen && (!manual || manualDay === manualKey);
  const dialogVisible = !!claim && canOpen && visible && (claim.day === day || displayed.current.has(claim.token));
  const getNow = () => Date.now() + offset;

  function enterHome() {
    const time = Date.now();
    setClock(time);
    setVisit((previous) => previous + 1);
  }

  useEffect(() => {
    mounted.current = true;
    const locks = held.current;
    return () => {
      mounted.current = false;
      for (const claim of locks.values()) claim.release();
      locks.clear();
    };
  }, []);

  useEffect(() => {
    if (enabled) enterHome();
  }, [enabled, mode]);

  useEffect(() => {
    setError("");
    setIntentionError("");
  }, [mode]);

  useEffect(() => {
    const onVisibility = () => {
      setVisible(!document.hidden);
      if (!document.hidden) enterHome();
    };
    const onFocus = () => { if (!document.hidden) enterHome(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !visible) return;
    const nextConsultation = Date.parse(`${day}T06:00:00+09:00`) + dayMs;
    const nextCalendarDay = Date.parse(`${calendarDay}T00:00:00+09:00`) + dayMs;
    const deadline = Math.min(nextConsultation, nextCalendarDay);
    const timer = window.setTimeout(() => setClock(Date.now()), Math.max(1, deadline - (Date.now() + offset)) + 10);
    return () => window.clearTimeout(timer);
  }, [calendarDay, day, enabled, offset, visible]);

  useEffect(() => {
    if (enabled && visible && snapshot?.day && snapshot.day !== day) {
      void client.invalidateQueries({ queryKey: dailyCheckInQueryKey(mode) });
    }
  }, [client, day, enabled, mode, snapshot?.day, visible]);

  useEffect(() => {
    if (dialogVisible && claim) displayed.current.add(claim.token);
  }, [claim, dialogVisible]);

  const claimAvailableAt = current?.status === "claimed" ? current.claimAvailableAt : null;
  useEffect(() => {
    if (!enabled || !canOpen || !visible || claim || claimAvailableAt == null || closedVisit.current.get(`${mode}:${day}`) === visit) return;
    const timer = window.setTimeout(() => {
      enterHome();
      void client.invalidateQueries({ queryKey: dailyCheckInQueryKey(mode) });
    }, Math.max(50, claimAvailableAt - (Date.now() + offset) + 50));
    return () => window.clearTimeout(timer);
  }, [canOpen, claim, claimAvailableAt, client, day, enabled, mode, offset, visible, visit]);

  useEffect(() => {
    if (!enabled || !shouldOpen || !visible || claim || !current || status.isFetching) return;
    const id = `${mode}:${day}`;
    if (inFlight.current.has(id) || failedVisit.current.get(id) === visit || closedVisit.current.get(id) === visit) return;
    const previousToken = retryTokens.current.get(id) ?? readClaimToken(mode, day);
    if (current.status !== "available" && !(current.status === "claimed" && previousToken)) return;
    inFlight.current.add(id);
    const generation = claimGeneration.current[mode];
    async function acquire() {
      const release = await lockClaim(mode, day);
      if (!release) { failedVisit.current.set(id, visit); return; }
      try {
        if (!mounted.current || held.current.has(mode) || claimGeneration.current[mode] !== generation) return;
        // Read after locking so the previous tab can finish storing its token before we reuse it.
        const token = retryTokens.current.get(id) ?? readClaimToken(mode, day) ?? previousToken ?? crypto.randomUUID();
        retryTokens.current.set(id, token);
        storeClaimToken(mode, day, token);
        const { claimed } = await api.claimDailyCheckIn({ dataset: mode, day, token });
        if (claimGeneration.current[mode] !== generation) return;
        if (!mounted.current || !claimed || held.current.has(mode)) {
          failedVisit.current.set(id, visit);
          void client.invalidateQueries({ queryKey: dailyCheckInQueryKey(mode) });
          return;
        }
        retryTokens.current.delete(id);
        const acquired = { mode, day, token, release };
        held.current.set(mode, acquired);
        setClaims((previous) => ({ ...previous, [mode]: acquired }));
        client.setQueryData<Snapshot>(dailyCheckInQueryKey(mode), (old) => old?.day === day ? { ...old, status: "claimed" } : old);
      } finally {
        if (held.current.get(mode)?.release !== release) release();
      }
    }
    void acquire().catch(() => {
      failedVisit.current.set(id, visit);
    }).finally(() => {
      inFlight.current.delete(id);
      if (mounted.current) refreshPriority((value) => value + 1);
    });
  }, [shouldOpen, claim, client, current?.status, day, enabled, mode, status.isFetching, visible, visit]);

  function releaseClaim(current: Claim) {
    if (held.current.get(current.mode) !== current) return;
    current.release();
    held.current.delete(current.mode);
    displayed.current.delete(current.token);
    setClaims((previous) => ({ ...previous, [current.mode]: undefined }));
  }

  useEffect(() => {
    if (!claim || claim.day === day || displayed.current.has(claim.token)) return;
    releaseClaim(claim);
  }, [claim, day]);

  // An open dialog keeps presenting the same consultation across midnight or 06:00.
  // Closing or reloading relinquishes its browser lock; the server lease fences other browsers.
  useEffect(() => {
    if (!claim) return;
    const renew = () => {
      if (held.current.get(claim.mode) !== claim) return;
      void api.claimDailyCheckIn({ dataset: claim.mode, day: claim.day, token: claim.token }).then(({ claimed }) => {
        if (claimed || held.current.get(claim.mode) !== claim) return;
        releaseClaim(claim);
        void client.invalidateQueries({ queryKey: dailyCheckInQueryKey(claim.mode) });
      }).catch(() => { /* A later heartbeat or the save can still use this token. */ });
    };
    const timer = window.setInterval(renew, DAILY_CLAIM_LEASE_MS / 4);
    return () => window.clearInterval(timer);
  }, [claim, client]);

  const finish = useMutation({
    mutationFn: async ({ claim: answerClaim, answers }: { claim: Claim; answers?: DailyAnswers }) => {
      const input = { dataset: answerClaim.mode, day: answerClaim.day, token: answerClaim.token };
      return answers ? api.saveDailyCheckIn({ ...input, ...answers }) : api.skipDailyCheckIn(input);
    },
    onMutate: () => setError(""),
    onSuccess: async (_result, { claim: answerClaim, answers }) => {
      setManualDay(undefined);
      clearClaimToken(answerClaim.mode, answerClaim.day, answerClaim.token);
      client.setQueryData<Snapshot>(dailyCheckInQueryKey(answerClaim.mode), (old) => old?.day === answerClaim.day
        ? { ...old, status: answers ? "saved" : "skipped", intention: answers?.intention ?? null } : old);
      releaseClaim(answerClaim);
      await Promise.all([client.invalidateQueries({ queryKey: dailyCheckInQueryKey(answerClaim.mode) }), answers && invalidateRecords()]);
    },
    onError: async (cause) => {
      const message = cause instanceof Error ? cause.message : "もう一度試してください。";
      if (message.startsWith("体重の記録が変わりました")) await invalidateRecords();
      setError(message);
    },
  });

  const change = useMutation({
    mutationFn: ({ date, intention, dataset }: { date: string; intention: DailyIntention; dataset: Mode }) =>
      api.updateDailyIntention({ dataset, day: date, intention }),
    onMutate: () => setIntentionError(""),
    onSuccess: async (_result, { date, intention, dataset }) => {
      client.setQueryData<Snapshot>(dailyCheckInQueryKey(dataset), (old) => old?.day === date ? { ...old, intention } : old);
      await client.invalidateQueries({ queryKey: dailyCheckInQueryKey(dataset) });
    },
    onError: (cause) => setIntentionError(cause instanceof Error ? cause.message : "予定を変更できませんでした。"),
  });

  const currentClaimKey = `${mode}:${day}`;
  const opening = enabled && visible && shouldOpen && !claim && (
    (status.isPending && status.isFetching) || (
      failedVisit.current.get(currentClaimKey) !== visit && closedVisit.current.get(currentClaimKey) !== visit &&
      (inFlight.current.has(currentClaimKey) || current?.status === "available" ||
        (current?.status === "claimed" && (retryTokens.current.has(currentClaimKey) || !!readClaimToken(mode, day))))
    )
  );

  return {
    day, calendarDay, intention: current?.intention ?? null, claim, dialogVisible, opening, getNow, enterHome,
    manualAvailable: manual && current?.status != null && current.status !== "saved" && current.status !== "skipped",
    openManually: () => {
      setManualDay(manualKey);
      enterHome();
    },
    discardDraft: (dataset: Mode) => {
      setManualDay((requested) => requested?.startsWith(`${dataset}:`) ? undefined : requested);
      claimGeneration.current[dataset]++;
      const active = held.current.get(dataset);
      if (active) releaseClaim(active);
      for (const entries of [retryTokens.current, failedVisit.current, closedVisit.current]) {
        for (const key of entries.keys()) {
          if (key.startsWith(`${dataset}:`)) entries.delete(key);
        }
      }
      if (dataset === mode) {
        setError("");
        setIntentionError("");
      }
    },
    submit: (answers: DailyAnswers) => { if (claim && !finish.isPending) finish.mutate({ claim, answers }); },
    skip: () => { if (claim && !finish.isPending) finish.mutate({ claim }); },
    close: () => {
      if (!claim || finish.isPending) return;
      setManualDay(undefined);
      closedVisit.current.set(`${claim.mode}:${claim.day}`, visit);
      setError("");
      releaseClaim(claim);
      void client.invalidateQueries({ queryKey: dailyCheckInQueryKey(claim.mode) });
    },
    busy: finish.isPending, error,
    changeIntention: (intention: DailyIntention) => { if (current?.intention && !change.isPending) change.mutate({ date: current.day, intention, dataset: mode }); },
    changing: change.isPending, intentionError,
  };
}
