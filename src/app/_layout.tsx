import '../global.css';

import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from '@expo-google-fonts/geist';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Uniwind } from 'uniwind';

import { Toaster } from '@/components/toaster';
import { useSavedData } from '@/lib/store';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { theme, onboarded } = useSavedData().settings;
  // Nothing is drawn until Geist is ready: Android clips text it measured with the fallback font.
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => Uniwind.setTheme(theme), [theme]);

  const base = theme === 'dark' ? DarkTheme : DefaultTheme;
  const background = theme === 'dark' ? '#000000' : '#ffffff';

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={{ ...base, colors: { ...base.colors, background } }}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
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
          </Stack.Protected>
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
        </Stack>
        <Toaster />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
