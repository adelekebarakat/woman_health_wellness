import { Platform } from 'react-native';
import { getDb } from './client';
import * as web from './webStorage';
import { BackupPayload, Cycle, DailyLog, FlowLevel, Settings } from '@/types';

function mapSettings(row: any): Settings {
  return {
    id: row.id,
    avgCycleLength: row.avg_cycle_length,
    avgPeriodLength: row.avg_period_length,
    remindersEnabled: !!row.reminders_enabled,
    periodReminderDaysBefore: row.period_reminder_days_before,
    dailyLogReminderTime: row.daily_log_reminder_time,
    dailyLogReminderEnabled: !!row.daily_log_reminder_enabled,
    appLockEnabled: !!row.app_lock_enabled,
    lockOnBackground: !!row.lock_on_background,
    onboardingCompleted: !!row.onboarding_completed,
    lastPeriodStart: row.last_period_start,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCycle(row: any): Cycle {
  return {
    id: row.id,
    startDate: row.start_date,
    endDate: row.end_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getSettings(): Promise<Settings> {
  if (Platform.OS === 'web') return web.getWebSettings();
  const db = await getDb();
  const row = await db.getFirstAsync<any>('SELECT * FROM settings WHERE id = 1');
  if (!row) throw new Error('Settings not initialized');
  return mapSettings(row);
}

export async function updateSettings(
  patch: Partial<Omit<Settings, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Settings> {
  if (Platform.OS === 'web') return web.updateWebSettings(patch);
  const db = await getDb();
  const current = await getSettings();
  const next = { ...current, ...patch };
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE settings SET
      avg_cycle_length = ?,
      avg_period_length = ?,
      reminders_enabled = ?,
      period_reminder_days_before = ?,
      daily_log_reminder_time = ?,
      daily_log_reminder_enabled = ?,
      app_lock_enabled = ?,
      lock_on_background = ?,
      onboarding_completed = ?,
      last_period_start = ?,
      updated_at = ?
    WHERE id = 1`,
    [
      next.avgCycleLength,
      next.avgPeriodLength,
      next.remindersEnabled ? 1 : 0,
      next.periodReminderDaysBefore,
      next.dailyLogReminderTime,
      next.dailyLogReminderEnabled ? 1 : 0,
      next.appLockEnabled ? 1 : 0,
      next.lockOnBackground ? 1 : 0,
      next.onboardingCompleted ? 1 : 0,
      next.lastPeriodStart,
      now,
    ]
  );
  return getSettings();
}

export async function listCycles(): Promise<Cycle[]> {
  if (Platform.OS === 'web') return web.listWebCycles();
  const db = await getDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM cycles ORDER BY start_date DESC');
  return rows.map(mapCycle);
}

export async function upsertCycle(input: {
  startDate: string;
  endDate?: string | null;
  notes?: string | null;
}): Promise<void> {
  if (Platform.OS === 'web') {
    web.upsertWebCycle(input);
    return;
  }
  const db = await getDb();
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<any>('SELECT id FROM cycles WHERE start_date = ?', [input.startDate]);
  if (existing) {
    await db.runAsync(
      `UPDATE cycles SET end_date = ?, notes = ?, updated_at = ? WHERE id = ?`,
      [input.endDate ?? null, input.notes ?? null, now, existing.id]
    );
  } else {
    await db.runAsync(
      `INSERT INTO cycles (start_date, end_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
      [input.startDate, input.endDate ?? null, input.notes ?? null, now, now]
    );
  }
  const latest = await db.getFirstAsync<any>('SELECT start_date FROM cycles ORDER BY start_date DESC LIMIT 1');
  if (latest?.start_date) {
    await db.runAsync('UPDATE settings SET last_period_start = ?, updated_at = ? WHERE id = 1', [latest.start_date, now]);
  }
}

export async function deleteCycleByStartDate(startDate: string): Promise<void> {
  if (Platform.OS === 'web') {
    web.deleteWebCycleByStartDate(startDate);
    return;
  }
  const db = await getDb();
  await db.runAsync('DELETE FROM cycles WHERE start_date = ?', [startDate]);
  const latest = await db.getFirstAsync<any>('SELECT start_date FROM cycles ORDER BY start_date DESC LIMIT 1');
  const now = new Date().toISOString();
  await db.runAsync('UPDATE settings SET last_period_start = ?, updated_at = ? WHERE id = 1', [latest?.start_date ?? null, now]);
}

export async function getDailyLogByDate(date: string): Promise<DailyLog | null> {
  if (Platform.OS === 'web') return web.getWebDailyLogByDate(date);
  const db = await getDb();
  const row = await db.getFirstAsync<any>('SELECT * FROM daily_logs WHERE date = ?', [date]);
  if (!row) return null;
  const symptoms = await db.getAllAsync<{ symptom_key: string }>(
    'SELECT symptom_key FROM daily_log_symptoms WHERE daily_log_id = ? ORDER BY symptom_key ASC',
    [row.id]
  );
  return {
    id: row.id,
    date: row.date,
    flow: row.flow as FlowLevel,
    mood: row.mood,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    symptoms: symptoms.map((s) => s.symptom_key),
  };
}

export async function listDailyLogs(limit = 365): Promise<DailyLog[]> {
  if (Platform.OS === 'web') return web.listWebDailyLogs(limit);
  const db = await getDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM daily_logs ORDER BY date DESC LIMIT ?', [limit]);
  const out: DailyLog[] = [];
  for (const row of rows) {
    const symptoms = await db.getAllAsync<{ symptom_key: string }>(
      'SELECT symptom_key FROM daily_log_symptoms WHERE daily_log_id = ? ORDER BY symptom_key ASC',
      [row.id]
    );
    out.push({
      id: row.id,
      date: row.date,
      flow: row.flow as FlowLevel,
      mood: row.mood,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      symptoms: symptoms.map((s) => s.symptom_key),
    });
  }
  return out;
}

export async function upsertDailyLog(input: {
  date: string;
  flow: FlowLevel;
  mood?: string | null;
  notes?: string | null;
  symptoms: string[];
}): Promise<void> {
  if (Platform.OS === 'web') {
    web.upsertWebDailyLog(input);
    return;
  }
  const db = await getDb();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<any>('SELECT id FROM daily_logs WHERE date = ?', [input.date]);
    let dailyLogId: number;
    if (existing) {
      dailyLogId = existing.id;
      await db.runAsync(
        `UPDATE daily_logs SET flow = ?, mood = ?, notes = ?, updated_at = ? WHERE id = ?`,
        [input.flow, input.mood ?? null, input.notes ?? null, now, dailyLogId]
      );
      await db.runAsync('DELETE FROM daily_log_symptoms WHERE daily_log_id = ?', [dailyLogId]);
    } else {
      const res = await db.runAsync(
        `INSERT INTO daily_logs (date, flow, mood, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [input.date, input.flow, input.mood ?? null, input.notes ?? null, now, now]
      );
      dailyLogId = Number(res.lastInsertRowId);
    }
    for (const symptom of Array.from(new Set(input.symptoms)).sort()) {
      await db.runAsync(
        `INSERT OR IGNORE INTO daily_log_symptoms (daily_log_id, symptom_key) VALUES (?, ?)`,
        [dailyLogId, symptom]
      );
    }
  });
}

export async function deleteDailyLogByDate(date: string): Promise<void> {
  if (Platform.OS === 'web') {
    web.deleteWebDailyLogByDate(date);
    return;
  }
  const db = await getDb();
  await db.runAsync('DELETE FROM daily_logs WHERE date = ?', [date]); // cascade removes symptoms
}

export async function getAllDataForBackup(): Promise<
  Omit<BackupPayload, 'schemaVersion' | 'exportedAt' | 'app'>
> {
  if (Platform.OS === 'web') return web.getAllWebDataForBackup();
  const db = await getDb();
  const settings = await getSettings();
  const cycles = await db.getAllAsync<any>(
    'SELECT start_date, end_date, notes, created_at, updated_at FROM cycles ORDER BY start_date ASC'
  );
  const logs = await db.getAllAsync<any>(
    'SELECT id, date, flow, mood, notes, created_at, updated_at FROM daily_logs ORDER BY date ASC'
  );
  const dailyLogs = [] as any[];
  for (const log of logs) {
    const symptoms = await db.getAllAsync<{ symptom_key: string }>(
      'SELECT symptom_key FROM daily_log_symptoms WHERE daily_log_id = ? ORDER BY symptom_key ASC',
      [log.id]
    );
    dailyLogs.push({
      date: log.date,
      flow: log.flow,
      mood: log.mood,
      notes: log.notes,
      createdAt: log.created_at,
      updatedAt: log.updated_at,
      symptoms: symptoms.map((s) => s.symptom_key),
    });
  }
  const { id, ...settingsNoId } = settings;
  return {
    settings: settingsNoId,
    cycles: cycles.map((c) => ({
      startDate: c.start_date,
      endDate: c.end_date,
      notes: c.notes,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    })),
    dailyLogs,
  };
}
