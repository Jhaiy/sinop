// Colours for native props that cannot take a class name (icons, carets, switches, charts).
// Trimmed from AniUI's theme-provider. Keep in step with src/global.css.
import { useColorScheme } from 'react-native';

const THEME_COLORS = {
  light: { background: '#ffffff', foreground: '#18181b', card: '#ffffff', primary: '#18181b', primaryForeground: '#ffffff', secondary: '#f4f4f5', muted: '#f4f4f5', mutedForeground: '#52525b', accent: '#52525b', border: '#e4e4e7' },
  dark: { background: '#000000', foreground: '#f5f5f5', card: '#161616', primary: '#f4f4f5', primaryForeground: '#09090b', secondary: '#141414', muted: '#141414', mutedForeground: '#a8a8a8', accent: '#a1a1aa', border: '#2e2e2e' },
} as const;

export function useThemeColors() {
  return useColorScheme() === 'dark' ? THEME_COLORS.dark : THEME_COLORS.light;
}
