// Colours for native props that cannot take a class name (icons, carets, switches, charts).
// Trimmed from AniUI's theme-provider. Keep in step with src/global.css.
import { useColorScheme } from 'react-native';

const THEME_COLORS = {
  light: { background: '#ffffff', foreground: '#18181b', card: '#ffffff', primary: '#18181b', primaryForeground: '#ffffff', secondary: '#f4f4f5', muted: '#f4f4f5', mutedForeground: '#52525b', accent: '#52525b', destructive: '#b91c1c', border: '#e4e4e7', green: '#16a34a', chart1: '#14532d', chart2: '#16a34a', chart3: '#4ade80', chart4: '#bbf7d0', chartLine: '#22c55e' },
  dark: { background: '#000000', foreground: '#f5f5f5', card: '#111111', primary: '#f4f4f5', primaryForeground: '#09090b', secondary: '#141414', muted: '#141414', mutedForeground: '#a8a8a8', accent: '#a1a1aa', destructive: '#f87171', border: '#2e2e2e', green: '#22c55e', chart1: '#bbf7d0', chart2: '#4ade80', chart3: '#16a34a', chart4: '#14532d', chartLine: '#16a34a' },
} as const;

export function useThemeColors() {
  return useColorScheme() === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light;
}
