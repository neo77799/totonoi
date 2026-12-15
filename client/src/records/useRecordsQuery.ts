import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import type { Mode } from "./types";

export function useRecordsQuery() {
  const queryClient = useQueryClient();
  /* 既定の表示先：明示的に選んだ区分があればそれを、なければ本番に記録があるときは本番、
     まだ本番が空の試用期間だけ検証データを表示する（取り違え防止） */
  const [mode, setMode] = useState<Mode | null>(() => {
    try {
      const stored = localStorage.getItem("totonoiri-mode");
      return stored === "prod" || stored === "test" ? stored : null;
    } catch {
      return null;
    }
  });
  const effectiveMode: Mode = mode ?? "prod";
  const query = useQuery({ queryKey: ["all", effectiveMode], queryFn: () => api.listAll({ dataset: effectiveMode }) });
  useEffect(() => {
    if (mode === null && query.data) {
      setMode(query.data.counts.prod > 0 ? "prod" : "test");
    }
  }, [mode, query.data]);
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["all"] }),
      queryClient.invalidateQueries({ queryKey: ["support"] }),
    ]);
  };

  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    api
      .seedTestData({})
      .then(({ seeded }) => {
        if (seeded) invalidate();
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { mode, effectiveMode, query, invalidate, setMode };
}

export function persistMode(mode: Mode) {
  try {
    localStorage.setItem("totonoiri-mode", mode);
  } catch {
    /* 保存できなくても切り替え自体は有効 */
  }
}
