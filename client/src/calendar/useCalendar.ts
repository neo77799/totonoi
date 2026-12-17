import { useMemo, useState } from "react";
import { pad } from "../records/dates";
import type { CalendarView } from "./CalendarScreen";

function monthOf(date: string) {
  return { y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 };
}

function monthDate(y: number, m: number, day = 1) {
  const date = new Date(0);
  date.setUTCFullYear(y, m, day);
  return date;
}

export function useCalendar(today: string) {
  const [monthCursor, setMonthCursor] = useState(() => monthOf(today));
  const [selected, setSelected] = useState<string>(today);
  const [dayOpen, setDayOpen] = useState(false);
  const [view, setView] = useState<CalendarView>("month");

  const calendarCells = useMemo(() => {
    const first = monthDate(monthCursor.y, monthCursor.m);
    const startOffset = first.getUTCDay();
    const daysInMonth = monthDate(monthCursor.y, monthCursor.m + 1, 0).getUTCDate();
    const prefix = `${String(monthCursor.y).padStart(4, "0")}-${pad(monthCursor.m + 1)}`;
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(`${prefix}-${pad(d)}`);
    return cells;
  }, [monthCursor]);

  const moveMonth = (delta: number) => {
    setMonthCursor((c) => {
      const d = monthDate(c.y, c.m + delta);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });
  };

  const selectDay = (date: string) => {
    const month = monthOf(date);
    setMonthCursor((current) => current.y === month.y && current.m === month.m ? current : month);
    setSelected(date);
    setDayOpen(true);
  };

  const goToToday = () => {
    setMonthCursor(monthOf(today));
    setSelected(today);
  };

  return { monthCursor, selected, setSelected, selectDay, dayOpen, setDayOpen, calendarCells, moveMonth, goToToday, view, setView };
}
