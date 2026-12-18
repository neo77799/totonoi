import { useMemo, useState } from "react";
import type { ShopDetails } from "../../../server/src/record-companion";
import { useShopHistory } from "../records/companion/ShopHistoryProvider";
import { orderShops, shopButton, shopInput, shopLabel, shopSearchKey } from "./model";
import { useShopBook } from "./ShopBookProvider";

export function ShopPicker({ value, onChange, linkOnly = false, directInput = false }: {
  value?: ShopDetails | null;
  onChange: (details: ShopDetails) => void;
  linkOnly?: boolean;
  directInput?: boolean;
}) {
  const catalog = useShopBook();
  const records = useShopHistory();
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [chosen, setChosen] = useState<ShopDetails | null>(null);
  const candidates = useMemo(() => orderShops(catalog.shops, records), [catalog.shops, records]);
  const filtered = candidates.filter(({ details }) => (!linkOnly || details.shopId) &&
    shopSearchKey(shopLabel(details)).includes(shopSearchKey(search)));
  const visible = showAll ? filtered : filtered.slice(0, 4);

  return (
    <div className="grid gap-2">
      <label className="grid gap-1 text-sm font-bold">
        {linkOnly ? "おみせ帳から検索" : "店名で探す・入力する"}
        <input className={shopInput} autoComplete="off" maxLength={100} spellCheck={false}
          placeholder={linkOnly ? "店名・エリア" : "店名・エリアで検索"}
          value={directInput ? value?.name ?? "" : search} onChange={(event) => {
            const name = event.currentTarget.value;
            setSearch(name);
            if (directInput) onChange(value?.shopId
              ? { name, shopId: null, rating: value.rating, memo: value.memo }
              : { ...value, name });
            setChosen(null);
            setShowAll(false);
          }} />
      </label>
      {catalog.failed && <div className="text-sm">おみせ帳を読み込めませんでした。
        <button type="button" className={shopButton} onClick={catalog.refresh}>再試行</button>
      </div>}
      {visible.length > 0 && <div className="grid gap-1 sm:grid-cols-2" aria-label="おみせの候補">
        {visible.map(({ key, details, favorite }) => {
          const active = details.shopId ? details.shopId === value?.shopId :
            !value?.shopId && details.name === value?.name && details.area === value?.area;
          return <button key={key} type="button" aria-pressed={active} className={shopButton + " break-words text-left"}
            onClick={() => {
              if (linkOnly) setChosen(details);
              else {
                onChange(active && value ? value : { rating: value?.rating, memo: value?.memo, ...details, shopId: details.shopId ?? null });
                setSearch("");
                setShowAll(false);
              }
            }}>
            {favorite && <span aria-label="お気に入り">★ </span>}{shopLabel(details)}
            {details.shopId == null && <span className="ml-1 text-xs font-normal text-[var(--dim)]">過去の記録</span>}
          </button>;
        })}
      </div>}
      {filtered.length > 4 && <button type="button" className={shopButton} onClick={() => setShowAll(!showAll)}>
        {showAll ? "候補をたたむ" : "すべての候補を見る"}
      </button>}
      {!linkOnly && !directInput && search.trim() && <button type="button" className={shopButton + " break-words text-left"}
        onClick={() => onChange({ name: search.trim(), shopId: null, rating: value?.rating, memo: value?.memo })}>
        「{search.trim()}」を今回の店名にする
      </button>}
      {chosen && <div className="grid gap-2 rounded-xl border border-[var(--border)] p-3 text-sm">
        <p>「{shopLabel(chosen)}」にこの記録を紐付けますか？</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={shopButton} onClick={() => setChosen(null)}>やめる</button>
          <button type="button" className={shopButton} onClick={() => {
            onChange({ ...value, shopId: chosen.shopId });
            setChosen(null);
          }}>紐付ける</button>
        </div>
      </div>}
    </div>
  );
}
