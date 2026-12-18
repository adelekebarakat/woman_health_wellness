import { Platform } from 'react-native';
import { getDb } from '@/db/client';
import { applyWebBackup } from '@/db/webStorage';
import { BackupPayload, Settings } from '@/types';

export type RestoreMode = 'overwrite' | 'merge';

export interface RestoreResult {
  cyclesAdded: number;
  cyclesUpdated: number;
  logsAdded: number;
  logsUpdated: number;
  settingsApplied: boolean;
}

function now() {
  return new Date().toISOString();
}

export async function applyBackup(payload: BackupPayload, mode: RestoreMode, applySettings: boolean): Promise<RestoreResult> {
  if (Platform.OS === 'web') {
    return applyWebBackup(payload, mode, applySettings);
  }
  const db = await getDb();
  const result: RestoreResult = {
    cyclesAdded: 0,
    cyclesUpdated: 0,
    logsAdded: 0,
    logsUpdated: 0,
    settingsApplied: false,
  };
  const timestamp = now();

  await db.withTransactionAsync(async () => {
    if (mode === 'overwrite') {
      await db.runAsync('DELETE FROM daily_log_symptoms');
      await db.runAsync('DELETE FROM daily_logs');
      await db.runAsync('DELETE FROM cycles');
    }

    // Cycles: imported data wins (merge upsert by start_date)
    for (const cycle of payload.cycles) {
      const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM cycles WHERE start_date = ?', [cycle.startDate]);
      if (existing) {
        await db.runAsync('UPDATE cycles SET end_date = ?, notes = ?, updated_at = ? WHERE id = ?', [
          cycle.endDate,
          cycle.notes,
          cycle.updatedAt || timestamp,
          existing.id,
        ]);
        result.cyclesUpdated++;
      } else {
        await db.runAsync(
          'INSERT INTO cycles (start_date, end_date, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
          [cycle.startDate, cycle.endDate, cycle.notes, cycle.createdAt || timestamp, cycle.updatedAt || timestamp]
        );
        result.cyclesAdded++;
      }
    }

    // Daily logs: imported data wins (merge upsert by date); symptom set is replaced.
    for (const log of payload.dailyLogs) {
      const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM daily_logs WHERE date = ?', [log.date]);
      let dailyLogId: number;
      if (existing) {
        dailyLogId = existing.id;
        await db.runAsync('UPDATE daily_logs SET flow = ?, mood = ?, notes = ?, updated_at = ? WHERE id = ?', [
          log.flow,
          log.mood,
          log.notes,
          log.updatedAt || timestamp,
          dailyLogId,
        ]);
        await db.runAsync('DELETE FROM daily_log_symptoms WHERE daily_log_id = ?', [dailyLogId]);
        result.logsUpdated++;
      } else {
        const inserted = await db.runAsync(
          'INSERT INTO daily_logs (date, flow, mood, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [log.date, log.flow, log.mood, log.notes, log.createdAt || timestamp, log.updatedAt || timestamp]
        );
        dailyLogId = Number(inserted.lastInsertRowId);
        result.logsAdded++;
      }
      for (const symptom of Array.from(new Set(log.symptoms)).sort()) {
        await db.runAsync('INSERT OR IGNORE INTO daily_log_symptoms (daily_log_id, symptom_key) VALUES (?, ?)', [dailyLogId, symptom]);
      }
    }

    // Keep derived lastPeriodStart accurate.
    const latest = await db.getFirstAsync<{ start_date: string }>('SELECT start_date FROM cycles ORDER BY start_date DESC LIMIT 1');
    if (latest) {
      await db.runAsync('UPDATE settings SET last_period_start = ?, updated_at = ? WHERE id = 1', [latest.start_date, timestamp]);
    } else if (mode === 'overwrite') {
      await db.runAsync('UPDATE settings SET last_period_start = NULL, updated_at = ? WHERE id = 1', [timestamp]);
    }

    // Settings: default to keeping local settings; explicitly opt-in for backup settings.
    if (applySettings && payload.settings) {
      const s = payload.settings as Omit<Settings, 'id'>;
      await db.runAsync(
        `UPDATE settings SET
          avg_cycle_length = ?, avg_period_length = ?, reminders_enabled = ?, period_reminder_days_before = ?,
          daily_log_reminder_time = ?, daily_log_reminder_enabled = ?, app_lock_enabled = ?, lock_on_background = ?,
          onboarding_completed = ?, updated_at = ?
         WHERE id = 1`,
        [
          s.avgCycleLength,
          s.avgPeriodLength,
          s.remindersEnabled ? 1 : 0,
          s.periodReminderDaysBefore,
          s.dailyLogReminderTime,
          s.dailyLogReminderEnabled ? 1 : 0,
          s.appLockEnabled ? 1 : 0,
          s.lockOnBackground ? 1 : 0,
          s.onboardingCompleted ? 1 : 0,
          timestamp,
        ]
      );
      result.settingsApplied = true;
    }
  });

  return result;
}
