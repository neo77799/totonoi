import type { api, ApiResponse } from "../api";
import type { CompanionKind, ShopDetails } from "../../../server/src/record-companion";

export type Data = ApiResponse<typeof api, "listAll">;
export type Mode = Parameters<typeof api.listAll>[0]["dataset"];
export type RecordItem = Data["records"][number];
export type UrgeItem = Data["urges"][number];
export type WeightItem = Data["weights"][number];

export type FormState = {
  id: number | null;
  datetime: string;
  originalOccurredAt?: string;
  method: string;
  inspiration: RecordItem["inspiration"];
  otomoId?: RecordItem["otomoId"];
  otomoLabel?: RecordItem["otomoLabel"];
  partner: RecordItem["partner"];
  companionKind?: CompanionKind | null;
  shopDetails?: ShopDetails | null;
  estimatedMinutes?: string;
  hasMeasurement?: boolean;
  amount: number | null;
  pleasure: number | null;
  memo: string;
  weight: string;
  weightEdited?: boolean;
};

export type UrgeFormState = { id: number | null; datetime: string; showDatetime: boolean };
