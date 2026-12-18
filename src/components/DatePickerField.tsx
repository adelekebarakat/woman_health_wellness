import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { isISODateString, parseISODate, toISODate } from '@/lib/date';
import { theme } from '@/theme';

type Props = {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  maxDate?: string;
  minDate?: string;
  optional?: boolean;
  onClear?: () => void;
};

export function DatePickerField({
  label,
  value,
  onChange,
  maxDate,
  minDate,
  optional,
  onClear,
}: Props) {
  const [visible, setVisible] = useState(false);
  const date = value && isISODateString(value) ? parseISODate(value) : new Date();
  const maximum = maxDate && isISODateString(maxDate) ? parseISODate(maxDate) : undefined;
  const minimum = minDate && isISODateString(minDate) ? parseISODate(minDate) : undefined;

  function handleValueChange(_event: DateTimePickerChangeEvent, selected: Date) {
    onChange(toISODate(selected));
    if (Platform.OS === 'android') setVisible(false);
  }

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        style={styles.input}
        onPress={() => setVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || 'not set'}`}
      >
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {value || (optional ? 'Not set (optional)' : 'Select date')}
        </Text>
      </Pressable>
      {optional && value ? (
        <Pressable onPress={onClear}>
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
      ) : null}
      {visible ? (
        <View>
          <DateTimePicker
            value={date}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onValueChange={handleValueChange}
            onDismiss={() => setVisible(false)}
            onNeutralButtonPress={() => setVisible(false)}
            maximumDate={maximum}
            minimumDate={minimum}
          />
          {Platform.OS === 'ios' ? (
            <Pressable style={styles.done} onPress={() => setVisible(false)}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldWrap: { marginBottom: theme.spacing.md },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: theme.colors.text, marginBottom: 6 },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  inputText: { fontSize: 16, color: theme.colors.text },
  placeholder: { color: theme.colors.textMuted },
  clear: { color: theme.colors.accentDark, fontSize: 13, marginTop: 6, alignSelf: 'flex-start' },
  done: { alignSelf: 'flex-end', paddingVertical: 6, paddingHorizontal: 10 },
  doneText: { color: theme.colors.accentDark, fontWeight: '600' },
});
