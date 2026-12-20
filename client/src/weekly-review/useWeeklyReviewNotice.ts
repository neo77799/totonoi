import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { latestCompletedWeekStart } from "../../../server/src/weekly-review/week";
import { api, type ApiResponse } from "../api";
import type { Mode } from "../records/types";

const pollInterval = 60_000;
export const weeklyReviewNoticeQueryKey = (mode: Mode) => ["weeklyReviewNotice", mode] as const;
export type WeeklyReviewNoticeData = NonNullable<ApiResponse<typeof api, "getWeeklyReviewNotice">["notice"]>;
type Presentation = { notice: WeeklyReviewNoticeData; resetRevision: number };
type Attempt = { key: string; requestId: string; updatedAt: number; pending: boolean; finished: boolean };

export function useWeeklyReviewNotice(mode: Mode, enabled: boolean, resetRevision: number, timeOffset: number) {
  const client = useQueryClient();
  const [visible, setVisible] = useState(() => !document.hidden);
  const [presentation, setPresentation] = useState<Presentation>();
  const attempt = useRef<Attempt | undefined>(undefined);
  const currentRevision = useRef(resetRevision);
  const queryKey = [...weeklyReviewNoticeQueryKey(mode), resetRevision] as const;
  const query = useQuery({
    queryKey,
    queryFn: () => api.getWeeklyReviewNotice({ dataset: mode }),
    enabled: enabled && visible,
    staleTime: 0,
    refetchInterval: pollInterval,
    retry: 1,
  });
  const generation = query.data?.verificationGeneration;
  const current = presentation?.resetRevision === resetRevision
    && (generation === undefined || generation === presentation.notice.verificationGeneration)
    && presentation.notice.weekStart === latestCompletedWeekStart(Date.now() + timeOffset)
    ? presentation.notice : undefined;
  const candidate = query.data?.notice;
  const dismiss = useCallback(() => setPresentation(undefined), []);

  useLayoutEffect(() => {
    currentRevision.current = resetRevision;
  }, [resetRevision]);

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!enabled || !visible || document.hidden || current || !candidate || query.isFetching || query.isError) return;
    const key = `${resetRevision}:${candidate.weekStart}:${candidate.verificationGeneration ?? ""}`;
    const previous = attempt.current;
    if (previous?.key === key && (previous.pending || previous.finished || previous.updatedAt === query.dataUpdatedAt)) return;
    const request = {
      key,
      requestId: previous?.key === key ? previous.requestId : crypto.randomUUID(),
      updatedAt: query.dataUpdatedAt,
      pending: true,
      finished: false,
    };
    attempt.current = request;

    const claim = () => api.claimWeeklyReviewNotice({
      dataset: mode, weekStart: candidate.weekStart,
      verificationGeneration: candidate.verificationGeneration, requestId: request.requestId,
    });
    // The same ID makes one transport retry safe even if the first result was lost.
    void claim().catch(() => attempt.current === request && currentRevision.current === resetRevision
      ? claim() : { claimed: false }).then(({ claimed }) => {
      if (attempt.current !== request || currentRevision.current !== resetRevision) return;
      request.finished = true;
      if (claimed) setPresentation({ notice: candidate, resetRevision });
      void client.invalidateQueries({ queryKey: weeklyReviewNoticeQueryKey(mode) });
    }).catch(() => { /* A later foreground refresh can retry the same notice. */ }).finally(() => {
      request.pending = false;
    });
  }, [candidate, client, current, enabled, mode, query.dataUpdatedAt, query.isError, query.isFetching, resetRevision, visible]);

  return {
    notice: current,
    ready: visible && query.isSuccess && !query.isFetching,
    dismiss,
  };
}
