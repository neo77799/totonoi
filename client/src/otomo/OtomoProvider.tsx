import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_OTOMO } from "../../../server/src/otomo";
import { api } from "../api";
import type { Mode } from "../records/types";
import type { OtomoItem } from "./model";

type Catalog = {
  items: readonly OtomoItem[];
  revision: number;
  loading: boolean;
  failed: boolean;
  reload: () => Promise<{ data?: { items: OtomoItem[]; revision: number }; isError: boolean }>;
  save: (items: OtomoItem[], revision: number) => Promise<void>;
  remove: (id: string, revision: number) => Promise<void>;
};

const Context = createContext<Catalog>({
  items: DEFAULT_OTOMO, revision: 0, loading: false, failed: false,
  reload: async () => ({ isError: false }), save: async () => {},
  remove: async () => {},
});

export const otomoQueryKey = (mode: Mode) => ["otomo", mode] as const;

export function OtomoProvider({ mode, children }: { mode: Mode; children: ReactNode }) {
  const queryClient = useQueryClient();
  const key = otomoQueryKey(mode);
  const query = useQuery({ queryKey: key, queryFn: () => api.listOtomo({ dataset: mode }) });
  return (
    <Context.Provider value={{
      items: query.data?.items ?? [],
      revision: query.data?.revision ?? 0,
      loading: query.isPending,
      failed: query.isError,
      reload: query.refetch,
      async save(items, revision) {
        const saved = await api.saveOtomo({ dataset: mode, items, revision });
        await queryClient.cancelQueries({ queryKey: key });
        queryClient.setQueryData(key, saved);
      },
      async remove(id, revision) {
        const saved = await api.deleteOtomo({ dataset: mode, id, revision });
        await queryClient.cancelQueries({ queryKey: key });
        queryClient.setQueryData(key, saved);
        await queryClient.invalidateQueries({ queryKey: ["support", mode] });
      },
    }}>
      {children}
    </Context.Provider>
  );
}

export const useOtomo = () => useContext(Context);
