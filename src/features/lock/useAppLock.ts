import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useData } from '@/features/data/DataContext';

export function useAppLock() {
  const { settings } = useData();
  const enabled = !!settings?.appLockEnabled;
  const [locked, setLocked] = useState(enabled);
  const lastAuth = useRef<number>(0);
  const appState = useRef<AppStateStatus>((AppState.currentState ?? 'active') as AppStateStatus);

  const authenticate = useCallback(async () => {
    if (!enabled) return true;
    const supported = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!supported || !enrolled) {
      // Misconfigured: lock cannot be honored safely; surface error to caller.
      return false;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Cycle Tracker',
      fallbackLabel: 'Use device passcode',
      disableDeviceFallback: false,
      cancelLabel: 'Cancel',
    });
    if (result.success) {
      lastAuth.current = Date.now();
      setLocked(false);
    }
    return result.success;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) setLocked(false);
    else setLocked(true);
  }, [enabled]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      const prev = appState.current;
      appState.current = next;
      if (!enabled || !settings?.lockOnBackground) return;
      if (next === 'background' || next === 'inactive') {
        setLocked(true);
      } else if (prev === 'background' && next === 'active') {
        // Require fresh auth on return; no timeout in v1 (immediate lock by default).
        setLocked(true);
      }
    });
    return () => sub.remove();
  }, [enabled, settings?.lockOnBackground]);

  return { locked, setLocked, authenticate, enabled };
}
