import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Button, Card, Field, SectionTitle } from '@/components/ui';
import { useData } from '@/features/data/DataContext';
import { getAllDataForBackup } from '@/db/repositories';
import { encryptBackup } from '@/lib/backup';
import { theme } from '@/theme';
import { BackupPayload } from '@/types';

export default function BackupScreen() {
  const { settings } = useData();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function createBackup() {
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const data = (await getAllDataForBackup()) as Omit<BackupPayload, 'schemaVersion' | 'exportedAt' | 'app'>;
      const payload: BackupPayload = {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        app: 'menstrual-tracker',
        ...data,
      };
      const envelope = await encryptBackup(payload, password);
      const fileName = `cycle-tracker-backup-${new Date().toISOString().slice(0, 10)}.mtbackup`;
      const path = `${FileSystem.documentDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(path, JSON.stringify(envelope), { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(path, { mimeType: 'application/octet-stream', dialogTitle: 'Save your encrypted backup' });
        setError('Backup created. Save the shared file somewhere safe.');
      } else {
        setError(`Backup saved to ${path}`);
      }
      setPassword('');
      setConfirm('');
    } catch (e: any) {
      setError(e?.message ?? 'Could not create backup.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <SectionTitle>Encrypted backup</SectionTitle>
        <Text style={styles.text}>
          Creates a .mtbackup file containing all cycles, daily logs, and settings. The file is encrypted with your password.
        </Text>
        <Field label="Password (8+ characters)" value={password} onChangeText={setPassword} secureTextEntry />
        <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry />
        {error ? <Text style={styles.message}>{error}</Text> : null}
        <Button title="Create encrypted backup" onPress={() => void createBackup()} loading={busy} />
      </Card>
      <Text style={styles.warning}>Your password cannot be recovered. Store it separately from the backup file.</Text>
      {settings?.appLockEnabled ? <Text style={styles.disclaimer}>App lock is enabled; keep your device unlock method available.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: theme.spacing.xl, gap: theme.spacing.lg, paddingBottom: 40 },
  text: { ...theme.text.body, color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  message: { color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  warning: { ...theme.text.small, color: theme.colors.danger, textAlign: 'center' },
  disclaimer: { ...theme.text.small, textAlign: 'center' },
});
