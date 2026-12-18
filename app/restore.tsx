import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Button, Card, Field, Muted, SectionTitle, Toggle } from '@/components/ui';
import { useData } from '@/features/data/DataContext';
import { getSettings, listCycles } from '@/db/repositories';
import { applyBackup, RestoreMode } from '@/features/backup/apply';
import { decryptBackup } from '@/lib/backup';
import { syncReminders } from '@/features/reminders/reminders';
import { computePrediction } from '@/lib/prediction';
import { theme } from '@/theme';

export default function RestoreScreen() {
  const { refresh, settings, cycles } = useData();
  const [uri, setUri] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<RestoreMode>('overwrite');
  const [applySettings, setApplySettings] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function pickFile() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/octet-stream', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    setUri(result.assets[0].uri);
    setFileName(result.assets[0].name);
    setMessage('');
  }

  async function restore() {
    if (!uri) return setMessage('Choose a .mtbackup file first.');
    if (password.length < 8) return setMessage('Enter the backup password (8+ characters).');
    setBusy(true);
    setMessage('Decrypting and validating backup…');
    try {
      const raw = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
      const payload = await decryptBackup(raw, password);
      setBusy(false);
      setMessage('Backup validated. Review the restore prompt.');

      const apply = async () => {
        setBusy(true);
        setMessage('Applying backup…');
        try {
          await applyBackup(payload, mode, applySettings);
          await refresh();

          const nextSettings = await getSettings();
          const nextCycles = await listCycles();
          await syncReminders(nextSettings, computePrediction(nextCycles, nextSettings));
          setMessage('Restore complete.');
        } catch (e: any) {
          setMessage(e?.message ?? 'Restore failed.');
        } finally {
          setBusy(false);
        }
      };

      const preview = `Backup contains ${payload.cycles.length} cycle(s) and ${payload.dailyLogs.length} daily log(s).`;

      if (mode === 'overwrite') {
        Alert.alert(
          'Overwrite local data?',
          `${preview}\n\nAll current cycles, daily logs, and settings on this device will be replaced by the backup (except app lock setting).`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Overwrite', style: 'destructive', onPress: () => void apply() },
          ]
        );
      } else {
        Alert.alert(
          'Merge backup?',
          `${preview}\n\nImported data wins on conflicts. Local settings are kept unless you opted in to applying backup settings.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Merge', onPress: () => void apply() },
          ]
        );
      }
    } catch (e: any) {
      setMessage(e?.message ?? 'Restore failed.');
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <SectionTitle>Restore backup</SectionTitle>
        <Muted>Select an encrypted .mtbackup file, enter its password, then choose how to apply it.</Muted>
        <Button title={fileName ? `Selected: ${fileName}` : 'Choose backup file'} variant="secondary" onPress={() => void pickFile()} />
        <Field label="Backup password" value={password} onChangeText={setPassword} secureTextEntry />

        <Text style={styles.label}>Restore mode</Text>
        <View style={styles.modeRow}>
          <View style={styles.modeRowButton}>
            <Button
              title="Overwrite"
              variant={mode === 'overwrite' ? 'primary' : 'ghost'}
              onPress={() => setMode('overwrite')}
            />
          </View>
          <View style={styles.modeRowButton}>
            <Button
              title="Merge"
              variant={mode === 'merge' ? 'primary' : 'ghost'}
              onPress={() => setMode('merge')}
            />
          </View>
        </View>
        <Muted>
          {mode === 'overwrite'
            ? 'Replaces all local tracker data with the backup data.'
            : 'Imported data wins on conflicts. Local settings are kept unless you opt in below.'}
        </Muted>

        {mode === 'merge' ? (
          <Toggle
            label="Apply backup settings"
            description="Overwrite local cycle preferences and reminder settings"
            value={applySettings}
            onValueChange={setApplySettings}
          />
        ) : null}

        {message ? <Text style={styles.message}>{message}</Text> : null}
        <Button title="Restore" onPress={() => void restore()} loading={busy} />
      </Card>
      <Text style={styles.warning}>Restoring replaces or merges sensitive health data. Only restore files you trust.</Text>
      {settings?.appLockEnabled ? <Text style={styles.disclaimer}>App lock remains active after restore.</Text> : null}
      {cycles.length > 0 ? <Text style={styles.disclaimer}>Local cycles present: {cycles.length}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  label: { fontSize: 14, fontWeight: '600', color: theme.colors.text, marginTop: 12, marginBottom: 8 },
  modeRow: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: 8 },
  modeRowButton: { flex: 1 },
  message: { color: theme.colors.textMuted, marginTop: theme.spacing.md, marginBottom: theme.spacing.md },
  warning: { ...theme.text.small, color: theme.colors.danger, textAlign: 'center' },
  disclaimer: { ...theme.text.small, textAlign: 'center' },
});
