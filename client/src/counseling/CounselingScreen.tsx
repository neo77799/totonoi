import { useEffect, useRef, useState } from "react";
import { counselingTopics, hasCounselingContent, type CounselingTopic } from "../../../server/src/counseling/selection";
import type { Mode } from "../records/types";
import { Guide } from "../support/Guide";
import { card, formatSupportDate, primaryButton, secondaryButton } from "../support/model";
import { CounselingChat } from "./CounselingChat";
import { CounselingHistory } from "./CounselingHistory";
import { CounselingSession, type CounselingLinks } from "./CounselingSession";
import { commonLine, counselingContent } from "./content";
import { entryAnswers } from "./questions";
import { CounselingMemo, RecordAnswers } from "./RecordAnswers";
import { useCounseling, useCounselingMutations, type CounselingDraft, type CounselingEntry } from "./useCounseling";

type Page = "menu" | "session" | "chat" | "history" | "edit";

export function CounselingScreen({ mode, onClose, activeHold, links }: {
  mode: Mode;
  onClose: () => void;
  activeHold: boolean;
  links: CounselingLinks;
}) {
  const [page, setPage] = useState<Page>("menu");
  const [topic, setTopic] = useState<CounselingTopic>("TODAY");
  const [visit, setVisit] = useState(() => Math.floor(Math.random() * 3));
  const [draft, setDraft] = useState<CounselingDraft>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const operation = useRef(false);
  const history = useCounseling(mode, page === "history");
  const { save, remove } = useCounselingMutations(mode);
  const busy = save.isPending || remove.isPending;
  const greeting = commonLine("MENU", visit);

  useEffect(() => {
    if (page !== "chat" && page !== "session") heading.current?.focus({ preventScroll: true });
  }, [page]);

  function move(next: Page, message = "") {
    setStatus(message);
    setError("");
    setPage(next);
    if (next === "menu") setVisit((previous) => previous + 1);
  }

  function start(choice: CounselingTopic | "CHAT") {
    if (choice === "CHAT") move("chat");
    else {
      setTopic(choice);
      move("session");
    }
  }

  function edit(entry: CounselingEntry) {
    setDraft({
      id: entry.id, recordedAt: entry.recordedAt, answers: entryAnswers(entry),
      topic: entry.topic, selections: entry.selections ?? {}, memo: entry.memo ?? null,
    });
    move("edit");
  }

  async function saveEdit() {
    if (!draft || operation.current || !hasCounselingContent(draft.answers, draft.selections, draft.memo)) return;
    operation.current = true;
    setError("");
    try {
      await save.mutateAsync(draft);
      setDraft(undefined);
      move("history", "今日のようすを更新しました。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存できませんでした。もう一度試してください。");
    } finally {
      operation.current = false;
    }
  }

  async function deleteEntry(entry: CounselingEntry) {
    if (operation.current) return false;
    operation.current = true;
    setError("");
    setStatus("");
    try {
      await remove.mutateAsync(entry.id);
      setStatus("今日のようすを削除しました。");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "削除できませんでした。もう一度試してください。");
      return false;
    } finally {
      operation.current = false;
    }
  }

  return (
    <section className={card + " space-y-4"} aria-labelledby="counseling-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="counseling-title" ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">ととまるカウンセリング</h2>
        <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>おたのしみに戻る</button>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
      {status && <p role="status" className="text-sm font-bold">{status}</p>}
      {page === "menu" && (
        <>
          {greeting && <Guide mood={greeting.mood}>{greeting.text}</Guide>}
          <div className="grid gap-2 sm:grid-cols-2">
            {([...counselingTopics, "CHAT"] as const).map((key) => {
              const entry = counselingContent.topics[key];
              return (
                <button key={key} type="button" className={secondaryButton + " text-left"} onClick={() => start(key)}>
                  <span className="block font-bold">{entry.label}</span>
                  <span className="mt-0.5 block text-xs font-normal text-[var(--dim)]">{entry.description}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className={secondaryButton} onClick={() => move("history")}>今日のようすの履歴</button>
        </>
      )}
      {page === "session" && <CounselingSession mode={mode} topic={topic} visit={visit} activeHold={activeHold} links={links}
        onClose={() => move("menu")} />}
      {page === "chat" && <CounselingChat mode={mode} visit={visit} onClose={() => move("menu")} />}
      {page === "history" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">今日のようすの履歴</h3>
            <button type="button" className={secondaryButton} disabled={busy} onClick={() => move("menu")}>相談メニューに戻る</button>
          </div>
          <CounselingHistory entries={history.data ?? []} loading={history.isPending} failed={history.isError} busy={busy}
            onRetry={() => { void history.refetch(); }} onEdit={edit} onDelete={deleteEntry} />
        </>
      )}
      {page === "edit" && draft && (
        <fieldset disabled={busy} className="space-y-4">
          <legend className="font-bold">今日のようすを訂正</legend>
          {draft.recordedAt != null && <p className="text-sm text-[var(--dim)]">{formatSupportDate(draft.recordedAt)}</p>}
          <RecordAnswers draft={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} />
          <CounselingMemo value={draft.memo ?? ""} onChange={(memo) => setDraft({ ...draft, memo })} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryButton} disabled={!hasCounselingContent(draft.answers, draft.selections, draft.memo)}
              onClick={() => void saveEdit()}>訂正を保存</button>
            <button type="button" className={secondaryButton} onClick={() => { setDraft(undefined); move("history"); }}>訂正をやめる</button>
          </div>
        </fieldset>
      )}
    </section>
  );
}
