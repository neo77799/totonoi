import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dailyCheckInDay, jstCalendarDay, type DailyIntention } from "../../../server/src/daily/day";
import { api, type ApiResponse } from "../api";
import type { Mode } from "../records/types";
import type { DailyAnswers } from "./model";

const dayMs = 86_400_000;
export const dailyCheckInQueryKey = (mode: Mode) => ["dailyCheckIn", mode] as const;
type Snapshot = ApiResponse<typeof api, "getDailyCheckIn"> & { receivedAt: number; offset: number };
type Claim = { mode: Mode; day: string; token: string };

export function useDailyCheckIn({ mode, enabled, canOpen, invalidateRecords }: {
  mode: Mode;
  enabled: boolean;
  canOpen: boolean;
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
  const [visit, setVisit] = useState(Date.now);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [claims, setClaims] = useState<Partial<Record<Mode, Claim>>>({});
  const claim = claims[mode];
  const displayed = useRef(new Set<string>());
  const inFlight = useRef(new Set<string>());
  const retryTokens = useRef(new Map<string, string>());
  const failedVisit = useRef(new Map<string, number>());
  const [error, setError] = useState("");
  const [intentionError, setIntentionError] = useState("");

  const now = Math.max(clock, snapshot?.receivedAt ?? clock) + offset;
  const day = dailyCheckInDay(now);
  const calendarDay = jstCalendarDay(now);
  const current = snapshot?.day === day ? snapshot : undefined;
  const dialogVisible = !!claim && canOpen && visible && (claim.day === day || displayed.current.has(claim.token));
  const getNow = () => Date.now() + offset;

  function enterHome() {
    const time = Date.now();
    setClock(time);
    setVisit(time);
  }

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

  useEffect(() => {
    if (!enabled || !canOpen || !visible || claim || !current || status.isFetching) return;
    const id = `${mode}:${day}`;
    if (inFlight.current.has(id) || failedVisit.current.get(id) === visit) return;
    const previousToken = retryTokens.current.get(id);
    if (current.status !== "available" && !(current.status === "claimed" && previousToken)) return;
    const token = previousToken ?? crypto.randomUUID();
    retryTokens.current.set(id, token);
    inFlight.current.add(id);
    void api.claimDailyCheckIn({ dataset: mode, day, token }).then(({ claimed }) => {
      retryTokens.current.delete(id);
      if (claimed) {
        // Retain a claim that arrives during another dialog or while the screen is hidden.
        setClaims((previous) => ({ ...previous, [mode]: { mode, day, token } }));
        client.setQueryData<Snapshot>(dailyCheckInQueryKey(mode), (old) => old?.day === day ? { ...old, status: "claimed" } : old);
      } else {
        failedVisit.current.set(id, visit);
        void client.invalidateQueries({ queryKey: dailyCheckInQueryKey(mode) });
      }
    }).catch(() => {
      // Retry with the same token on the next visible visit if the response was lost.
      failedVisit.current.set(id, visit);
    }).finally(() => inFlight.current.delete(id));
  }, [canOpen, claim, client, current?.status, day, enabled, mode, status.isFetching, visible, visit]);

  useEffect(() => {
    if (!claim || claim.day === day || displayed.current.has(claim.token)) return;
    setClaims((previous) => ({ ...previous, [mode]: undefined }));
  }, [claim, day, mode]);

  const finish = useMutation({
    mutationFn: async ({ claim: answerClaim, answers }: { claim: Claim; answers?: DailyAnswers }) => {
      const input = { dataset: answerClaim.mode, day: answerClaim.day, token: answerClaim.token };
      return answers ? api.saveDailyCheckIn({ ...input, ...answers }) : api.skipDailyCheckIn(input);
    },
    onMutate: () => setError(""),
    onSuccess: async (_result, { claim: answerClaim, answers }) => {
      displayed.current.delete(answerClaim.token);
      setClaims((previous) => ({ ...previous, [answerClaim.mode]: undefined }));
      client.setQueryData<Snapshot>(dailyCheckInQueryKey(answerClaim.mode), (old) => old?.day === answerClaim.day
        ? { ...old, status: answers ? "saved" : "skipped", intention: answers?.intention ?? null } : old);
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

  return {
    day, calendarDay, intention: current?.intention ?? null, claim, dialogVisible, getNow, enterHome,
    submit: (answers: DailyAnswers) => { if (claim && !finish.isPending) finish.mutate({ claim, answers }); },
    skip: () => { if (claim && !finish.isPending) finish.mutate({ claim }); },
    busy: finish.isPending, error,
    changeIntention: (intention: DailyIntention) => { if (current?.intention && !change.isPending) change.mutate({ date: current.day, intention, dataset: mode }); },
    changing: change.isPending, intentionError,
  };
}
