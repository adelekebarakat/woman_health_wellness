import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { DatePickerField } from '@/components/DatePickerField';
import { useData } from '@/features/data/DataContext';
import { upsertCycle, deleteCycleByStartDate } from '@/db/repositories';
import { todayISO } from '@/lib/date';
import { theme } from '@/theme';

export default function LogPeriodScreen() {
  const { cycles, refresh } = useData();
  const latest = cycles[0];
  const [startDate, setStartDate] = useState(latest?.startDate ?? todayISO());
  const [endDate, setEndDate] = useState(latest?.endDate ?? '');
  const [notes, setNotes] = useState(latest?.notes ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!startDate) return setError('Choose a start date.');
    if (endDate && endDate < startDate) return setError('End date cannot be before start date.');
    if (startDate > todayISO()) return setError('Start date cannot be in the future.');
    if (endDate && endDate > todayISO()) return setError('End date cannot be in the future.');
    setSaving(true);
    try {
      await upsertCycle({ startDate, endDate: endDate || null, notes: notes || null });
      await refresh();
      setError('Saved.');
    } catch {
      setError('Could not save this cycle.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    await deleteCycleByStartDate(startDate);
    await refresh();
    setEndDate('');
    setNotes('');
    setError('Cycle removed.');
  }

  function changeStartDate(value: string) {
    setStartDate(value);
    setError('');
    if (endDate && endDate < value) setEndDate('');
  }

  function changeEndDate(value: string) {
    setEndDate(value);
    setError('');
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <SectionTitle>Period details</SectionTitle>
        <DatePickerField label="Start date" value={startDate} onChange={changeStartDate} maxDate={todayISO()} />
        <DatePickerField
          label="End date (optional)"
          value={endDate}
          onChange={changeEndDate}
          minDate={startDate}
          maxDate={todayISO()}
          optional
          onClear={() => setEndDate('')}
        />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        {error ? <Text style={styles.message}>{error}</Text> : null}
        <Button title="Save cycle" onPress={() => void save()} loading={saving} />
        {cycles.some((c) => c.startDate === startDate) ? (
          <View style={styles.spacer}>
            <Button title="Delete this cycle" variant="danger" onPress={() => void remove()} />
          </View>
        ) : null}
      </Card>
      <Text style={styles.disclaimer}>If your period is still ongoing, leave the end date empty.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl },
  message: { color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  spacer: { marginTop: theme.spacing.sm },
  disclaimer: { ...theme.text.small, textAlign: 'center', marginTop: theme.spacing.lg },
});
