import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getSettings, listCycles, listDailyLogs, updateSettings } from '@/db/repositories';
import { Cycle, DailyLog, Settings } from '@/types';

interface DataContextValue {
  settings: Settings | null;
  cycles: Cycle[];
  logs: DailyLog[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setSettings: (patch: Partial<Omit<Settings, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<Settings>;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettingsState] = useState<Settings | null>(null);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [s, c, l] = await Promise.all([getSettings(), listCycles(), listDailyLogs(1000)]);
      setSettingsState(s);
      setCycles(c);
      setLogs(l);
      setError(null);
    } catch (e: any) {
      console.error('Failed to load local data', e);
      setError(e?.message ?? 'Could not load local data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setSettings = useCallback(async (patch: Partial<Omit<Settings, 'id' | 'createdAt' | 'updatedAt'>>) => {
    const next = await updateSettings(patch);
    setSettingsState(next);
    return next;
  }, []);

  const value = useMemo(
    () => ({ settings, cycles, logs, loading, error, refresh, setSettings }),
    [settings, cycles, logs, loading, error, refresh, setSettings]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
