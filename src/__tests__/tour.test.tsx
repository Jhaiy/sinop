import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { getSettings, saveSettings } from '@/lib/store';

jest.unmock('@/lib/overrides');

const storage: Map<string, string> = (globalThis as any).mockStorage;
/** Past the wait before a walkthrough starts, and the library's wait for a measurement Jest never gives. */
const settle = async () => {
  // In slices: React holds a step's effects, and so its timers, until each act ends.
  for (let i = 0; i < 12; i++) await act(() => jest.advanceTimersByTimeAsync(500));
};
const openAt = async (url: string) => {
  await renderRouter('./src/app', { initialUrl: url });
  await settle();
};
const press = async (label: string) => {
  await fireEvent.press(screen.getByText(label));
  await settle();
};

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  saveSettings({ onboarded: true, name: 'Alex' });
});

afterEach(() => jest.restoreAllMocks());

it('walks through a page once', async () => {
  await openAt('/');
  expect(screen.getByText('1/5')).toBeTruthy();
  expect(screen.getByText('Your balance')).toBeTruthy();
  for (let i = 0; i < 4; i++) await press('Next');
  await press('Done');
  expect(screen.queryByText('Skip tutorial')).toBeNull();
  expect(getSettings().seenTours).toEqual(['/']);
});

it('does not show a page it was already finished on', async () => {
  saveSettings({ seenTours: ['/'] });
  await openAt('/');
  expect(screen.queryByText('Skip tutorial')).toBeNull();
});

it('starts on each new page, with budgets and goals counted apart', async () => {
  saveSettings({ seenTours: ['/'] });
  await openAt('/budgets');
  expect(screen.getByText('Budgets and goals')).toBeTruthy();
  await press('Skip step');
  await press('Next');
  await press('Done');
  await press('Goals');
  expect(screen.getByText('Your savings goals')).toBeTruthy();
  expect(getSettings().seenTours).toEqual(['/', '/budgets']);
});

it('turns every page off when the tutorial is skipped', async () => {
  await openAt('/');
  await press('Skip tutorial');
  expect(screen.queryByText('Skip tutorial')).toBeNull();
  await openAt('/profile');
  expect(screen.queryByText('Skip tutorial')).toBeNull();
});

it('waits for onboarding to finish', async () => {
  saveSettings({ onboarded: false });
  await openAt('/onboarding');
  expect(screen.queryByText('Skip tutorial')).toBeNull();
});

it('does not count a page left part way through', async () => {
  await openAt('/budgets');
  await press('Goals');
  expect(screen.getByText('Your savings goals')).toBeTruthy();
  expect(getSettings().seenTours).toBeUndefined();
});
