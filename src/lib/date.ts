import {
  addDays,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns';

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function parseISODate(dateStr: string): Date {
  return parseISO(dateStr);
}

export function isISODateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseISO(value);
  return isValid(d) && format(d, 'yyyy-MM-dd') === value;
}

export function addDaysISO(dateStr: string, days: number): string {
  return toISODate(addDays(parseISODate(dateStr), days));
}

export function subDaysISO(dateStr: string, days: number): string {
  return toISODate(subDays(parseISODate(dateStr), days));
}

export function diffDays(startISO: string, endISO: string): number {
  return differenceInCalendarDays(parseISODate(endISO), parseISODate(startISO));
}

export function formatDisplayDate(dateStr: string): string {
  return format(parseISODate(dateStr), 'MMM d, yyyy');
}

export function formatMonthDay(dateStr: string): string {
  return format(parseISODate(dateStr), 'MMM d');
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function startOfToday(): Date {
  return startOfDay(new Date());
}
