import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CounselingAnswers, CounselingEntry } from "../../../server/src/counseling/actions";
import { api } from "../api";
import type { Mode } from "../records/types";

export type { CounselingAnswers, CounselingEntry } from "../../../server/src/counseling/actions";
export type CounselingDraft = Pick<CounselingEntry, "id" | "topic" | "selections" | "memo"> & {
  answers: CounselingAnswers;
  recordedAt?: number;
};

export const counselingQueryKey = (dataset: Mode) => ["counseling", dataset] as const;

export function useCounseling(dataset: Mode, enabled: boolean) {
  return useQuery({
    queryKey: counselingQueryKey(dataset),
    enabled,
    queryFn: async () => (await api.listCounseling({ dataset })).entries,
  });
}

export function useCounselingMutations(dataset: Mode) {
  const queryClient = useQueryClient();
  const key = counselingQueryKey(dataset);
  const save = useMutation({
    mutationFn: (draft: CounselingDraft) => (draft.recordedAt === undefined ? api.addCounseling : api.updateCounseling)({
      dataset, id: draft.id, answers: draft.answers, topic: draft.topic, selections: draft.selections, memo: draft.memo,
    }),
    onSuccess: async ({ entry }) => {
      queryClient.setQueryData<CounselingEntry[]>(key, (entries) => entries && [
        entry,
        ...entries.filter(({ id }) => id !== entry.id),
      ].sort((a, b) => b.recordedAt - a.recordedAt || b.id.localeCompare(a.id)));
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteCounseling({ dataset, id }),
    onSuccess: async (_data, removedId) => {
      queryClient.setQueryData<CounselingEntry[]>(key, (entries) => entries?.filter(({ id }) => id !== removedId));
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  return { save, remove };
}
