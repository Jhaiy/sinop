// The desktop app's side of device.ts. It has no daily reminder, so that switch is not shown there.
import * as ImagePicker from 'expo-image-picker';

import { getAllData, saveSettings } from './store';
import { showToast } from './toast';

/** Keeps the picture inside the saved data, because there is no app folder to copy it to. */
export async function choosePhoto(): Promise<void> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true });
    if (result.canceled) return;
    const { base64, mimeType, uri } = result.assets[0];
    saveSettings({ photoUri: base64 ? `data:${mimeType ?? 'image/jpeg'};base64,${base64}` : uri });
    showToast({ state: 'success', title: 'Photo updated' });
  } catch (problem) {
    console.error('[device] photo failed:', (problem as Error).message);
    showToast({ state: 'error', title: 'Photo not saved', description: 'Try another picture.' });
  }
}

export async function setReminder(_on: boolean): Promise<string> {
  return '';
}

/** Downloads everything saved as a JSON file. */
export async function exportData(): Promise<void> {
  const url = URL.createObjectURL(new Blob([JSON.stringify(getAllData(), null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sinop-export.json';
  link.click();
  URL.revokeObjectURL(url);
}
