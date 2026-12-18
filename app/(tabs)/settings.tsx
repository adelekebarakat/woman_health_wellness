import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button, Card, Field, Muted, SectionTitle, Toggle } from '@/components/ui';
import { DatePickerField } from '@/components/DatePickerField';
import { useData } from '@/features/data/DataContext';
import { resetDatabase } from '@/db/client';
import { todayISO } from '@/lib/date';
import { theme } from '@/theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { settings, setSettings, refresh } = useData();
  const [cycleLength, setCycleLength] = useState(String(settings?.avgCycleLength ?? 28));
  const [periodLength, setPeriodLength] = useState(String(settings?.avgPeriodLength ?? 5));
  const [lastPeriod, setLastPeriod] = useState(settings?.lastPeriodStart ?? '');
  const [message, setMessage] = useState('');

  if (!settings) return null;

  async function saveCyclePrefs() {
    const cycle = Number(cycleLength);
    const period = Number(periodLength);
    if (!Number.isInteger(cycle) || cycle < 15 || cycle > 60) return setMessage('Cycle length must be 15–60 days.');
    if (!Number.isInteger(period) || period < 1 || period > 14) return setMessage('Period length must be 1–14 days.');
    if (lastPeriod && lastPeriod > todayISO()) return setMessage('Last period start cannot be in the future.');
    await setSettings({
      avgCycleLength: cycle,
      avgPeriodLength: period,
      lastPeriodStart: lastPeriod || null,
    });
    setMessage('Preferences saved.');
  }

  async function toggleAppLock(value: boolean) {
    if (!value) {
      await setSettings({ appLockEnabled: false });
      return;
    }
    const supported = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!supported || !enrolled) {
      setMessage('Set up Face ID, Touch ID, fingerprint, or a device passcode first.');
      return;
    }
    const auth = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Enable app lock',
      fallbackLabel: 'Use device passcode',
      cancelLabel: 'Cancel',
    });
    if (auth.success) await setSettings({ appLockEnabled: true });
  }

  function confirmDeleteAll() {
    Alert.alert(
      'Delete all data?',
      'This permanently removes all cycles, logs, and settings from this device. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            await resetDatabase();
            await refresh();
            router.replace('/onboarding');
          },
        },
      ]
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={theme.text.title}>Settings</Text>

      <Card>
        <SectionTitle>Cycle preferences</SectionTitle>
        <Field label="Average cycle length (days)" value={cycleLength} onChangeText={setCycleLength} keyboardType="number-pad" />
        <Field label="Average period length (days)" value={periodLength} onChangeText={setPeriodLength} keyboardType="number-pad" />
        <DatePickerField
          label="Last period start (optional)"
          value={lastPeriod}
          onChange={(value) => {
            setLastPeriod(value);
            setMessage('');
          }}
          maxDate={todayISO()}
          optional
          onClear={() => {
            setLastPeriod('');
            setMessage('');
          }}
        />
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <Button title="Save preferences" onPress={() => void saveCyclePrefs()} />
      </Card>

      <Card>
        <SectionTitle>Reminders</SectionTitle>
        <Muted>Period reminders and a daily log reminder.</Muted>
        <Button title="Configure reminders" variant="secondary" onPress={() => router.push('/reminders')} />
      </Card>

      <Card>
        <SectionTitle>Privacy & security</SectionTitle>
        <Toggle
          label="App lock"
          description="Require your device biometric or passcode to open the app"
          value={settings.appLockEnabled}
          onValueChange={(v) => void toggleAppLock(v)}
        />
        <Toggle
          label="Lock when app is backgrounded"
          description="Require unlock each time you return to the app"
          value={settings.lockOnBackground}
          onValueChange={(v) => void setSettings({ lockOnBackground: v })}
        />
      </Card>

      <Card>
        <SectionTitle>Backup & restore</SectionTitle>
        <Muted>Create an encrypted .mtbackup file or restore one on a new phone.</Muted>
        <View style={styles.buttonGap}>
          <Button title="Export encrypted backup" variant="secondary" onPress={() => router.push('/backup')} />
        </View>
        <View style={styles.buttonGap}>
          <Button title="Restore from .mtbackup" variant="secondary" onPress={() => router.push('/restore')} />
        </View>
      </Card>

      <Card>
        <SectionTitle>Data</SectionTitle>
        <Button title="Delete all data" variant="danger" onPress={confirmDeleteAll} />
      </Card>

      <Text style={styles.disclaimer}>Cycle Tracker stores data only on this device. Predictions are estimates, not medical advice or contraception guidance.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  message: { color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  buttonGap: { marginTop: theme.spacing.sm },
  disclaimer: { ...theme.text.small, textAlign: 'center', lineHeight: 18 },
});
