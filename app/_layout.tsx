import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataProvider } from '@/features/data/DataContext';
import { AppGate } from '@/features/lock/AppGate';
import { theme } from '@/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DataProvider>
        <StatusBar style="dark" />
        <AppGate>
          <Stack
          screenOptions={{
            headerStyle: { backgroundColor: theme.colors.bg },
            headerTintColor: theme.colors.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: theme.colors.bg },
          }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="log-period" options={{ title: 'Log period', presentation: 'modal' }} />
            <Stack.Screen name="log-symptoms" options={{ title: 'Log symptoms', presentation: 'modal' }} />
            <Stack.Screen name="reminders" options={{ title: 'Reminders' }} />
            <Stack.Screen name="backup" options={{ title: 'Export backup' }} />
            <Stack.Screen name="restore" options={{ title: 'Restore backup' }} />
          </Stack>
        </AppGate>
      </DataProvider>
    </SafeAreaProvider>
  );
}
