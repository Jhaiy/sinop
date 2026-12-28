import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { connectBackupFolder, writeBackup } from '@/lib/backup';
import { addTransaction, getSettings, getTransactions, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;

// A folder on the phone that outlives the app.
const mockFolder = new Map<string, string>();
const mockPick = jest.fn();
jest.mock('expo-file-system', () => {
  class File {
    name: string;
    constructor(name: string) {
      this.name = name;
    }
    write = async (text: string) => void mockFolder.set(this.name, text);
    text = async () => mockFolder.get(this.name)!;
    delete = () => void mockFolder.delete(this.name);
  }
  class Directory {
    static pickDirectoryAsync = async (): Promise<Directory> => new Directory((await mockPick()).uri);
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    list = () => [...mockFolder.keys()].map((name) => new File(name));
    createFile = (name: string) => new File(name);
  }
  return { File, Directory, Paths: {} };
});

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  storage.clear();
  mockFolder.clear();
  mockPick.mockReset().mockResolvedValue({ uri: 'content://backups' });
});

afterEach(() => jest.restoreAllMocks());

const lunch = () => addTransaction({ kind: 'expense', amountCents: 500, categoryId: 'food', date: '2026-12-28', note: 'Lunch' });

/** What uninstalling does: the app's own storage goes, the folder stays. */
const reinstall = () => {
  storage.clear();
  // Makes the store forget what it had read, as a freshly started app would.
  saveSettings({});
};

it('brings everything back after a reinstall', async () => {
  saveSettings({ onboarded: true, name: 'Alex' });
  lunch();
  expect(await connectBackupFolder()).toBe('saved');
  reinstall();
  expect(await connectBackupFolder()).toBe('restored');
  expect(getSettings()).toMatchObject({ name: 'Alex', onboarded: true, backupDir: 'content://backups' });
  expect(getTransactions()).toHaveLength(1);
});

it('keeps only the two newest copies from this install', async () => {
  lunch();
  await connectBackupFolder();
  await writeBackup();
  await writeBackup();
  await writeBackup();
  expect(mockFolder.size).toBe(2);
});

it('does not remove an earlier install’s copy when this one already has data', async () => {
  lunch();
  await connectBackupFolder();
  const [old] = mockFolder.keys();
  reinstall();
  lunch();
  expect(await connectBackupFolder()).toBe('saved');
  await writeBackup();
  await writeBackup();
  expect(mockFolder.has(old)).toBe(true);
});

it('falls back to an older copy when the newest is damaged', async () => {
  lunch();
  await connectBackupFolder();
  mockFolder.set('sinop-1-9999999999999.json', '{ "settings":');
  reinstall();
  expect(await connectBackupFolder()).toBe('restored');
  expect(getTransactions()).toHaveLength(1);
});

it('does nothing when the folder picker is closed', async () => {
  mockPick.mockRejectedValue(new Error('cancelled'));
  expect(await connectBackupFolder()).toBe('cancelled');
  expect(getSettings().backupDir).toBeUndefined();
});

it('saves changes to the folder by itself', async () => {
  saveSettings({ onboarded: true });
  await connectBackupFolder();
  await renderRouter('./src/app', { initialUrl: '/' });
  lunch();
  await waitFor(() => expect([...mockFolder.values()].some((text) => text.includes('Lunch'))).toBe(true));
});

it('restores from the welcome screen', async () => {
  saveSettings({ onboarded: true, name: 'Alex' });
  await connectBackupFolder();
  reinstall();
  await renderRouter('./src/app', { initialUrl: '/' });
  await fireEvent.press(screen.getByText('Restore my data'));
  await waitFor(() => expect(screen.getByText('Welcome Alex')).toBeTruthy());
});
