// A copy of the data in a folder the user picks. Android deletes an app's own storage when it is
// uninstalled; files in that folder stay, so a fresh install can read them back.
import { Directory, File } from 'expo-file-system';

import { getAllData, getSettings, isEmpty, restoreData, saveSettings, type SavedData } from './store';

/** `sinop-<install>-<time>.json`. Each install only ever deletes its own files. */
const NAME = /^sinop-(\d+)-(\d+)\.json$/;
const KEPT = 2;

export type ConnectResult = 'restored' | 'saved' | 'cancelled' | 'failed';

/** The backup files in the folder, newest first. */
function backups(folder: Directory): { file: File; install: string; time: number }[] {
  return folder
    .list()
    .flatMap((file) => {
      const match = file instanceof File ? NAME.exec(file.name) : null;
      return match ? [{ file: file as File, install: match[1], time: Number(match[2]) }] : [];
    })
    .sort((a, b) => b.time - a.time);
}

let lastTime = 0;
let queue: Promise<unknown> = Promise.resolve();

async function write(): Promise<void> {
  const { backupDir, backupId } = getSettings();
  if (!backupDir || !backupId) return;
  const folder = new Directory(backupDir);
  const data = getAllData();
  // The photo and the folder permission belong to this install, so they are left out.
  const settings = { ...data.settings, photoUri: undefined, backupDir: undefined, backupId: undefined };
  lastTime = Math.max(Date.now(), lastTime + 1);
  // Always a new file: overwriting in place can leave a damaged one if the app is closed midway.
  await folder.createFile(`sinop-${backupId}-${lastTime}.json`, 'application/json').write(JSON.stringify({ ...data, settings }));
  backups(folder)
    .filter((b) => b.install === backupId)
    .slice(KEPT)
    .forEach((b) => b.file.delete());
  console.log('[backup] saved a copy');
}

/** Writes a copy to the chosen folder, if there is one. Writes run one after another. */
export function writeBackup(): Promise<boolean> {
  const done = queue.then(write).then(
    () => true,
    (problem: Error) => {
      console.error('[backup] could not save a copy:', problem.message);
      return false;
    }
  );
  queue = done;
  return done;
}

/** The newest copy that can still be read. */
async function readNewest(folder: Directory): Promise<SavedData | null> {
  for (const { file } of backups(folder)) {
    try {
      const data = JSON.parse(await file.text());
      if (looksValid(data)) return data;
    } catch {
      // Damaged; try the one before.
    }
    console.error('[backup] skipped a copy that could not be read');
  }
  return null;
}

/** The folder is one anyone can edit, so check the shape before using what is in it. */
function looksValid(data: unknown): data is SavedData {
  const record = (value: unknown) => typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!record(data)) return false;
  const all = data as Record<string, unknown>;
  const lists = ['categories', 'transactions', 'goals', 'goalEntries', 'budgets', 'automations'];
  const list = (key: string) => Array.isArray(all[key]) && (all[key] as unknown[]).every(record);
  // Older copies have no accounts.
  return record(all.settings) && lists.every(list) && (all.accounts === undefined || list('accounts'));
}

/**
 * Asks for the folder to back up to. On a fresh install that folder's newest copy is restored first;
 * otherwise the current data is saved there.
 */
export async function connectBackupFolder(): Promise<ConnectResult> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (problem) {
    // Closing the picker also lands here.
    console.log('[backup] no folder chosen:', (problem as Error).message);
    return 'cancelled';
  }
  try {
    const found = isEmpty() ? await readNewest(folder) : null;
    if (found) restoreData(found);
    // Random digits too, so two installs cannot end up sharing a name.
    saveSettings({ backupDir: folder.uri, backupId: `${Date.now()}${Math.floor(Math.random() * 1e6)}` });
    if (found) return 'restored';
    return (await writeBackup()) ? 'saved' : 'failed';
  } catch (problem) {
    console.error('[backup] could not use the folder:', (problem as Error).message);
    return 'failed';
  }
}
