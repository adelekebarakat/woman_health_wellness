import { BackupPayload, Cycle, DailyLog, FlowLevel, Settings } from '@/types';

const STORAGE_KEY = 'cycle-tracker:v1';

type StoredSettings = Omit<Settings, 'id'>;

interface StoredLog {
  id: number;
  date: string;
  flow: FlowLevel;
  mood: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  symptoms: string[];
}

interface StoredData {
  version: 1;
  nextId: number;
  settings: StoredSettings;
  cycles: Cycle[];
  dailyLogs: StoredLog[];
}

export type RestoreMode = 'overwrite' | 'merge';

export interface RestoreResult {
  cyclesAdded: number;
  cyclesUpdated: number;
  logsAdded: number;
  logsUpdated: number;
  settingsApplied: boolean;
}

let memoryData: StoredData | null = null;

function defaultSettings(): StoredSettings {
  const now = new Date().toISOString();
  return {
    avgCycleLength: 28,
    avgPeriodLength: 5,
    remindersEnabled: false,
    periodReminderDaysBefore: 2,
    dailyLogReminderTime: null,
    dailyLogReminderEnabled: false,
    appLockEnabled: false,
    lockOnBackground: true,
    onboardingCompleted: false,
    lastPeriodStart: null,
    createdAt: now,
    updatedAt: now,
  };
}

function defaultData(): StoredData {
  return {
    version: 1,
    nextId: 1,
    settings: defaultSettings(),
    cycles: [],
    dailyLogs: [],
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function read(): StoredData {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) {
      if (!memoryData) memoryData = defaultData();
      return clone(memoryData);
    }
    const parsed = JSON.parse(raw) as Partial<StoredData>;
    const base = defaultData();
    const data: StoredData = {
      version: 1,
      nextId: typeof parsed.nextId === 'number' ? parsed.nextId : base.nextId,
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      cycles: Array.isArray(parsed.cycles) ? parsed.cycles : [],
      dailyLogs: Array.isArray(parsed.dailyLogs) ? parsed.dailyLogs : [],
    };
    return data;
  } catch {
    if (!memoryData) memoryData = defaultData();
    return clone(memoryData);
  }
}

function write(data: StoredData): void {
  memoryData = clone(data);
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // localStorage may be unavailable (private mode/SSR); in-memory copy still works.
  }
}

function mapSettings(row: StoredSettings): Settings {
  return { id: 1, ...row };
}

function nextId(data: StoredData): number {
  return data.nextId++;
}

export function getWebSettings(): Settings {
  return mapSettings(read().settings);
}

