import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { toDateKey } from '@/lib/finance';
import { setAmountsShown } from '@/lib/privacy';
import { addTransaction, saveAccount, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const openAt = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const card = { type: 'card' as const, name: 'Everyday', last4: '1234', holder: 'Alex', network: 'Visa', shade: 0 };

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  setAmountsShown(false);
  storage.clear();
  saveSettings({ onboarded: true, currency: 'SGD' });
  const { id } = saveAccount(card, 100000);
  addTransaction({ kind: 'income', categoryId: 'salary', amountCents: 5000, date: toDateKey(new Date()), note: '', accountId: id });
});

it('hides the Home amounts until the eye is pressed', async () => {
  await openAt('/');
  for (const id of ['balance', 'month-income', 'month-expenses']) expect(screen.getByTestId(id)).toHaveTextContent('S$ ••••••');
  expect(screen.queryByText('+ S$ 50')).toBeNull();

  await fireEvent.press(screen.getByLabelText('Show amounts'));
  expect(screen.getByTestId('balance')).toHaveTextContent('S$ 1,050');
  expect(screen.getByTestId('month-income')).toHaveTextContent('S$ 50');
  expect(screen.getByText('+ S$ 50')).toBeTruthy();

  await fireEvent.press(screen.getByLabelText('Hide amounts'));
  expect(screen.getByTestId('balance')).toHaveTextContent('S$ ••••••');
});

it('covers the balances and card digits on Accounts', async () => {
  await openAt('/accounts');
  expect(screen.getByTestId('total-balance')).toHaveTextContent('S$ ••••••');
  expect(screen.queryByText(/1234/)).toBeNull();

  await fireEvent.press(screen.getByLabelText('Show amounts'));
  expect(screen.getByTestId('total-balance')).toHaveTextContent('S$ 1,050');
  expect(screen.getAllByText(/1234/).length).toBeGreaterThan(0);
});

it('covers the cards offered when adding an entry', async () => {
  await openAt('/add');
  expect(screen.queryByText('S$ 1,050')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Show amounts'));
  expect(screen.getByText('S$ 1,050')).toBeTruthy();
});
