import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { shopBookQueryKey } from "../shop/ShopBookProvider";
import type { Mode } from "./types";

export function useRecordsQuery(dataset: Mode) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["all", dataset], queryFn: () => api.listAll({ dataset }) });
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["all"] }),
      queryClient.invalidateQueries({ queryKey: ["support"] }),
    ]);
  };

  const seededRef = useRef(false);
  useEffect(() => {
    if (dataset !== "test" || seededRef.current) return;
    seededRef.current = true;
    api
      .seedTestData({})
      .then(({ seeded }) => {
        if (seeded) return Promise.all([invalidate(), queryClient.invalidateQueries({ queryKey: shopBookQueryKey("test") })]);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset]);

  return { query, invalidate };
}
