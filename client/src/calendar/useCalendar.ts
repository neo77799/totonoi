import { useMemo, useState } from "react";
import { pad } from "../records/dates";

function monthOf(date: string) {
  return { y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 };
}

export function useCalendar(today: string) {
  const [monthCursor, setMonthCursor] = useState(() => monthOf(today));
  const [selected, setSelected] = useState<string>(today);
  const [dayOpen, setDayOpen] = useState(false);

  const calendarCells = useMemo(() => {
    const first = new Date(monthCursor.y, monthCursor.m, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(monthCursor.y, monthCursor.m + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(`${monthCursor.y}-${pad(monthCursor.m + 1)}-${pad(d)}`);
    return cells;
  }, [monthCursor]);

  const moveMonth = (delta: number) => {
    setMonthCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const goToToday = () => {
    setMonthCursor(monthOf(today));
    setSelected(today);
  };

  return { monthCursor, selected, setSelected, dayOpen, setDayOpen, calendarCells, moveMonth, goToToday };
}
