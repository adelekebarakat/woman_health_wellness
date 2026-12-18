import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Field, Muted, SectionTitle, Toggle } from '@/components/ui';
import { useData } from '@/features/data/DataContext';
import { requestNotificationPermission, syncReminders } from '@/features/reminders/reminders';
import { computePrediction } from '@/lib/prediction';
import { theme } from '@/theme';

export default function RemindersScreen() {
  const { settings, cycles, setSettings } = useData();
  const [daysBefore, setDaysBefore] = useState(String(settings?.periodReminderDaysBefore ?? 2));
  const [dailyEnabled, setDailyEnabled] = useState(!!settings?.dailyLogReminderEnabled);
  const [dailyTime, setDailyTime] = useState(settings?.dailyLogReminderTime ?? '20:00');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setDaysBefore(String(settings.periodReminderDaysBefore));
      setDailyEnabled(!!settings.dailyLogReminderEnabled);
      setDailyTime(settings.dailyLogReminderTime ?? '20:00');
    }
  }, [settings]);

  if (!settings) return null;

  async function save() {
    const days = Number(daysBefore);
    if (!Number.isInteger(days) || days < 0 || days > 10) return setMessage('Days before must be 0–10.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(dailyTime)) return setMessage('Time must use HH:mm (24-hour).');

    setSaving(true);
    try {
      const granted = await requestNotificationPermission();
      if (!granted) {
        setMessage('Notifications are disabled. Enable them in your device settings.');
        return;
      }
      const next = await setSettings({
        remindersEnabled: true,
        periodReminderDaysBefore: days,
        dailyLogReminderEnabled: dailyEnabled,
        dailyLogReminderTime: dailyEnabled ? dailyTime : null,
      });
      await syncReminders(next, computePrediction(cycles, next));
      setMessage('Reminders saved.');
    } catch {
      setMessage('Could not save reminders.');
    } finally {
      setSaving(false);
    }
  }

  async function turnOff() {
    const next = await setSettings({ remindersEnabled: false, dailyLogReminderEnabled: false });
    await syncReminders(next, computePrediction(cycles, next));
    setMessage('Reminders turned off.');
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <SectionTitle>Period reminder</SectionTitle>
        <Muted>Get notified a few days before your estimated period.</Muted>
        <Field label="Days before period start" value={daysBefore} onChangeText={setDaysBefore} keyboardType="number-pad" />
      </Card>

      <Card>
        <SectionTitle>Daily log reminder</SectionTitle>
        <Toggle label="Remind me daily" value={dailyEnabled} onValueChange={setDailyEnabled} />
        {dailyEnabled ? (
          <Field label="Reminder time (HH:mm, 24-hour)" value={dailyTime} onChangeText={setDailyTime} placeholder="20:00" />
        ) : null}
      </Card>

      {message ? <Text style={styles.message}>{message}</Text> : null}
      <View style={styles.actions}>
        <Button title="Save reminders" onPress={() => void save()} loading={saving} />
        <Button title="Turn off reminders" variant="ghost" onPress={() => void turnOff()} />
      </View>
      <Text style={styles.disclaimer}>Notifications are scheduled locally on this device.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  message: { color: theme.colors.textMuted },
  actions: { gap: theme.spacing.sm },
  disclaimer: { ...theme.text.small, textAlign: 'center' },
});
