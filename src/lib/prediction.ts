import { Cycle, Prediction, Settings } from '@/types';
import { addDaysISO, diffDays, todayISO } from './date';

export function getAverageCycleLength(cycles: Cycle[], settings: Settings): { value: number; basedOn: 'history' | 'settings' } {
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const lengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const len = diffDays(sorted[i - 1].startDate, sorted[i].startDate);
    // Ignore obviously invalid intervals
    if (len >= 15 && len <= 60) lengths.push(len);
  }
  const recent = lengths.slice(-6);
  if (recent.length > 0) {
    const avg = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
    return { value: avg, basedOn: 'history' };
  }
  return { value: settings.avgCycleLength || 28, basedOn: 'settings' };
}

export function getAveragePeriodLength(cycles: Cycle[], settings: Settings): number {
  const lengths = cycles
    .filter((c) => c.endDate)
    .map((c) => diffDays(c.startDate, c.endDate as string) + 1)
    .filter((len) => len >= 1 && len <= 14);
  const recent = lengths.slice(0, 6); // cycles are desc in repo but handle either
  if (recent.length > 0) {
    return Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
  }
  return settings.avgPeriodLength || 5;
}

export function computePrediction(cycles: Cycle[], settings: Settings): Prediction {
  const sortedDesc = [...cycles].sort((a, b) => b.startDate.localeCompare(a.startDate));
  const lastStart = sortedDesc[0]?.startDate ?? settings.lastPeriodStart ?? null;
  const avgCycle = getAverageCycleLength(cycles, settings);
  const avgPeriodLength = getAveragePeriodLength(sortedDesc, settings);

  if (!lastStart) {
    return {
      nextPeriodStart: null,
      nextPeriodEnd: null,
      ovulationDate: null,
      fertileWindowStart: null,
      fertileWindowEnd: null,
      averageCycleLength: avgCycle.value,
      averagePeriodLength: avgPeriodLength,
      currentCycleDay: null,
      basedOn: 'none',
    };
  }

  const today = todayISO();

  // Find the cycle start for the current/upcoming cycle. If logs were missed,
  // roll forward from the last known start instead of showing a huge cycle day.
  let currentCycleStart = lastStart;
  let nextPeriodStart = addDaysISO(lastStart, avgCycle.value);
  let guard = 0;
  while (nextPeriodStart <= today && guard < 24) {
    currentCycleStart = nextPeriodStart;
    nextPeriodStart = addDaysISO(nextPeriodStart, avgCycle.value);
    guard++;
  }

  const nextPeriodEnd = addDaysISO(nextPeriodStart, Math.max(1, avgPeriodLength) - 1);
  const ovulationDate = addDaysISO(nextPeriodStart, -14);
  const fertileWindowStart = addDaysISO(ovulationDate, -5);
  const fertileWindowEnd = addDaysISO(ovulationDate, 1);
  const rawCycleDay = diffDays(currentCycleStart, today) + 1;
  const currentCycleDay = rawCycleDay >= 1 && rawCycleDay <= avgCycle.value ? rawCycleDay : null;

  return {
    nextPeriodStart,
    nextPeriodEnd,
    ovulationDate,
    fertileWindowStart,
    fertileWindowEnd,
    averageCycleLength: avgCycle.value,
    averagePeriodLength: avgPeriodLength,
    currentCycleDay,
    basedOn: avgCycle.basedOn,
  };
}

export function isDateInRange(date: string, start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  return date >= start && date <= end;
}
