export type FlowLevel = 'none' | 'spotting' | 'light' | 'medium' | 'heavy';

export interface Settings {
  id: number;
  avgCycleLength: number;
  avgPeriodLength: number;
  remindersEnabled: boolean;
  periodReminderDaysBefore: number;
  dailyLogReminderTime: string | null; // "HH:mm"
  dailyLogReminderEnabled: boolean;
  appLockEnabled: boolean;
  lockOnBackground: boolean;
  onboardingCompleted: boolean;
  lastPeriodStart: string | null; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface Cycle {
  id: number;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DailyLog {
  id: number;
  date: string; // YYYY-MM-DD unique
  flow: FlowLevel;
  mood: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  symptoms: string[]; // symptom keys
}

export interface DailyLogSymptom {
  dailyLogId: number;
  symptomKey: string;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'menstrual-tracker';
  settings: Omit<Settings, 'id'> | null;
  cycles: Array<Omit<Cycle, 'id'>>;
  dailyLogs: Array<{
    date: string;
    flow: FlowLevel;
    mood: string | null;
    notes: string | null;
    symptoms: string[];
    createdAt: string;
    updatedAt: string;
  }>;
}

export interface BackupEnvelope {
  app: 'menstrual-tracker';
  formatVersion: 1;
  exportedAt: string;
  kdf: {
    name: 'pbkdf2-sha256';
    iterations: number;
    saltB64: string;
  };
  cipher: {
    name: 'aes-256-gcm';
    ivB64: string;
  };
  ciphertextB64: string;
}

export interface Prediction {
  nextPeriodStart: string | null;
  nextPeriodEnd: string | null;
  ovulationDate: string | null;
  fertileWindowStart: string | null;
  fertileWindowEnd: string | null;
  averageCycleLength: number;
  averagePeriodLength: number;
  currentCycleDay: number | null;
  basedOn: 'history' | 'settings' | 'none';
}
