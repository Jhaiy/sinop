// The web has no picture of the screen to take, so the theme changes at once.
import type { ReactNode } from 'react';

import { saveSettings, type Settings } from '@/lib/store';

export function switchTheme(theme: Settings['theme'], _x?: number, _y?: number) {
  saveSettings({ theme });
}

export function ThemeTransition({ children }: { children: ReactNode }) {
  return children;
}
