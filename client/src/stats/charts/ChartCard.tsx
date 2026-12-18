import { useId, useState, type ReactElement, type ReactNode } from "react";
import { ResponsiveContainer } from "recharts";

export function ChartCard({ title, description, children, table }: {
  title: ReactNode;
  description?: string;
  children: ReactNode;
  table?: { columns: string[]; rows: (string | number)[][] };
}) {
  const titleId = useId();
  const [tableOpen, setTableOpen] = useState(false);

  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 id={titleId} className="flex items-center gap-2 text-base font-bold">{title}</h3>
      {description && <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{description}</p>}
      {children}
      {table && (
        <details className="mt-2 border-t border-[var(--border)]" onToggle={(event) => setTableOpen(event.currentTarget.open)}>
          <summary className="cursor-pointer py-3 text-sm font-bold text-[var(--text)]">データを見る</summary>
          {tableOpen && (
            <div className="max-h-56 overflow-auto">
              <table aria-labelledby={titleId} className="w-full border-collapse text-left text-sm tabular-nums">
                <thead className="sticky top-0 bg-[var(--surface-soft)]">
                  <tr>
                    {table.columns.map((column) => <th key={column} scope="col" className="px-2 py-2">{column}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map(([label, ...values], index) => (
                    <tr key={index} className="border-b border-[var(--border)]">
                      <th scope="row" className="px-2 py-2 font-normal">{label}</th>
                      {values.map((value, column) => <td key={table.columns[column + 1]} className="px-2 py-2">{value}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      )}
    </section>
  );
}

export function ChartViewport({ children }: { children: (width: number) => ReactElement }) {
  const [width, setWidth] = useState(0);

  return (
    <div className="mt-2 h-52 min-w-0 sm:h-60">
      <ResponsiveContainer width="100%" height="100%" onResize={(nextWidth) => setWidth(Math.round(nextWidth))}>
        {children(width)}
      </ResponsiveContainer>
    </div>
  );
}
