import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { saveSettings } from '@/lib/store';
import { dismissToast, getToast, showToast } from '@/lib/toast';

const storage: Map<string, string> = (globalThis as any).mockStorage;

const openAt = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  saveSettings({ currency: 'SGD' });
  storage.clear();
  saveSettings({ onboarded: true });
});

afterEach(async () => {
  await act(() => dismissToast());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('toaster', () => {
  it('shows a toast and removes it after six seconds', async () => {
    await openAt('/');
    await act(() => void showToast({ state: 'success', title: 'Saved it', description: 'All good' }));
    expect(screen.getByText('Saved it')).toBeTruthy();
    expect(screen.getByText('All good')).toBeTruthy();
    await wait(5900);
    expect(screen.getByText('Saved it')).toBeTruthy();
    await wait(1000);
    expect(screen.queryByText('Saved it')).toBeNull();
  });
});

describe('screens that show a toast', () => {
  it('confirms a saved expense', async () => {
    await openAt('/add');
    await type('Amount', '12.50');
    await press('Transport');
    await press('Save transport expense');
    expect(getToast()).toEqual(expect.objectContaining({ state: 'success', title: 'Expense added', description: 'S$ 12.50 · Transport' }));
    expect(screen.getByText('Expense added')).toBeTruthy();
  });

  it('shows nothing when the save is rejected', async () => {
    await openAt('/add');
    await press('Save food expense');
    expect(getToast()).toBeNull();
  });

  it('confirms a new category', async () => {
    await openAt('/category');
    await type('Name', 'Pets');
    await press('Save category');
    expect(getToast()).toEqual(expect.objectContaining({ title: 'Category added', description: 'Pets' }));
  });
});
