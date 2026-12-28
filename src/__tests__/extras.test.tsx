import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';

import { addTransaction, saveSettings } from '@/lib/store';

const mockFiles = new Map<string, string>();

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache', document: 'file:///documents' },
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    async write(text: string) {
      mockFiles.set(this.uri, text);
    }
    async copy(to: { uri: string }) {
      mockFiles.set(to.uri, this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  },
}));

const storage: Map<string, string> = (globalThis as any).mockStorage;
const settings = () => JSON.parse(storage.get('sinop.settings') ?? '{}');
const openAt = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const toggleReminder = (on: boolean) => fireEvent(screen.getByLabelText('Daily reminder'), 'valueChange', on);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockFiles.clear();
  storage.clear();
  saveSettings({ currency: 'SGD' });
  storage.clear();
  saveSettings({ onboarded: true });
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue({ granted: true } as never);
});

describe('profile photo', () => {
  it('keeps a copy of the chosen picture', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///cache/pick.jpg' }] } as never);
    await openAt('/profile');
    await press('Add photo');
    await waitFor(() => expect(settings().photoUri).toMatch(/^file:\/\/\/documents\/profile-\d+\.jpg$/));
    expect(mockFiles.get(settings().photoUri)).toBe('file:///cache/pick.jpg');
  });

  it('changes nothing when the picker is closed', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null } as never);
    await openAt('/profile');
    await press('Add photo');
    expect(settings().photoUri).toBeUndefined();
  });
});

describe('daily reminder', () => {
  it('schedules one reminder a day when switched on', async () => {
    await openAt('/profile');
    await toggleReminder(true);
    await waitFor(() => expect(settings().remind).toBe(true));
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ type: 'daily', hour: 20, minute: 0 }) })
    );
  });

  it('stays off and says why when permission is refused', async () => {
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue({ granted: false } as never);
    await openAt('/profile');
    await toggleReminder(true);
    await waitFor(() => expect(screen.getByText(/Allow notifications/)).toBeTruthy());
    expect(settings().remind).toBeFalsy();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('cancels the reminder when switched off', async () => {
    saveSettings({ remind: true });
    await openAt('/profile');
    await toggleReminder(false);
    await waitFor(() => expect(settings().remind).toBe(false));
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });
});

describe('export data', () => {
  it('shares a JSON file of everything saved', async () => {
    addTransaction({ kind: 'expense', amountCents: 500, categoryId: 'food', date: '2026-12-28', note: 'Tea' });
    await openAt('/profile');
    await press('Export data');
    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenCalled());
    const [uri] = jest.mocked(Sharing.shareAsync).mock.calls[0];
    const exported = JSON.parse(mockFiles.get(uri)!);
    expect(exported.transactions).toHaveLength(1);
    expect(Object.keys(exported).sort()).toEqual(['accounts', 'automations', 'budgets', 'categories', 'goalEntries', 'goals', 'settings', 'transactions']);
  });
});
