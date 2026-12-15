import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import type { Mode } from "../records/types";

export type { CounselingAnswers, CounselingEntry } from "../../../server/src/counseling/actions";

export const counselingQueryKey = (dataset: Mode) => ["counseling", dataset] as const;

export function useCounseling(dataset: Mode, enabled: boolean) {
  return useQuery({
    queryKey: counselingQueryKey(dataset),
    enabled,
    queryFn: async () => (await api.listCounseling({ dataset })).entries,
  });
}
