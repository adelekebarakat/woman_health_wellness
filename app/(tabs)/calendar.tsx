import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { Card, Muted, SectionTitle } from '@/components/ui';
import { useData } from '@/features/data/DataContext';
import { isISODateString, parseISODate, toISODate } from '@/lib/date';
import { computePrediction, isDateInRange } from '@/lib/prediction';
import { theme } from '@/theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarScreen() {
  const { settings, cycles, logs } = useData();
  const router = useRouter();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const prediction = useMemo(() => (settings ? computePrediction(cycles, settings) : null), [cycles, settings]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month));
    const end = endOfMonth(month);
    const gridEnd = new Date(end);
    while (gridEnd.getDay() !== 6) gridEnd.setDate(gridEnd.getDate() + 1);
    return eachDayOfInterval({ start, end: gridEnd });
  }, [month]);

  if (!settings || !prediction) return null;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => setMonth(subMonths(month, 1))} style={styles.navButton}>
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.monthTitle}>{format(month, 'MMMM yyyy')}</Text>
        <Pressable onPress={() => setMonth(addMonths(month, 1))} style={styles.navButton}>
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>

      <Card>
        <View style={styles.weekRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={styles.weekDay}>{d}</Text>
          ))}
        </View>
        <View style={styles.grid}>
          {days.map((date) => {
            const iso = toISODate(date);
            const isLoggedPeriod = logs.some((l) => l.date === iso && l.flow !== 'none');
            const hasSymptoms = logs.some((l) => l.date === iso && (l.symptoms.length > 0 || l.mood));
            const inPredicted = isDateInRange(iso, prediction.nextPeriodStart, prediction.nextPeriodEnd);
            const inFertile = isDateInRange(iso, prediction.fertileWindowStart, prediction.fertileWindowEnd);
            const inCycle = cycles.some((c) => {
              if (!isISODateString(iso)) return false;
              const end = c.endDate ?? c.startDate;
              return iso >= c.startDate && iso <= end;
            });
            const isToday = isSameDay(date, new Date());
            const dim = !isSameMonth(date, month);

            return (
              <Pressable
                key={iso}
                onPress={() => router.push({ pathname: '/log-symptoms', params: { date: iso } })}
                style={[
                  styles.day,
                  dim && styles.dim,
                  (isLoggedPeriod || inCycle) && styles.periodDay,
                  inPredicted && styles.predictedDay,
                  inFertile && !inPredicted && styles.fertileDay,
                  isToday && styles.today,
                ]}
              >
                <Text style={[styles.dayText, (isLoggedPeriod || inCycle || inPredicted) && styles.dayTextActive]}>
                  {format(date, 'd')}
                </Text>
                {hasSymptoms ? <View style={styles.dot} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <SectionTitle>Legend</SectionTitle>
        <View style={styles.legendRow}><View style={[styles.swatch, styles.periodDay]} /><Muted>Logged period</Muted></View>
        <View style={styles.legendRow}><View style={[styles.swatch, styles.predictedDay]} /><Muted>Predicted period</Muted></View>
        <View style={styles.legendRow}><View style={[styles.swatch, styles.fertileDay]} /><Muted>Estimated fertile window</Muted></View>
        <View style={styles.legendRow}><View style={[styles.swatch, styles.today]} /><Muted>Today</Muted></View>
        <Text style={styles.tip}>Tap a date to log or edit symptoms.</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.text },
  navButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border },
  navText: { fontSize: 26, color: theme.colors.text },
  weekRow: { flexDirection: 'row', marginBottom: 8 },
  weekDay: { flex: 1, textAlign: 'center', fontSize: 12, color: theme.colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, marginVertical: 1 },
  dim: { opacity: 0.35 },
  periodDay: { backgroundColor: theme.colors.periodSoft },
  predictedDay: { backgroundColor: theme.colors.accentSoft, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.accent },
  fertileDay: { backgroundColor: theme.colors.fertileSoft },
  today: { borderWidth: 2, borderColor: theme.colors.todayRing },
  dayText: { fontSize: 15, color: theme.colors.text },
  dayTextActive: { fontWeight: '700', color: theme.colors.accentDark },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: theme.colors.accentDark, position: 'absolute', bottom: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  swatch: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: theme.colors.border },
  tip: { ...theme.text.small, marginTop: 8 },
});
