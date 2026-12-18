import { RankPicker } from "../components/ranks";
import { CompanionChoices, PartnerChoices } from "../records/companion/CompanionChoices";
import { ShopDetailsFields } from "../records/companion/ShopDetailsFields";
import { field } from "./model";
import type { RecordDraft } from "./drafts";

export function RecordDraftFields({ draft, onChange }: {
  draft: RecordDraft;
  onChange: (patch: Partial<RecordDraft>) => void;
}) {
  return (
    <>
      <div className="space-y-2 [&>div]:flex-wrap">
        <RankPicker label="量" kind="drop" value={draft.amount} onChange={(amount) => onChange({ amount })} />
        <RankPicker label="気持ちよさ" kind="heart" value={draft.pleasure} onChange={(pleasure) => onChange({ pleasure })} />
      </div>
      <div className="grid gap-2">
        <p className="text-sm font-bold">だれと</p>
        <PartnerChoices value={draft.partner} onChange={(partner) => onChange({
          partner, ...(partner !== "partner" ? { companionKind: null, shopDetails: null } : {}),
        })} />
        {draft.partner === "partner" && <CompanionChoices value={draft.companionKind ?? null}
          onChange={(companionKind) => onChange({ companionKind, ...(companionKind !== "shop" ? { shopDetails: null } : {}) })} />}
        {draft.partner === "partner" && draft.companionKind === "shop" && (
          <ShopDetailsFields value={draft.shopDetails} onChange={(shopDetails) => onChange({ shopDetails })} />
        )}
      </div>
      <label className="text-sm font-bold">
        ひとこと
        <input type="text" maxLength={200} className={`mt-1 ${field}`} value={draft.memo}
          onChange={(event) => onChange({ memo: event.target.value })} />
      </label>
    </>
  );
}
