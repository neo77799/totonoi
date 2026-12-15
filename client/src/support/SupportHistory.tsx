import { card, duration, formatSupportDate, setupSummary, type SupportData } from "./model";

const holdLabels = { active: "進行中", achieved: "達成", failed: "失敗", ended: "途中終了" };

export function SupportHistory({ data, now }: { data: SupportData; now: number }) {
  const saved = data.sessions.filter((session) => session.state === "saved");
  return (
    <section className={card}>
      <h2 className="text-lg font-bold">おたのしみの履歴</h2>
      {data.holds.length === 0 && saved.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--dim)]">まだ履歴はありません。</p>
      ) : (
        <>
          {data.holds.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer py-3 text-sm font-bold">おあずけの履歴</summary>
              <ul className="divide-y divide-[var(--border)]">
                {data.holds.map((hold) => (
                  <li key={hold.id} className="py-2 text-sm">
                    <span className="font-bold">{holdLabels[hold.status === "active" && hold.deadline <= now ? "achieved" : hold.status]}</span>
                    <p className="text-xs text-[var(--dim)]">{formatSupportDate(hold.startedAt)} 〜 {formatSupportDate(hold.endedAt ?? hold.deadline)}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {saved.length > 0 && (
            <details className="mt-3 border-t border-[var(--border)]">
              <summary className="cursor-pointer py-3 text-sm font-bold">計測の履歴</summary>
              <ul className="divide-y divide-[var(--border)]">
                {saved.map((session) => (
                  <li key={session.id} className="py-2 text-sm">
                    <p className="font-bold">{session.setup.planName ?? (setupSummary(session.setup) || "タイマー")}</p>
                    <p className="text-xs text-[var(--dim)]">
                      {formatSupportDate(session.startedAt)} ・{session.recordId != null ? "ととのい" : "計測のみ"}
                    </p>
                    <p className="mt-1 tabular-nums">
                      {duration((session.stoppedAt ?? session.startedAt) - session.startedAt)} ／ うちクールダウン {duration(session.cooldownMs)}
                    </p>
                    {(session.setup.energy != null || session.setup.urge != null) && (
                      <p className="mt-1 text-xs text-[var(--dim)]">
                        {session.setup.energy != null && "からだの元気度 " + session.setup.energy + "　"}
                        {session.setup.urge != null && "ほてほて度 " + session.setup.urge}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
