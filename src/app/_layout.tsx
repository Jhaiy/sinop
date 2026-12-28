import '../global.css';

import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from '@expo-google-fonts/geist';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Uniwind } from 'uniwind';

import { ThemeTransition } from '@/components/theme-transition';
import { Toaster } from '@/components/toaster';
import { Tour } from '@/components/tour';
import { TourGuideProvider } from '@wrack/react-native-tour-guide';
import { addDuePayments } from '@/lib/automations';
import { writeBackup } from '@/lib/backup';
import { syncPaydayNotifications } from '@/lib/paydays';
import { useSavedData } from '@/lib/store';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const data = useSavedData();
  const { theme, onboarded } = data.settings;
  // Nothing is drawn until Geist is ready: Android clips text it measured with the fallback font.
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => Uniwind.setTheme(theme), [theme]);

  // On opening the app, and each time it comes back to the front.
  useEffect(() => {
    if (!onboarded) return;
    addDuePayments();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') addDuePayments();
    });
    return () => subscription.remove();
  }, [onboarded]);

  // Keeps the payday notifications in step with the automations.
  const { automations, categories } = data;
  const { currency } = data.settings;
  useEffect(() => {
    if (onboarded) void syncPaydayNotifications();
  }, [onboarded, automations, categories, currency]);

  // Copies each change to the backup folder, a moment after the last one.
  useEffect(() => {
    if (!onboarded) return;
    const timer = setTimeout(() => void writeBackup(), 500);
    return () => clearTimeout(timer);
  }, [data, onboarded]);

  const base = theme === 'dark' ? DarkTheme : DefaultTheme;
  const background = theme === 'dark' ? '#000000' : '#ffffff';

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, background } }}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        <TourGuideProvider>
          <ThemeTransition>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Protected guard={onboarded}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="add" />
                <Stack.Screen name="category" />
                <Stack.Screen name="categories" />
                <Stack.Screen name="amount" />
                <Stack.Screen name="budget" />
                <Stack.Screen name="goal" />
                <Stack.Screen name="currency" />
                <Stack.Screen name="automations" />
                <Stack.Screen name="automation" />
                <Stack.Screen name="accounts" />
                <Stack.Screen name="account" />
              </Stack.Protected>
              <Stack.Protected guard={!onboarded}>
                <Stack.Screen name="onboarding" />
              </Stack.Protected>
            </Stack>
            <Tour />
            <Toaster />
          </ThemeTransition>
        </TourGuideProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
