import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { Mode } from "../records/types";

export const supportQueryKey = (mode: Mode) => ["support", mode] as const;

export function useSupport(mode: Mode, enabled: boolean) {
  return useQuery({
    queryKey: supportQueryKey(mode),
    enabled,
    queryFn: async () => {
      const result = await api.listSupport({ dataset: mode });
      return { ...result, offset: result.serverNow - Date.now() };
    },
  });
}

export function useClock(offset: number, running: boolean) {
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    setTime(Date.now());
    if (!running) return;
    const handle = window.setInterval(() => setTime(Date.now()), 500);
    return () => window.clearInterval(handle);
  }, [running]);
  return time + offset;
}
