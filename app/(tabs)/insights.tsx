import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Muted, SectionTitle } from '@/components/ui';
import { useData } from '@/features/data/DataContext';
import { diffDays } from '@/lib/date';
import { theme } from '@/theme';

function Bars({ data, color }: { data: Array<{ label: string; value: number }>; color: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={styles.bars}>
      {data.map((d) => (
        <View key={d.label} style={styles.barColumn}>
          <View style={[styles.bar, { height: Math.max(4, (d.value / max) * 110), backgroundColor: color }]} />
          <Text style={styles.barValue}>{d.value}</Text>
          <Text style={styles.barLabel}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function InsightsScreen() {
  const { cycles, logs } = useData();
  const [range, setRange] = useState<30 | 90 | 180>(90);

  const cycleLengths = useMemo(() => {
    const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
    const values: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const len = diffDays(sorted[i - 1].startDate, sorted[i].startDate);
      if (len >= 15 && len <= 60) values.push(len);
    }
    return values.slice(-8).map((v, i) => ({ label: `C${i + 1}`, value: v }));
  }, [cycles]);

  const symptomCounts = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - range);
    const cutoffISO = cutoff.toISOString().slice(0, 10);
    const counts: Record<string, number> = {};
    for (const log of logs) {
      if (log.date < cutoffISO) continue;
      for (const symptom of log.symptoms) counts[symptom] = (counts[symptom] ?? 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value }));
  }, [logs, range]);

  const moodCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const log of logs) {
      if (!log.mood) continue;
      counts[log.mood] = (counts[log.mood] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value }));
  }, [logs]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={theme.text.title}>Insights</Text>
      <Muted>Patterns from your local logs.</Muted>

      <Card>
        <SectionTitle>Cycle length trend</SectionTitle>
        {cycleLengths.length ? (
          <Bars data={cycleLengths} color={theme.colors.accent} />
        ) : (
          <Text style={styles.empty}>Log at least two period starts to see a trend.</Text>
        )}
      </Card>

      <Card>
        <SectionTitle>Symptom frequency</SectionTitle>
        <View style={styles.rangeRow}>
          {([30, 90, 180] as const).map((r) => (
            <Text
              key={r}
              onPress={() => setRange(r)}
              style={[styles.rangePill, range === r && styles.rangePillActive]}
            >
              {r}d
            </Text>
          ))}
        </View>
        {symptomCounts.length ? (
          <Bars data={symptomCounts} color={theme.colors.fertile} />
        ) : (
          <Text style={styles.empty}>No symptoms logged in this range.</Text>
        )}
      </Card>

      <Card>
        <SectionTitle>Mood summary</SectionTitle>
        {moodCounts.length ? (
          <Bars data={moodCounts} color={theme.colors.accentDark} />
        ) : (
          <Text style={styles.empty}>Log your mood to see a summary.</Text>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  empty: { ...theme.text.muted, paddingVertical: 20, textAlign: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, minHeight: 150, paddingTop: 8 },
  barColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '80%', borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  barValue: { fontSize: 11, color: theme.colors.textMuted, marginTop: 4 },
  barLabel: { fontSize: 10, color: theme.colors.textMuted, marginTop: 2, textAlign: 'center' },
  rangeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  rangePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.border, color: theme.colors.textMuted, fontSize: 13 },
  rangePillActive: { backgroundColor: theme.colors.accentSoft, color: theme.colors.accentDark, borderColor: theme.colors.accentSoft },
});
