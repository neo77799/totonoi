import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import type { OtomoItem } from "../otomo/model";

type Drag = {
  id: string;
  pointerId: number;
  startY: number;
  y: number;
  active: boolean;
  beforeId?: string;
};

const dragThreshold = 5;
const scrollEdge = 52;

export function OtomoOrderEditor({ items, onChange, disabled, scrollRef }: {
  items: readonly OtomoItem[];
  onChange: (ids: string[]) => void;
  disabled: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const scrollFrame = useRef<number | undefined>(undefined);
  const [indicator, setIndicator] = useState<{ id: string; beforeId?: string }>();
  const [moveItem, setMoveItem] = useState<{ id: string; position: number }>();
  const [announcement, setAnnouncement] = useState("");
  const destinationSelect = useRef<HTMLSelectElement>(null);
  const moveTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => () => {
    if (scrollFrame.current !== undefined) window.cancelAnimationFrame(scrollFrame.current);
  }, []);

  useLayoutEffect(() => {
    if (moveItem) destinationSelect.current?.focus();
    else if (moveTrigger.current) {
      moveTrigger.current.focus();
      moveTrigger.current = null;
    }
  }, [moveItem?.id]);

  function place(id: string, position: number) {
    const current = items.findIndex((item) => item.id === id);
    const item = items[current];
    if (disabled || !item || current === position || position < 0 || position >= items.length) return;
    const ids = items.filter((entry) => entry.id !== id).map((entry) => entry.id);
    ids.splice(position, 0, id);
    onChange(ids);
    setAnnouncement(`${item.name}を${position + 1}番目に移動しました。`);
  }

  function showDestination(current: Drag) {
    const rows = listRef.current?.querySelectorAll<HTMLLIElement>("li[data-otomo-id]");
    let beforeId: string | undefined;
    for (const row of Array.from(rows ?? [])) {
      if (row.dataset.otomoId === current.id) continue;
      const box = row.getBoundingClientRect();
      if (current.y < box.top + box.height / 2) { beforeId = row.dataset.otomoId; break; }
    }
    current.beforeId = beforeId;
    setIndicator((previous) => previous?.id === current.id && previous.beforeId === beforeId ? previous : { id: current.id, beforeId });
  }

  function followScroll() {
    const current = drag.current;
    if (!current?.active) return;
    const container = scrollRef.current;
    if (container) {
      const bounds = container.getBoundingClientRect();
      const fromTop = current.y - Math.max(bounds.top, 0);
      const fromBottom = Math.min(bounds.bottom, window.innerHeight) - current.y;
      const step = (distance: number) => Math.min(18, Math.ceil((scrollEdge - distance) / 3));
      const previous = container.scrollTop;
      if (fromTop < scrollEdge) container.scrollTop -= step(fromTop);
      else if (fromBottom < scrollEdge) container.scrollTop += step(fromBottom);
      if (container.scrollTop !== previous) showDestination(current);
    }
    scrollFrame.current = window.requestAnimationFrame(followScroll);
  }

  function startDrag(event: PointerEvent<HTMLSpanElement>, id: string) {
    if (disabled || items.length < 2 || drag.current || !event.isPrimary || event.button !== 0) return;
    setMoveItem(undefined);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, pointerId: event.pointerId, startY: event.clientY, y: event.clientY, active: false };
  }

  function moveDrag(event: PointerEvent<HTMLSpanElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId || disabled) return;
    current.y = event.clientY;
    if (!current.active) {
      if (Math.abs(current.y - current.startY) < dragThreshold) return;
      current.active = true;
      scrollFrame.current = window.requestAnimationFrame(followScroll);
    }
    showDestination(current);
  }

  function endDrag(event: PointerEvent<HTMLSpanElement>, commit: boolean) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (commit && current.active && !disabled) {
      current.y = event.clientY;
      showDestination(current);
      const remaining = items.filter((item) => item.id !== current.id);
      const position = current.beforeId == null ? remaining.length : remaining.findIndex(({ id }) => id === current.beforeId);
      place(current.id, position);
    }
    drag.current = undefined;
    if (scrollFrame.current !== undefined) window.cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = undefined;
    setIndicator(undefined);
  }

  return (
    <>
      <p className="sr-only" role="status">{announcement}</p>
      <ol aria-label="おともの表示順" ref={listRef} className="space-y-2 pb-2">
        {items.map((item, index) => {
          const choosing = moveItem?.id === item.id;
          return (
            <li key={item.id} data-otomo-id={item.id}
              className={`relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1 ${indicator?.id === item.id ? "opacity-50" : ""}`}>
              {indicator?.beforeId === item.id && <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 -top-1.5 h-1 rounded-full bg-[var(--accent-deep)]" />}
              <div className="flex items-center gap-1">
                <span aria-hidden="true" onPointerDown={(event) => startDrag(event, item.id)} onPointerMove={moveDrag}
                  onPointerUp={(event) => endDrag(event, true)} onPointerCancel={(event) => endDrag(event, false)}
                  onLostPointerCapture={(event) => endDrag(event, false)}
                  className={`grid size-11 shrink-0 touch-none select-none place-items-center rounded-xl text-base font-bold text-[var(--dim)] ${disabled ? "" : "cursor-grab active:cursor-grabbing"}`}>
                  ⠿
                </span>
                <span className="min-w-0 flex-1 break-words text-sm font-bold">{item.name}</span>
                <button type="button" disabled={disabled || items.length < 2}
                  aria-label={`${item.name}の移動先を選ぶ`} aria-expanded={choosing}
                  className="min-h-11 shrink-0 rounded-full bg-[var(--surface-soft)] px-2.5 text-xs font-bold disabled:opacity-40"
                  onClick={(event) => {
                    moveTrigger.current = event.currentTarget;
                    setMoveItem(choosing ? undefined : { id: item.id, position: index });
                  }}>移動先を選ぶ</button>
              </div>
              {choosing && (
                <div className="mb-1 flex flex-wrap items-end gap-2 px-2">
                  <label className="grid flex-1 gap-1 text-xs font-bold">
                    {item.name}の移動先
                    <select ref={destinationSelect} disabled={disabled} value={moveItem.position}
                      onChange={(event) => setMoveItem({ id: item.id, position: Number(event.currentTarget.value) })}
                      className="min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 text-sm">
                      {items.map(({ id }, position) => (
                        <option key={id} value={position}>{position === 0 ? "先頭" : position === items.length - 1 ? "最後" : `${position + 1}番目`}{position === index ? "（現在）" : ""}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" disabled={disabled || moveItem.position === index} className="min-h-11 rounded-full bg-[var(--action)] px-4 text-xs font-bold text-[var(--action-ink)] disabled:opacity-40"
                    onClick={() => { place(item.id, moveItem.position); setMoveItem(undefined); }}>移動</button>
                </div>
              )}
              {indicator && indicator.beforeId == null && index === items.length - 1 && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 -bottom-1.5 h-1 rounded-full bg-[var(--accent-deep)]" />
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
