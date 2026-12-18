import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { DatePickerField } from '@/components/DatePickerField';
import { useData } from '@/features/data/DataContext';
import { todayISO } from '@/lib/date';
import { theme } from '@/theme';

export default function OnboardingScreen() {
  const router = useRouter();
  const { setSettings } = useData();
  const [lastPeriod, setLastPeriod] = useState(todayISO());
  const [cycleLength, setCycleLength] = useState('28');
  const [periodLength, setPeriodLength] = useState('5');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function finish() {
    if (!lastPeriod) return setError('Choose your last period start date.');
    if (lastPeriod > todayISO()) return setError('Last period start cannot be in the future.');
    const cycle = Number(cycleLength);
    const period = Number(periodLength);
    if (!Number.isInteger(cycle) || cycle < 15 || cycle > 60) return setError('Cycle length must be between 15 and 60 days.');
    if (!Number.isInteger(period) || period < 1 || period > 14) return setError('Period length must be between 1 and 14 days.');
    setSaving(true);
    try {
      await setSettings({
        onboardingCompleted: true,
        lastPeriodStart: lastPeriod,
        avgCycleLength: cycle,
        avgPeriodLength: period,
      });
      router.replace('/(tabs)');
    } catch {
      setError('Could not save your settings. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={theme.text.title}>Welcome</Text>
      <Text style={styles.subtitle}>Set a few basics to get started. You can change these later in Settings.</Text>

      <Card>
        <SectionTitle>Your cycle</SectionTitle>
        <DatePickerField
          label="Last period start"
          value={lastPeriod}
          onChange={(value) => {
            setLastPeriod(value);
            setError('');
          }}
          maxDate={todayISO()}
        />
        <Field label="Average cycle length (days)" value={cycleLength} onChangeText={setCycleLength} keyboardType="number-pad" />
        <Field label="Average period length (days)" value={periodLength} onChangeText={setPeriodLength} keyboardType="number-pad" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.spacer} />
        <Button title="Start tracking" onPress={() => void finish()} loading={saving} />
      </Card>

      <Text style={styles.disclaimer}>Predictions are estimates, not medical advice.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, paddingTop: 40, gap: theme.spacing.lg },
  subtitle: { ...theme.text.body, color: theme.colors.textMuted },
  error: { color: theme.colors.danger, marginTop: theme.spacing.sm },
  spacer: { height: theme.spacing.sm },
  disclaimer: { ...theme.text.small, textAlign: 'center' },
});
