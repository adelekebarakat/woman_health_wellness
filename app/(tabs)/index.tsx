import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Muted, SectionTitle } from '@/components/ui';
import { useData } from '@/features/data/DataContext';
import { formatDisplayDate, formatMonthDay } from '@/lib/date';
import { computePrediction, isDateInRange } from '@/lib/prediction';
import { theme } from '@/theme';

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {note ? <Text style={theme.text.small}>{note}</Text> : null}
    </View>
  );
}

export default function HomeScreen() {
  const { settings, cycles, logs } = useData();
  const router = useRouter();

  if (!settings) return null;
  const prediction = computePrediction(cycles, settings);
  const today = new Date().toISOString().slice(0, 10);
  const todaysLog = logs.find((l) => l.date === today);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={theme.text.title}>Your cycle</Text>
      <Muted>{prediction.currentCycleDay ? `Day ${prediction.currentCycleDay} of your cycle` : 'Log a period start to begin'}</Muted>

      <Card>
        <SectionTitle>Next period</SectionTitle>
        <Text style={styles.bigDate}>{prediction.nextPeriodStart ? formatDisplayDate(prediction.nextPeriodStart) : 'Not available yet'}</Text>
        {prediction.nextPeriodStart && prediction.nextPeriodEnd ? (
          <Muted>
            Estimated window: {formatMonthDay(prediction.nextPeriodStart)} – {formatMonthDay(prediction.nextPeriodEnd)}
          </Muted>
        ) : null}
        {prediction.basedOn === 'history' ? <Text style={styles.badge}>Based on your logged cycles</Text> : null}
      </Card>

      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Stat label="Cycle length" value={`${prediction.averageCycleLength} days`} />
        </Card>
        <Card style={styles.statCard}>
          <Stat label="Period length" value={`${prediction.averagePeriodLength} days`} />
        </Card>
      </View>

      <Card>
        <SectionTitle>Fertile window (estimate)</SectionTitle>
        <Stat
          label="Ovulation"
          value={prediction.ovulationDate ? formatDisplayDate(prediction.ovulationDate) : '—'}
        />
        <View style={styles.divider} />
        <Stat
          label="Window"
          value={
            prediction.fertileWindowStart && prediction.fertileWindowEnd
              ? `${formatMonthDay(prediction.fertileWindowStart)} – ${formatMonthDay(prediction.fertileWindowEnd)}`
              : '—'
          }
        />
        {isDateInRange(today, prediction.fertileWindowStart, prediction.fertileWindowEnd) ? (
          <Text style={styles.highlight}>Today is within the estimated fertile window.</Text>
        ) : null}
      </Card>

      <View style={styles.actions}>
        <Pressable style={styles.action} onPress={() => router.push('/log-period')}>
          <Text style={styles.actionText}>Log period</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => router.push('/log-symptoms')}>
          <Text style={styles.actionText}>{todaysLog ? 'Edit today’s symptoms' : 'Log symptoms'}</Text>
        </Pressable>
      </View>

      <Text style={styles.disclaimer}>Estimates only. Not medical advice or contraception guidance.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  bigDate: { fontSize: 22, fontWeight: '700', color: theme.colors.text, marginBottom: 4 },
  badge: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: theme.colors.accentSoft, color: theme.colors.accentDark, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: theme.spacing.md },
  statCard: { flex: 1 },
  stat: { marginBottom: theme.spacing.sm },
  statLabel: { fontSize: 13, color: theme.colors.textMuted, marginBottom: 2 },
  statValue: { fontSize: 18, fontWeight: '600', color: theme.colors.text },
  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: 8 },
  highlight: { color: theme.colors.accentDark, fontWeight: '600', marginTop: 8 },
  actions: { gap: theme.spacing.sm },
  action: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, padding: 16, borderRadius: theme.radius.md },
  actionText: { fontSize: 16, fontWeight: '600', color: theme.colors.accentDark },
  disclaimer: { ...theme.text.small, textAlign: 'center', marginTop: theme.spacing.sm },
});
