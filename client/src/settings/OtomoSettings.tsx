import { useState } from "react";
import type { OtomoItem } from "../otomo/model";
import { useOtomo } from "../otomo/OtomoProvider";
import { pickDialogue, type Dialogue } from "../support/dialogue";
import { Guide } from "../support/Guide";

const button = "min-h-10 rounded-full bg-[var(--surface-soft)] px-3 text-sm font-bold disabled:opacity-40";

export function OtomoSettings() {
  const catalog = useOtomo();
  const [draft, setDraft] = useState<{ items: OtomoItem[]; revision: number }>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [welcome, setWelcome] = useState<Dialogue>();
  const items = draft?.items ?? catalog.items;
  const edit = (items: OtomoItem[]) => {
    setMessage("");
    setDraft({ items, revision: draft?.revision ?? catalog.revision });
  };
  const editItem = (id: string, patch: Partial<OtomoItem>) => {
    edit(items.map((item) => item.id === id ? { ...item, ...patch } : item));
  };
  const move = (index: number, direction: number) => {
    const copy = [...items];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(index + direction, 0, item);
    edit(copy);
  };

  return (
    <details className="mt-6 border-t border-[var(--border)] pt-4" onToggle={(event) => {
      setWelcome(event.currentTarget.open ? pickDialogue("otomoSettings") : undefined);
    }}>
      <summary className="cursor-pointer py-2 text-sm font-bold">おともを整える</summary>
      {welcome && <Guide mood={welcome.mood}>{welcome.text}</Guide>}
      {catalog.loading && <p role="status" className="text-sm">おともを読み込んでいます…</p>}
      {catalog.failed && <button type="button" className={button} onClick={() => void catalog.reload()}>もう一度読み込む</button>}
      {!catalog.loading && !catalog.failed && (
        <>
          <ul className="my-3 grid gap-2">
            {items.map((item, index) => (
              <li key={item.id} className="grid gap-2 rounded-2xl border border-[var(--border)] p-2">
                <input type="text" maxLength={40} value={item.name} aria-label={`おとも ${index + 1} の名前`} placeholder="おともの名前"
                  disabled={pending} onChange={(event) => editItem(item.id, { name: event.target.value })}
                  className="min-h-10 w-full rounded-xl bg-[var(--surface-soft)] px-3 text-sm" />
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className={button} disabled={pending || index === 0}
                    aria-label={`${item.name || "空欄のおとも"}を上に移動`} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" className={button} disabled={pending || index === items.length - 1}
                    aria-label={`${item.name || "空欄のおとも"}を下に移動`} onClick={() => move(index, 1)}>↓</button>
                  <button type="button" className={button} disabled={pending}
                    aria-label={`${item.name || "空欄のおとも"}を${item.hidden ? "表示" : "非表示"}`}
                    onClick={() => editItem(item.id, { hidden: !item.hidden })}>{item.hidden ? "再表示" : "非表示"}</button>
                  {item.hidden && <span className="text-xs text-[var(--dim)]">非表示中</span>}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={pending || items.length >= 100} onClick={() => edit([
              ...items, { id: crypto.randomUUID(), name: "", reaction: "custom", hidden: false },
            ])}>おともを追加</button>
            {draft && <button type="button" className={button} disabled={pending} onClick={() => { setDraft(undefined); setMessage(""); void catalog.reload(); }}>変更を取り消す</button>}
            {draft && <button type="button" className={button} disabled={pending || items.some((item) => !item.name.trim())} onClick={async () => {
              setPending(true);
              setMessage("");
              try {
                await catalog.save(draft.items, draft.revision);
                setDraft(undefined);
                setError(false);
                setMessage("おともを保存しました。");
              } catch (reason) {
                setError(true);
                setMessage(reason instanceof Error ? reason.message : "おともを保存できませんでした。");
              } finally { setPending(false); }
            }}>おともを保存</button>}
          </div>
          {message && <p className="mt-2 text-sm" role={error ? "alert" : "status"}>{message}</p>}
        </>
      )}
    </details>
  );
}
