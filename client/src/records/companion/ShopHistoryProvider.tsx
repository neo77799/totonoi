import { createContext, useContext, type ReactNode } from "react";
import type { RecordItem } from "../types";

const ShopHistoryContext = createContext<readonly RecordItem[]>([]);

export function ShopHistoryProvider({ records, children }: { records: readonly RecordItem[]; children: ReactNode }) {
  return <ShopHistoryContext.Provider value={records}>{children}</ShopHistoryContext.Provider>;
}

export const useShopHistory = () => useContext(ShopHistoryContext);
