import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { DatePickerField } from '@/components/DatePickerField';
import { useData } from '@/features/data/DataContext';
import { deleteDailyLogByDate, getDailyLogByDate, upsertDailyLog } from '@/db/repositories';
import { FLOW_LEVELS, MOODS, SYMPTOMS } from '@/lib/constants';
import { isISODateString, todayISO } from '@/lib/date';
import { FlowLevel } from '@/types';
import { theme } from '@/theme';

export default function LogSymptomsScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const initialDate = params.date && isISODateString(params.date) ? params.date : todayISO();
  const { refresh } = useData();
  const [date, setDate] = useState(initialDate);
  const [flow, setFlow] = useState<FlowLevel>('none');
  const [mood, setMood] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    let active = true;
    getDailyLogByDate(date).then((log) => {
      if (!active) return;
      setFlow(log?.flow ?? 'none');
      setMood(log?.mood ?? null);
      setNotes(log?.notes ?? '');
      setSymptoms(log?.symptoms ?? []);
      setError('');
    });
    return () => { active = false; };
  }, [date]);

  function toggleSymptom(key: string) {
    setSymptoms((prev) => (prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]));
  }

  async function save() {
    if (!date) return setError('Choose a date.');
    if (date > todayISO()) return setError('Date cannot be in the future.');
    setSaving(true);
    try {
      await upsertDailyLog({ date, flow, mood, notes: notes || null, symptoms });
      await refresh();
      setError('Saved.');
    } catch {
      setError('Could not save this log.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    await deleteDailyLogByDate(date);
    await refresh();
    setFlow('none');
    setMood(null);
    setNotes('');
    setSymptoms([]);
    setError('Log removed.');
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <SectionTitle>Daily log</SectionTitle>
        <DatePickerField
          label="Date"
          value={date}
          onChange={(value) => {
            setDate(value);
            setError('');
          }}
          maxDate={todayISO()}
        />

        <Text style={styles.label}>Flow</Text>
        <View style={styles.chipRow}>
          {FLOW_LEVELS.map((f) => (
            <Pressable key={f.key} onPress={() => setFlow(f.key as FlowLevel)} style={[styles.chip, flow === f.key && styles.chipActive]}>
              <Text style={[styles.chipText, flow === f.key && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Symptoms</Text>
        <View style={styles.chipRow}>
          {SYMPTOMS.map((s) => {
            const active = symptoms.includes(s.key);
            return (
              <Pressable key={s.key} onPress={() => toggleSymptom(s.key)} style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Mood</Text>
        <View style={styles.chipRow}>
          {MOODS.map((m) => (
            <Pressable key={m} onPress={() => setMood(mood === m ? null : m)} style={[styles.chip, mood === m && styles.chipActive]}>
              <Text style={[styles.chipText, mood === m && styles.chipTextActive]}>{m}</Text>
            </Pressable>
          ))}
        </View>

        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        {error ? <Text style={styles.message}>{error}</Text> : null}
        <Button title="Save log" onPress={() => void save()} loading={saving} />
        <View style={styles.spacer}>
          <Button title="Delete log" variant="danger" onPress={() => void remove()} />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl },
  label: { fontSize: 14, fontWeight: '600', color: theme.colors.text, marginBottom: 6, marginTop: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  chipActive: { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accent },
  chipText: { fontSize: 13, color: theme.colors.textMuted },
  chipTextActive: { color: theme.colors.accentDark, fontWeight: '600' },
  message: { color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  spacer: { marginTop: theme.spacing.sm },
});
