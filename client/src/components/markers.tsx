/* クレヨン手描き風の炎（ソワソワマーク） */
export function FlameIcon({ filled = true, size = 26, onAccent = false }: { filled?: boolean; size?: number; onAccent?: boolean }) {
  const stroke = onAccent ? "#ffffff" : "var(--flame-deep)";
  const fill = onAccent ? "#ffffff" : "var(--flame)";
  const outer =
    "M12.2 2.8 C13.4 6.2 17.8 8.6 18.1 13.2 C18.4 17.6 15.5 21 11.9 21.1 C8.2 21.2 5.6 18.2 5.9 14.4 C6.1 11.4 8.2 9.6 9.4 7.4 C10 9 10.9 10 12 10.4 C11.4 7.8 11.6 5.1 12.2 2.8 Z";
  const inner = "M12 12.6 C13.4 14.2 14.6 15.6 14.5 17.4 C14.4 19.3 13.2 20.4 11.9 20.4 C10.5 20.4 9.4 19.2 9.6 17.5 C9.8 15.8 11 14.3 12 12.6 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <g filter="url(#crayon-rough)">
        <path
          d={outer}
          fill={filled ? fill : "none"}
          fillOpacity={filled ? 0.85 : 0}
          stroke={stroke}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={filled ? 1 : 0.45}
        />
        <path d={outer} fill="none" stroke={stroke} strokeWidth="0.9" strokeLinecap="round" opacity="0.4" transform="translate(0.6 0.5) rotate(1.5 12 12)" />
        {filled && <path d={inner} fill="#ffd9a0" stroke={stroke} strokeWidth="1.1" strokeLinejoin="round" opacity="0.95" />}
      </g>
    </svg>
  );
}

/* クレヨン手描き風の体重計（体重マーク） */
export function ScaleIcon({ size = 26 }: { size?: number }) {
  const body =
    "M5.2 4.1 C9 3.7 15.2 3.8 18.8 4.2 C20.2 8 20.3 16 19.9 19.2 C19.8 20.3 19 20.9 17.9 20.9 L6.2 20.8 C5.1 20.8 4.3 20.1 4.2 19 C3.9 15.6 4 7.8 5.2 4.1 Z";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <g filter="url(#crayon-rough)" fill="none" stroke="var(--mint-deep)" strokeLinecap="round" strokeLinejoin="round">
        <path d={body} fill="var(--mint)" fillOpacity="0.28" strokeWidth="1.9" />
        <path d={body} strokeWidth="0.9" opacity="0.4" transform="translate(0.6 0.5) rotate(1.2 12 12)" />
        <path d="M7.6 10.4 C8.2 7.8 10 6.6 12.1 6.6 C14.2 6.6 15.9 7.9 16.4 10.4" strokeWidth="1.7" />
        <path d="M12 10.2 L13.8 7.9" strokeWidth="1.9" />
        <circle cx="12" cy="10.3" r="1" fill="var(--mint-deep)" stroke="none" />
        <path d="M8.2 16.6 C10.2 16.3 14 16.4 15.9 16.7" strokeWidth="1.7" opacity="0.65" />
      </g>
    </svg>
  );
}

/* クレヨンで描いたような手描きハート。回数が多いほど重なって濃くなる */
export function CrayonHeart({ count, onAccent }: { count: number; onAccent: boolean }) {
  const stroke = onAccent ? "#ffffff" : "#ef6f97";
  const fillOpacity = count >= 4 ? 0.85 : count === 3 ? 0.55 : count === 2 ? 0.32 : 0.12;
  const heart =
    "M12.3 19.6 C6.4 15.9 3.8 12.7 3.9 9.4 C4 6.6 6 4.8 8.2 4.9 C9.8 5 11.3 5.9 12.1 7.4 C13 5.8 14.6 4.9 16.2 5.1 C18.5 5.3 20.2 7.2 20 9.9 C19.8 13.1 17.2 16 12.3 19.6 Z";
  const one = (dx: number, dy: number, opacity: number, key: string) => (
    <g key={key} transform={`translate(${dx} ${dy})`} opacity={opacity}>
      <path d={heart} fill={stroke} fillOpacity={fillOpacity} stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d={heart} fill="none" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" opacity="0.45" transform="translate(0.7 0.5) rotate(1.5 12 12)" />
      <path d={heart} fill="none" stroke={stroke} strokeWidth="0.9" strokeLinecap="round" opacity="0.3" transform="translate(-0.6 -0.4) rotate(-2 12 12)" />
    </g>
  );
  return (
    <span className="relative inline-flex h-6 items-center justify-center" aria-hidden="true">
      <svg width="27" height="24" viewBox="0 0 24 24" className="overflow-visible">
        <g filter="url(#crayon-rough)">
          {count >= 3 && one(-3.4, 0.6, 0.55, "l")}
          {count >= 2 && one(3.4, 0.6, 0.7, "r")}
          {one(0, 0, 1, "c")}
        </g>
      </svg>
      {count >= 4 && (
        <span className={`ml-0.5 text-[11px] leading-none font-bold ${onAccent ? "text-white" : "text-[var(--accent-deep)]"}`}>
          ×{count}
        </span>
      )}
    </span>
  );
}

/* クレヨンで描いたような丸（体重マーク・今日のしるし） */
export function CrayonCircle({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <g filter="url(#crayon-rough)" fill="none" stroke={color} strokeLinecap="round">
        <path d="M12.4 3.2 C17.8 3 21 6.8 20.8 12.2 C20.6 17.6 16.9 21 11.8 20.9 C6.8 20.8 3.2 17.2 3.3 11.9 C3.4 6.7 7 3.4 12.4 3.2 Z" strokeWidth="2.4" />
        <path d="M12.2 4.1 C16.9 4 20 7.3 19.9 12.1 C19.8 16.8 16.5 20 11.9 19.9 C7.4 19.8 4.2 16.6 4.3 12 C4.4 7.4 7.6 4.3 12.2 4.1 Z" strokeWidth="1" opacity="0.4" />
      </g>
    </svg>
  );
}
