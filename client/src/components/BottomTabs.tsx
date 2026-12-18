import type { ReactNode } from "react";

export type Tab = "home" | "support" | "calendar" | "graph";

const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: "home",
    label: "ホーム",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 11.5 12 4l8 7.5" />
        <path d="M6.5 10v9h11v-9" />
      </svg>
    ),
  },
  {
    id: "support",
    label: "おたのしみ",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3.5 14 9.5 20 12 14 14 12 20.5 10 14 4 12 10 9.5Z" />
      </svg>
    ),
  },
  {
    id: "calendar",
    label: "カレンダー",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="5.5" width="16" height="15" rx="3" />
        <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" />
      </svg>
    ),
  },
  {
    id: "graph",
    label: "グラフ",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M5 20V11M12 20V5M19 20v-6" />
      </svg>
    ),
  },
];

export function BottomTabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav aria-label="画面切り替え" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
      <div className="mx-auto grid max-w-2xl grid-cols-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => onChange(t.id)}
            className={`mx-1 my-1 flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-center text-xs font-bold transition ${
              tab === t.id ? "bg-[var(--selected)] text-[var(--selected-ink)]" : "text-[var(--dim)]"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
