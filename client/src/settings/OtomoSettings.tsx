import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { OtomoItem } from "../otomo/model";
import { useOtomo } from "../otomo/OtomoProvider";
import type { Mode } from "../records/types";
import { field, primaryButton, secondaryButton } from "../support/model";
import { SupportConfirm } from "../support/SupportConfirm";
import { OtomoOrderEditor } from "./OtomoOrderEditor";

type NameDraft = { id: string | null; original: string; name: string; revision: number };
type OrderDraft = { original: string[]; ids: string[]; revision: number };
type Notice = { target: string; text: string; error?: boolean; refresh?: boolean };

const maxItems = 100;
const hasMoved = (order: OrderDraft) => order.ids.some((id, index) => order.original[index] !== id);

function visibleIds(items: readonly OtomoItem[]) {
  return items.filter(({ hidden }) => !hidden).map(({ id }) => id);
}

export function OtomoSettings({ mode, onBack }: { mode: Mode; onBack: () => void }) {
  const catalog = useOtomo();
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const leavePrompt = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<{ id: string | null; scrollTop: number } | null>(null);
  const focusBeforeLeave = useRef<HTMLElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<NameDraft>();
  const [order, setOrder] = useState<OrderDraft>();
  const [notice, setNotice] = useState<Notice>();
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [deleting, setDeleting] = useState<OtomoItem>();
  const [showHidden, setShowHidden] = useState(false);
  const dirty = Boolean(edit && edit.name.trim() !== edit.original || order && hasMoved(order));
  const visible = catalog.items.filter(({ hidden }) => !hidden);
  const hidden = catalog.items.filter((item) => item.hidden);
  const byId = new Map(catalog.items.map((item) => [item.id, item]));
  const orderedVisible = order?.ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });

  const editingId = edit?.id;
  useEffect(() => { heading.current?.focus(); }, [editingId]);
  useEffect(() => { if (confirmLeave) leavePrompt.current?.focus(); }, [confirmLeave]);

  function finishEdit() {
    setEdit(undefined);
    const previous = returnFocus.current;
    requestAnimationFrame(() => {
      if (!previous || !scroll.current) return;
      scroll.current.scrollTop = previous.scrollTop;
      const control = Array.from(scroll.current.querySelectorAll<HTMLButtonElement>("[data-otomo-editor]"))
        .find((button) => button.dataset.otomoEditor === (previous.id ?? ""));
      if (control?.getClientRects().length) control.focus({ preventScroll: true });
      else heading.current?.focus();
    });
  }

  function leaveCurrent() {
    setConfirmLeave(false);
    if (edit) {
      setNotice(undefined);
      finishEdit();
    } else onBack();
  }

  function requestBack() {
    if (pending.current) return;
    if (dirty) {
      focusBeforeLeave.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmLeave(true);
    } else leaveCurrent();
  }

  function continueEditing() {
    setConfirmLeave(false);
    requestAnimationFrame(() => focusBeforeLeave.current?.focus());
  }

  function trapKeyboard(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || deleting) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (confirmLeave) continueEditing();
      else requestBack();
    }
    if (event.key !== "Tab" || !panel.current) return;
    const focusable = Array.from(panel.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), summary"))
      .filter((element) => element.getClientRects().length > 0 && !element.closest("[inert]"));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  async function save(change: () => Promise<void>, target: string, afterSave: () => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      await change();
      afterSave();
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "保存できませんでした。もう一度お試しください。";
      setNotice({ target, text, error: true, refresh: text.includes("別の画面") });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function refresh(target: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const latest = await catalog.reload();
      if (latest.isError || !latest.data) throw new Error("最新のおともを読み込めませんでした。");
      const { items, revision } = latest.data;
      if (edit) {
        const current = edit.id == null ? undefined : items.find(({ id }) => id === edit.id);
        if (edit.id != null && !current) {
          setNotice({ target, text: "このおともは現在の一覧にありません。入力欄の名前を確認できます。", error: true });
          return;
        }
        setEdit({ ...edit, revision, original: current?.name ?? "" });
        setNotice({ target, text: current ? `現在の保存名は「${current.name}」です。内容を確認してから保存できます。` : "最新の一覧を読み込みました。入力した名前を確認して保存できます。" });
      } else if (order) {
        const latestIds = visibleIds(items);
        const kept = order.ids.filter((id) => latestIds.includes(id));
        setOrder({ original: latestIds, ids: [...kept, ...latestIds.filter((id) => !kept.includes(id))], revision });
        setNotice({ target, text: "最新の候補を反映しました。並びを確認してから保存してください。" });
      } else {
        setNotice({ target: "screen", text: "最新の一覧を読み込みました。対象を確認してから操作してください。" });
      }
    } catch (error) {
      setNotice({ target, text: error instanceof Error ? error.message : "最新のおともを読み込めませんでした。", error: true, refresh: true });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function announce(target: string) {
    if (notice?.target !== target) return null;
    return (
      <div className="mt-2 text-sm">
        <p role={notice.error ? "alert" : "status"} className={notice.error ? "font-bold text-[var(--accent-deep)]" : "text-[var(--dim)]"}>{notice.text}</p>
        {notice.refresh && (
          <button type="button" disabled={busy} className={"mt-1 " + secondaryButton} onClick={() => void refresh(target)}>最新の内容を確認</button>
        )}
      </div>
    );
  }

  function startEdit(item?: OtomoItem) {
    const name = item?.name ?? "";
    returnFocus.current = { id: item?.id ?? null, scrollTop: scroll.current?.scrollTop ?? 0 };
    if (scroll.current) scroll.current.scrollTop = 0;
    setNotice(undefined);
    setEdit({ id: item?.id ?? null, original: name, name, revision: catalog.revision });
  }

  function saveName() {
    if (!edit || !edit.name.trim()) return;
    const name = edit.name.trim();
    const target = edit.id ?? "add";
    if (edit.id != null && !byId.has(edit.id)) {
      setNotice({ target, error: true, text: "このおともは現在の一覧にありません。" });
      return;
    }
    const items = edit.id == null
      ? [...catalog.items, { id: crypto.randomUUID(), name, hidden: false, reaction: "custom" as const }]
      : catalog.items.map((item) => item.id === edit.id ? { ...item, name } : item);
    void save(() => catalog.save(items, edit.revision), target, () => {
      finishEdit();
      setNotice({ target: "screen", text: edit.id == null ? `「${name}」を追加しました。` : "名前を保存しました。" });
    });
  }

  function toggleVisibility(item: OtomoItem) {
    if (!edit || dirty) return;
    const next = catalog.items.map((entry) => entry.id === item.id ? { ...entry, hidden: !entry.hidden } : entry);
    void save(() => catalog.save(next, edit.revision), item.id, () => {
      if (item.hidden) setShowHidden(true);
      finishEdit();
      setNotice({ target: "screen", text: `「${item.name}」を${item.hidden ? "再表示しました" : "非表示にしました"}。` });
    });
  }

  function deleteItem(item: OtomoItem) {
    if (!edit) return;
    void save(() => catalog.remove(item.id, edit.revision), item.id, () => {
      setDeleting(undefined);
      finishEdit();
      setNotice({ target: "screen", text: `「${item.name}」を削除しました。` });
    });
  }

  function saveOrder() {
    if (!order || !hasMoved(order)) return;
    const visibleItems = order.ids.flatMap((id) => {
      const item = byId.get(id);
      return item && !item.hidden ? [item] : [];
    });
    if (visibleItems.length !== visible.length || order.revision !== catalog.revision) {
      setNotice({ target: "order", text: "別の画面でおとも設定が変わりました。編集した順番は残っています。", error: true, refresh: true });
      return;
    }
    // Hidden entries keep their slots so they can be restored to the same place.
    const ordered = visibleItems.values();
    const items = catalog.items.map((item) => item.hidden ? item : ordered.next().value ?? item);
    void save(() => catalog.save(items, order.revision), "order", () => {
      setOrder(undefined);
      setNotice({ target: "screen", text: "順番を保存しました。" });
      heading.current?.focus();
    });
  }

  function editor(target: string) {
    if (!edit) return null;
    const item = edit.id == null ? undefined : byId.get(edit.id);
    return (
      <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); saveName(); }}>
        <label className="grid gap-1 text-sm font-bold">
          {edit.id == null ? "新しいおともの名前" : "おともの名前"}
          <input type="text" maxLength={40} required value={edit.name} className={field} disabled={busy}
            onChange={(event) => setEdit({ ...edit, name: event.currentTarget.value })} />
        </label>
        <button type="submit" className={primaryButton} disabled={busy || !edit.name.trim() || edit.name.trim() === edit.original}>保存</button>
        {announce(target)}
        {item && <div className="mt-4 flex flex-wrap gap-x-2 border-t border-[var(--border)] pt-2">
          <button type="button" aria-label={`${item.name}を${item.hidden ? "再表示" : "非表示"}`} disabled={busy || dirty}
            className="min-h-11 rounded-2xl px-3 text-sm font-bold text-[var(--dim)] disabled:opacity-50"
            onClick={() => toggleVisibility(item)}>{item.hidden ? "再表示する" : "非表示にする"}</button>
          <button type="button" disabled={busy || dirty}
            className="min-h-11 rounded-2xl px-3 text-sm font-bold text-[var(--accent-deep)] disabled:opacity-50"
            onClick={() => { setNotice(undefined); setDeleting(item); }}>おともを削除</button>
          {dirty && <p className="w-full text-xs text-[var(--dim)]">名前の編集を終えてから表示設定や削除を行えます。</p>}
        </div>}
      </form>
    );
  }

  function rows(items: readonly OtomoItem[]) {
    return (
      <ul className="divide-y divide-[var(--border)]">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" data-otomo-editor={item.id} aria-label={`${item.name}の名前を編集`} disabled={busy}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left text-sm font-bold hover:bg-[var(--surface-soft)]"
              onClick={() => startEdit(item)}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span><span aria-hidden="true">›</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35">
      <div aria-hidden="true" className="absolute inset-0" onClick={requestBack} />
      <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={trapKeyboard}
        className="relative flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-[var(--surface)] pt-safe pb-safe sm:h-[min(88dvh,48rem)] sm:max-w-lg sm:rounded-[28px] sm:pt-0 sm:pb-0">
        <header className="z-10 shrink-0 border-b border-[var(--border)] px-4 py-3">
          <button type="button" className={secondaryButton} disabled={busy || confirmLeave} onClick={requestBack}>{edit ? "‹ おともを整える" : "‹ 設定に戻る"}</button>
          <h2 id={titleId} ref={heading} tabIndex={-1} className="mt-2 text-lg font-bold outline-none">{edit ? edit.id == null ? "おともを追加" : "おともを編集" : "おともを整える"}</h2>
          {mode === "test" && <p className="text-sm text-[var(--dim)]">検証データ</p>}
          {confirmLeave && (
            <div className="mt-2 rounded-2xl border border-[var(--border)] p-2.5" role="group" aria-label="未保存の変更">
              <p className="mb-1 text-sm font-bold">未保存の変更を破棄して戻りますか？</p>
              <div className="flex flex-wrap gap-2">
                <button ref={leavePrompt} type="button" className={secondaryButton} onClick={continueEditing}>編集を続ける</button>
                <button type="button" className={primaryButton} onClick={leaveCurrent}>破棄して戻る</button>
              </div>
            </div>
          )}
          {announce("screen")}
        </header>
        <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3" inert={confirmLeave}>
          {catalog.loading && <p role="status" className="text-sm">おともを読み込んでいます…</p>}
          {catalog.failed && catalog.items.length === 0 && <button type="button" className={secondaryButton} onClick={() => void catalog.reload()}>もう一度読み込む</button>}
          {!catalog.loading && !(catalog.failed && catalog.items.length === 0) && (edit ? editor(edit.id ?? "add") : order && orderedVisible ? (
            <OtomoOrderEditor items={orderedVisible} disabled={busy} scrollRef={scroll}
              onChange={(ids) => { setOrder((current) => current && { ...current, ids }); }} />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-2">
                <button type="button" data-otomo-editor="" className={primaryButton} disabled={busy || catalog.items.length >= maxItems}
                  onClick={() => startEdit()}>おともを追加</button>
                <button type="button" className={secondaryButton} disabled={busy || visible.length < 2}
                  onClick={() => {
                    setNotice(undefined);
                    const ids = visibleIds(catalog.items);
                    setOrder({ ids, original: ids, revision: catalog.revision });
                    heading.current?.focus();
                  }}>並べ替える</button>
              </div>
              <h3 className="mb-1 text-sm font-bold">表示中 <span className="text-[var(--dim)]">{visible.length}件</span></h3>
              {visible.length > 0 ? rows(visible) : <p className="py-2 text-sm text-[var(--dim)]">表示中のおともはありません。</p>}
              {hidden.length > 0 && (
                <details className="mt-4 border-t border-[var(--border)] pt-1" open={showHidden} onToggle={(event) => setShowHidden(event.currentTarget.open)}>
                  <summary className="cursor-pointer py-3 text-sm font-bold">非表示 <span className="text-[var(--dim)]">{hidden.length}件</span></summary>
                  {rows(hidden)}
                </details>
              )}
            </>
          ))}
        </div>
        {order && (
          <footer className="shrink-0 border-t border-[var(--border)] px-4 py-2" inert={confirmLeave}>
            {announce("order")}
            <div className="flex flex-wrap gap-2 py-1">
              <button type="button" className={primaryButton} disabled={busy || !hasMoved(order)} onClick={saveOrder}>順番を保存</button>
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => {
                setNotice(undefined);
                setOrder(undefined);
                heading.current?.focus();
              }}>取り消す</button>
            </div>
          </footer>
        )}
        {deleting && <SupportConfirm title={`「${deleting.name}」を削除しますか？`} label="おともを削除"
          busy={busy} error={notice?.error ? notice.text : undefined}
          onCancel={() => setDeleting(undefined)} onConfirm={() => deleteItem(deleting)}>
          過去の記録には保存したときの名前が残ります。保存済みプランでは、おともの選択が解除されます。
        </SupportConfirm>}
      </section>
    </div>
  );
}