export function updateWebSettings(patch: Partial<Omit<Settings, 'id' | 'createdAt' | 'updatedAt'>>): Settings {
  const data = read();
  data.settings = {
    ...data.settings,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  write(data);
  return mapSettings(data.settings);
}

export function listWebCycles(): Cycle[] {
  return [...read().cycles].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export function upsertWebCycle(input: { startDate: string; endDate?: string | null; notes?: string | null }): void {
  const data = read();
  const now = new Date().toISOString();
  const existing = data.cycles.find((c) => c.startDate === input.startDate);
  if (existing) {
    existing.endDate = input.endDate ?? null;
    existing.notes = input.notes ?? null;
    existing.updatedAt = now;
  } else {
    data.cycles.push({
      id: nextId(data),
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }
  const latest = [...data.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  data.settings.lastPeriodStart = latest?.startDate ?? null;
  data.settings.updatedAt = now;
  write(data);
}

export function deleteWebCycleByStartDate(startDate: string): void {
  const data = read();
  data.cycles = data.cycles.filter((c) => c.startDate !== startDate);
  const latest = [...data.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  data.settings.lastPeriodStart = latest?.startDate ?? null;
  data.settings.updatedAt = new Date().toISOString();
  write(data);
}

export function getWebDailyLogByDate(date: string): DailyLog | null {
  const row = read().dailyLogs.find((l) => l.date === date);
  if (!row) return null;
  return {
    id: row.id,
    date: row.date,
    flow: row.flow,
    mood: row.mood,
    notes: row.notes,
    symptoms: [...row.symptoms].sort(),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listWebDailyLogs(limit = 365): DailyLog[] {
  return read()
    .dailyLogs.slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((row) => ({
      id: row.id,
      date: row.date,
      flow: row.flow,
      mood: row.mood,
      notes: row.notes,
      symptoms: [...row.symptoms].sort(),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
}

export function upsertWebDailyLog(input: {
  date: string;
  flow: FlowLevel;
  mood?: string | null;
  notes?: string | null;
  symptoms: string[];
}): void {
  const data = read();
  const now = new Date().toISOString();
  const symptoms = Array.from(new Set(input.symptoms)).sort();
  const existing = data.dailyLogs.find((l) => l.date === input.date);
  if (existing) {
    existing.flow = input.flow;
    existing.mood = input.mood ?? null;
    existing.notes = input.notes ?? null;
    existing.symptoms = symptoms;
    existing.updatedAt = now;
  } else {
    data.dailyLogs.push({
      id: nextId(data),
      date: input.date,
      flow: input.flow,
      mood: input.mood ?? null,
      notes: input.notes ?? null,
      symptoms,
      createdAt: now,
      updatedAt: now,
    });
  }
  write(data);
}

export function deleteWebDailyLogByDate(date: string): void {
  const data = read();
  data.dailyLogs = data.dailyLogs.filter((l) => l.date !== date);
  write(data);
}

export function getAllWebDataForBackup(): Omit<BackupPayload, 'schemaVersion' | 'exportedAt' | 'app'> {
  const data = read();
  return {
    settings: { ...data.settings },
    cycles: data.cycles.map(({ id: _id, ...cycle }) => cycle),
    dailyLogs: data.dailyLogs.map(({ id: _id, ...log }) => log),
  };
}

export function resetWebDatabase(): void {
  write(defaultData());
}

export function applyWebBackup(
  payload: BackupPayload,
  mode: RestoreMode,
  applySettings: boolean
): RestoreResult {
  const local = read();
  const data: StoredData =
    mode === 'overwrite'
      ? { ...defaultData(), settings: local.settings, nextId: local.nextId }
      : local;

  const result: RestoreResult = {
    cyclesAdded: 0,
    cyclesUpdated: 0,
    logsAdded: 0,
    logsUpdated: 0,
    settingsApplied: false,
  };
  const timestamp = new Date().toISOString();

  for (const cycle of payload.cycles) {
    const existing = data.cycles.find((c) => c.startDate === cycle.startDate);
    if (existing) {
      existing.endDate = cycle.endDate;
      existing.notes = cycle.notes;
      existing.updatedAt = cycle.updatedAt || timestamp;
      result.cyclesUpdated++;
    } else {
      data.cycles.push({
        id: nextId(data),
        startDate: cycle.startDate,
        endDate: cycle.endDate,
        notes: cycle.notes,
        createdAt: cycle.createdAt || timestamp,
        updatedAt: cycle.updatedAt || timestamp,
      });
      result.cyclesAdded++;
    }
  }

  for (const log of payload.dailyLogs) {
    const existing = data.dailyLogs.find((l) => l.date === log.date);
    const symptoms = Array.from(new Set(log.symptoms)).sort();
    if (existing) {
      existing.flow = log.flow;
      existing.mood = log.mood;
      existing.notes = log.notes;
      existing.symptoms = symptoms;
      existing.updatedAt = log.updatedAt || timestamp;
      result.logsUpdated++;
    } else {
      data.dailyLogs.push({
        id: nextId(data),
        date: log.date,
        flow: log.flow,
        mood: log.mood,
        notes: log.notes,
        symptoms,
        createdAt: log.createdAt || timestamp,
        updatedAt: log.updatedAt || timestamp,
      });
      result.logsAdded++;
    }
  }

  const latest = [...data.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  data.settings.lastPeriodStart = latest?.startDate ?? null;
  data.settings.updatedAt = timestamp;

  if (applySettings && payload.settings) {
    data.settings = { ...payload.settings, updatedAt: timestamp };
    result.settingsApplied = true;
  }

  write(data);
  return result;
}
