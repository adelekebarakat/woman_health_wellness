import * as SQLite from 'expo-sqlite';
import { SCHEMA_SQL } from './schema';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('cycle-tracker.db');
      await db.execAsync(SCHEMA_SQL);
      await ensureSettingsRow(db);
      return db;
    })();
  }
  return dbPromise;
}

async function ensureSettingsRow(db: SQLite.SQLiteDatabase) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO settings (
      id, avg_cycle_length, avg_period_length, reminders_enabled, period_reminder_days_before,
      daily_log_reminder_time, daily_log_reminder_enabled, app_lock_enabled, lock_on_background,
      onboarding_completed, last_period_start, created_at, updated_at
    ) VALUES (1, 28, 5, 0, 2, NULL, 0, 0, 1, 0, NULL, ?, ?)`,
    [now, now]
  );
}

export async function resetDatabase() {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM daily_log_symptoms;
    DELETE FROM daily_logs;
    DELETE FROM cycles;
    DELETE FROM settings;
  `);
  await ensureSettingsRow(db);
}
