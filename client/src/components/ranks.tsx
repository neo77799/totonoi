/* ---------- 小さなアイコン ---------- */
function DropIcon({ filled, size = 26 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3 C12 3 5.5 10.2 5.5 15 a6.5 6.5 0 0 0 13 0 C18.5 10.2 12 3 12 3 Z"
        fill={filled ? "var(--drop)" : "none"}
        stroke="var(--drop)"
        strokeWidth="1.8"
        opacity={filled ? 1 : 0.45}
      />
    </svg>
  );
}
function HeartIcon({ filled, size = 26 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.5 C6 16.5 3.5 13.2 3.5 9.6 C3.5 6.9 5.6 5 8 5 C9.7 5 11.2 5.9 12 7.3 C12.8 5.9 14.3 5 16 5 C18.4 5 20.5 6.9 20.5 9.6 C20.5 13.2 18 16.5 12 20.5 Z"
        fill={filled ? "var(--accent)" : "none"}
        stroke="var(--accent)"
        strokeWidth="1.8"
        opacity={filled ? 1 : 0.45}
      />
    </svg>
  );
}

export function RankPicker({
  label,
  value,
  onChange,
  kind,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  kind: "drop" | "heart";
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-bold">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${label} ${n}`}
            aria-pressed={value === n}
            className="flex h-11 w-11 items-center justify-center rounded-full active:scale-90"
            onClick={() => onChange(value === n ? null : n)}
          >
            {kind === "drop" ? (
              <DropIcon filled={value != null && n <= value} />
            ) : (
              <HeartIcon filled={value != null && n <= value} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RankDots({ value, kind }: { value: number | null; kind: "drop" | "heart" }) {
  if (value == null) return null;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${kind === "drop" ? "量" : "気持ちよさ"} ${value}`}>
      {[1, 2, 3, 4, 5].map((n) =>
        kind === "drop" ? (
          <DropIcon key={n} size={13} filled={n <= value} />
        ) : (
          <HeartIcon key={n} size={13} filled={n <= value} />
        ),
      )}
    </span>
  );
}
