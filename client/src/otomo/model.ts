import type { OtomoItem } from "../../../server/src/otomo";
import { INSPIRATION_LABELS } from "../records/labels";

export type { OtomoItem };

type OtomoSelection = {
  otomoId?: string | null;
  otomoLabel?: string | null;
  inspiration?: keyof typeof INSPIRATION_LABELS | null;
};

export function currentOtomo(selection: OtomoSelection, items: readonly OtomoItem[]) {
  return items.find((item) => item.id === selection.otomoId);
}

export function otomoLabel(selection: OtomoSelection) {
  return selection.otomoLabel ?? (selection.inspiration && INSPIRATION_LABELS[selection.inspiration]) ?? "";
}
