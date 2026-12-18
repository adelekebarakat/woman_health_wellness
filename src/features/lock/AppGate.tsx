import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useData } from '@/features/data/DataContext';

import { theme } from '@/theme';
import { useAppLock } from './useAppLock';
import { Button, Card, Muted, SectionTitle } from '@/components/ui';

export function AppGate({ children }: { children: React.ReactNode }) {
  const { settings, loading, error, refresh, setSettings } = useData();
  const router = useRouter();
  const { locked, authenticate, enabled } = useAppLock();
  const [unlockError, setUnlockError] = useState('');

  const needsOnboarding = !!settings && !settings.onboardingCompleted;

  useEffect(() => {
    if (needsOnboarding) router.replace('/onboarding');
  }, [needsOnboarding, router]);

  async function unlock() {
    setUnlockError('');
    const ok = await authenticate();
    if (!ok) setUnlockError('Unlock failed. Use your device biometric or passcode.');
  }

  async function disableLock() {
    await setSettings({ appLockEnabled: false });
    setUnlockError('');
  }

  const showLoading = loading && !settings;
  const showError = !settings && !loading && !!error;
  const showLock = !!settings && !needsOnboarding && enabled && locked;

  return (
    <View style={styles.root}>
      {children}

      {showLoading ? (
        <View style={styles.overlay}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : null}

      {showError ? (
        <View style={styles.overlay}>
          <Card style={styles.card}>
            <SectionTitle>Could not start</SectionTitle>
            <Muted>{error}</Muted>
            <View style={styles.spacer} />
            <Button title="Try again" onPress={() => void refresh()} />
          </Card>
        </View>
      ) : null}

      {showLock ? (
        <View style={styles.overlay}>
          <Card style={styles.card}>
            <SectionTitle>App locked</SectionTitle>
            <Muted>Unlock to view your private health data.</Muted>
            {unlockError ? <Muted style={styles.error}>{unlockError}</Muted> : null}
            <View style={styles.spacer} />
            <Button title="Unlock" onPress={() => void unlock()} />
            <View style={styles.smallSpacer} />
            <Button title="Disable app lock" variant="ghost" onPress={() => void disableLock()} />
          </Card>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.bg,
  },
  card: { width: '100%', maxWidth: 420 },
  spacer: { height: theme.spacing.lg },
  smallSpacer: { height: theme.spacing.sm },
  error: { color: theme.colors.danger },
});
