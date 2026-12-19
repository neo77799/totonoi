import { useMemo, useState } from "react";
import { SHOP_CATEGORY_LABELS, type ShopDetails } from "../../../server/src/record-companion";
import { shopPhoneNumber, shopWebUrl, type ShopEntry } from "../../../server/src/shop/model";
import { useShopHistory } from "../records/companion/ShopHistoryProvider";
import { dateKey, fmtDate, fmtTime } from "../records/dates";
import type { RecordItem } from "../records/types";
import { blankShopProfile, orderShops, shopButton, shopInput, shopLabel, shopPrimary, shopSearchKey, shopSnapshot } from "./model";
import { ShopEditor, type ShopEdit } from "./ShopEditor";
import { useShopBook } from "./ShopBookProvider";

export function ShopBook({ onBack, onNewRecord, onEditRecord }: {
  onBack: () => void;
  onNewRecord: (details: ShopDetails) => void;
  onEditRecord: (record: RecordItem) => void;
}) {
  const { shops, loading, failed, refresh } = useShopBook();
  const records = useShopHistory();
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<ShopEdit | null>(null);
  const [notice, setNotice] = useState("");
  const visible = useMemo(() => orderShops(shops, records).filter(({ details }) => details.shopId != null), [shops, records]);
  const hidden = shops.filter(({ profile }) => profile.hidden).map((shop) => shopSnapshot(shop));
  const selected = shops.find((shop) => shop.id === selectedId);
  const list = (showHidden ? [...visible.map(({ details }) => details), ...hidden] : visible.map(({ details }) => details))
    .filter((details) => shopSearchKey(shopLabel(details)).includes(shopSearchKey(search)));

  function back() {
    setNotice("");
    if (selectedId) setSelectedId(null);
    else onBack();
  }

  function edit(next: ShopEdit) {
    setNotice("");
    setEditing(next);
  }

  return <section className="mx-auto grid max-w-2xl gap-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm sm:p-6">
    {!editing && <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">{selected ? "おみせの詳細" : "おみせ帳"}</h2>
      <div className="flex flex-wrap items-center gap-2">
        {!selected && <button type="button" className={shopPrimary}
          onClick={() => edit({ kind: "new", entry: { id: crypto.randomUUID(), revision: 0, profile: blankShopProfile() } })}>
          <span aria-hidden="true">＋ </span>新規登録
        </button>}
        <button type="button" className={shopButton} onClick={back}>戻る</button>
      </div>
    </header>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {editing ? (
      <ShopEditor edit={editing} onCancel={() => setEditing(null)} onSaved={(saved, message) => {
        setEditing(null);
        setSelectedId(saved.id);
        setNotice(message);
      }} />
    ) : selected ? (
      <ShopBookDetail shop={selected} records={records} onNewRecord={onNewRecord} onEditRecord={onEditRecord}
        onEdit={edit} />
    ) : (
      <>
        {shops.length > 0 && (
          <label className="grid min-w-0 gap-1 text-sm font-bold">
            おみせを探す
            <input className={shopInput} value={search} autoComplete="off" placeholder="店名・エリア"
              onChange={({ currentTarget }) => setSearch(currentTarget.value)} />
          </label>
        )}
        {hidden.length > 0 && <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={showHidden} onChange={({ currentTarget }) => setShowHidden(currentTarget.checked)} />
          非表示のおみせも見る
        </label>}
        {loading ? <p role="status">おみせ帳を読み込み中…</p> : failed
          ? <div className="grid gap-2"><p>おみせ帳を読み込めませんでした。</p>
            <button type="button" className={shopButton + " justify-self-start"} onClick={refresh}>再試行</button></div>
          : list.length === 0 && <p className="text-sm text-[var(--dim)]">{
            shops.length === 0 ? "おみせはまだ登録されていません。"
              : search.trim() ? "一致するおみせはありません。" : "表示中のおみせはありません。"
          }</p>}
        {list.length > 0 && <ul className="divide-y divide-[var(--border)]">
          {list.map((details) => {
            const entry = shops.find(({ id }) => id === details.shopId);
            return <li key={details.shopId}><button type="button" className="flex min-h-12 w-full items-center justify-between gap-2 py-2 text-left text-sm font-bold"
              onClick={() => setSelectedId(details.shopId ?? null)}>
              <span className="min-w-0 break-words">{entry?.profile.favorite && <span aria-label="お気に入り">★ </span>}{shopLabel(details)}
                {entry?.profile.hidden && <span className="ml-2 text-xs font-normal text-[var(--dim)]">非表示</span>}</span>
              <span aria-hidden="true">›</span>
            </button></li>;
          })}
        </ul>}
      </>
    )}
  </section>;
}

function ShopBookDetail({ shop, records, onEdit, onNewRecord, onEditRecord }: {
  shop: ShopEntry;
  records: readonly RecordItem[];
  onEdit: (edit: ShopEdit) => void;
  onNewRecord: (details: ShopDetails) => void;
  onEditRecord: (record: RecordItem) => void;
}) {
  const { profile } = shop;
  const url = profile.url ? shopWebUrl(profile.url) : null;
  const phone = profile.phone ? shopPhoneNumber(profile.phone) : null;
  const history = records.filter((record) => record.shopDetails?.shopId === shop.id)
    .sort((first, second) => second.occurredAt.localeCompare(first.occurredAt));
  return <div className="grid gap-4">
    <div>
      <h3 className="break-words text-xl font-bold">{profile.favorite && <span aria-label="お気に入り">★ </span>}{profile.name}</h3>
      {(profile.area || profile.category) && <p className="break-words text-sm text-[var(--dim)]">
        {[profile.area, profile.category && SHOP_CATEGORY_LABELS[profile.category]].filter(Boolean).join(" ・ ")}
      </p>}
      {profile.memo && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{profile.memo}</p>}
    </div>
    <div className="grid gap-2">
      {!profile.hidden && <button type="button" className={shopPrimary + " w-full sm:w-auto sm:justify-self-start"}
        onClick={() => onNewRecord(shopSnapshot(shop))}>このおみせで記録</button>}
      <div className="flex flex-wrap gap-2">
        {url && <a className={shopButton + " inline-flex items-center"} href={url} target="_blank" rel="noreferrer noopener">Webページを開く</a>}
        {phone && <a className={shopButton + " inline-flex items-center"} href={"tel:" + phone}>電話をかける</a>}
        <button type="button" className={shopButton} onClick={() => onEdit({ kind: "details", entry: shop })}>おみせ情報を編集</button>
      </div>
    </div>
    <section className="grid gap-1 border-t border-[var(--border)] pt-3">
      <header className="flex items-center justify-between gap-2">
        <h3 className="font-bold">おもてなし係</h3>
        {profile.staff.length < 100 && <button type="button" className={shopButton} onClick={() =>
          onEdit({ kind: "staff", entry: shop, item: { id: crypto.randomUUID(), name: "" } })}>おもてなし係を追加</button>}
      </header>
      {profile.staff.length > 0 && <ul className="divide-y divide-[var(--border)]">
        {profile.staff.map((item) => {
          const staffUrl = item.url ? shopWebUrl(item.url) : null;
          return <li key={item.id} className="flex flex-wrap items-center gap-x-2 py-1">
            <button type="button" className="flex min-h-11 min-w-0 flex-1 basis-28 items-center justify-between gap-2 py-2 text-left text-sm"
              aria-label={`おもてなし係「${item.name}」を編集`} onClick={() => onEdit({ kind: "staff", entry: shop, item })}>
              <span className="min-w-0 break-words">{item.name}</span><span aria-hidden="true">›</span>
            </button>
            {staffUrl && <a className={shopButton + " inline-flex items-center"} href={staffUrl} target="_blank" rel="noreferrer noopener"
              aria-label={`「${item.name}」のページを開く`}>ページを開く</a>}
          </li>;
        })}
      </ul>}
    </section>
    <section className="grid gap-1 border-t border-[var(--border)] pt-3">
      <header className="flex items-center justify-between gap-2">
        <h3 className="font-bold">プリセット</h3>
        {profile.presets.length < 100 && <button type="button" className={shopButton} onClick={() =>
          onEdit({ kind: "preset", entry: shop, item: {
            id: crypto.randomUUID(), name: "", staffId: null, course: null, durationMinutes: null, priceYen: null,
          } })}>プリセットを追加</button>}
      </header>
      {profile.presets.length > 0 && <ul className="divide-y divide-[var(--border)]">
        {profile.presets.map((item) => <li key={item.id}>
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left text-sm"
            aria-label={`プリセット「${item.name}」を編集`} onClick={() => onEdit({ kind: "preset", entry: shop, item })}>
            <span className="min-w-0 break-words">{item.name}</span><span aria-hidden="true">›</span>
          </button>
        </li>)}
      </ul>}
    </section>
    <section className="grid gap-2 border-t border-[var(--border)] pt-4">
      <h3 className="font-bold">遊んだ記録</h3>
      {history.length === 0 ? <p className="text-sm text-[var(--dim)]">紐付けた記録はまだありません。</p> :
        <ul className="divide-y divide-[var(--border)]">
          {history.map((record) => {
            const details = record.shopDetails;
            const summary = [
              details?.staffName, details?.course,
              details?.priceYen != null && `${details.priceYen.toLocaleString("ja-JP")}円`,
              details?.rating != null && `満足度 ${details.rating}/5`,
            ].filter(Boolean).join(" ・ ");
            return <li key={record.id}><button type="button" className="grid min-h-12 w-full gap-1 py-2 text-left text-sm"
              onClick={() => onEditRecord(record)}>
              <b>{fmtDate(dateKey(new Date(record.occurredAt)))} {fmtTime(record.occurredAt)}</b>
              {summary && <span className="break-words">{summary}</span>}
            </button></li>;
          })}
        </ul>}
    </section>
  </div>;
}
