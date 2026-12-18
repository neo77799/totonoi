import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import type { ShopEntry } from "../../../server/src/shop/model";
import { api } from "../api";
import type { Mode } from "../records/types";

type Catalog = {
  shops: readonly ShopEntry[];
  loading: boolean;
  failed: boolean;
  refresh: () => void;
  save: (entry: Omit<ShopEntry, "revision"> & { revision: number }) => Promise<ShopEntry>;
};

const Context = createContext<Catalog | null>(null);

export const shopBookQueryKey = (mode: Mode) => ["shop-book", mode] as const;

export function ShopBookProvider({ mode, children }: { mode: Mode; children: ReactNode }) {
  const key = shopBookQueryKey(mode);
  const client = useQueryClient();
  const query = useQuery({ queryKey: key, queryFn: () => api.listShopBook({ dataset: mode }) });

  return <Context.Provider value={{
    shops: query.data?.shops ?? [],
    loading: query.isPending,
    failed: query.isError,
    refresh: () => { void query.refetch(); },
    async save(entry) {
      const saved = await api.saveShopEntry({ dataset: mode, ...entry });
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<{ shops: ShopEntry[] }>(key, (old) => ({
        shops: [...(old?.shops ?? []).filter((shop) => shop.id !== saved.id), saved],
      }));
      await client.invalidateQueries({ queryKey: key });
      return saved;
    },
  }}>{children}</Context.Provider>;
}

export function useShopBook() {
  const catalog = useContext(Context);
  if (!catalog) throw new Error("ShopBookProvider is missing.");
  return catalog;
}
