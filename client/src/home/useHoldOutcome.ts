import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { Mode } from "../records/types";
import type { SupportData } from "../support/model";

type Candidate = NonNullable<SupportData["holds"][number]["outcome"]>;
export type HoldOutcome = Candidate & { id: number; mode: Mode };

type SupportSnapshot = SupportData & { offset: number };

export function useHoldOutcome(mode: Mode, data: SupportSnapshot | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  const [presentations, setPresentations] = useState<HoldOutcome[]>([]);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [attempt, setAttempt] = useState(0);
  const claimedOrPending = useRef(new Set<string>());
  const retryAt = useRef(new Map<string, number>());
  const current = presentations.find((presentation) => presentation.mode === mode);
  const hold = data?.holds.find((entry) => entry.id === current?.id);
  const valid = current && hold && (hold.status === current.result ||
    current.result === "achieved" && hold.status === "active" && current.at <= Date.now() + (data?.offset ?? 0));

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!visible || !enabled || !data) return;
    if (current) {
      if (!valid) setPresentations((items) => items.filter((item) => item !== current));
      return;
    }

    const candidates = data.holds.flatMap(({ id, outcome }) => {
      if (!outcome) return [];
      const key = `${mode}:${id}:${outcome.result}`;
      if (claimedOrPending.current.has(key)) return [];
      const readyAt = Math.max(outcome.at - data.offset, retryAt.current.get(key) ?? 0);
      return [{ ...outcome, id, mode, key, readyAt }];
    });
    const next = candidates.sort((a, b) => a.readyAt - b.readyAt)[0];
    if (!next) return;

    const delay = next.readyAt - Date.now();
    if (delay > 0) {
      const timer = window.setTimeout(() => setAttempt((value) => value + 1), Math.min(delay, 2_147_483_647));
      return () => window.clearTimeout(timer);
    }

    const { id, result, at, key } = next;
    claimedOrPending.current.add(key);
    const retry = () => {
      claimedOrPending.current.delete(key);
      retryAt.current.set(key, Date.now() + 5000);
      setAttempt((value) => value + 1);
    };
    void api.claimSupportOutcome({ dataset: mode, id, result }).then(({ claimed }) => {
      if (claimed) {
        retryAt.current.delete(key);
        setPresentations((items) => [...items, { id, result, at, mode }]);
      } else {
        retry();
        void queryClient.invalidateQueries({ queryKey: ["support", mode] });
      }
    }).catch(retry);
  }, [attempt, current, data, enabled, mode, queryClient, valid, visible]);

  return {
    outcome: enabled && visible && valid ? current : undefined,
    dismissOutcome: () => setPresentations((items) => items.filter((item) => item !== current)),
  };
}
