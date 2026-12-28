import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { setAmountsShown } from '@/lib/privacy';
import { accountBalance, accountSummary, toDateKey } from '@/lib/finance';
import { addTransaction, getAccounts, getAllData, restoreData, saveAccount, saveSettings } from '@/lib/store';

const storage: Map<string, string> = (globalThis as any).mockStorage;
const saved = (key: string) => JSON.parse(storage.get(`sinop.${key}`) ?? 'null');

const openAt = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const press = (label: string) => fireEvent.press(screen.getByText(label));
const pressLabelled = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

const card = { type: 'card' as const, name: 'Everyday', last4: '1234', holder: 'Alex', network: 'Visa', shade: 0 };
const wallet = { type: 'wallet' as const, name: 'GCash', last4: '', holder: '', network: '', shade: 0 };
const spend = (amountCents: number, accountId: string) =>
  addTransaction({ kind: 'expense', amountCents, categoryId: 'food', date: toDateKey(new Date()), note: '', accountId });
const balanceOf = (id: string) => {
  const data = getAllData();
  return accountBalance(data.accounts.find((a) => a.id === id)!, data.transactions, data.goalEntries);
};

beforeEach(() => {
  setAmountsShown(true);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  storage.clear();
  // A write through the store drops its cached copy of the previous test's data.
  saveSettings({ currency: 'SGD' });
  storage.clear();
  saveSettings({ onboarded: true, name: 'Alex' });
});

afterEach(() => jest.restoreAllMocks());

describe('account balances', () => {
  it('moves with the transactions recorded against the account', () => {
    const { id } = saveAccount(card, 100000);
    spend(1250, id);
    expect(balanceOf(id)).toBe(98750);
  });

  it('stays put when only the name changes, and can be corrected', () => {
    const { id } = saveAccount(card, 100000);
    spend(1000, id);
    saveAccount({ ...card, name: 'Daily' }, undefined, id);
    expect(balanceOf(id)).toBe(99000);
    saveAccount(card, -500, id);
    expect(balanceOf(id)).toBe(-500);
  });

  it('counts the cards and e-wallets', () => {
    saveAccount(card, 0);
    saveAccount({ ...card, name: 'Savings' }, 0);
    saveAccount(wallet, 0);
    expect(accountSummary(getAccounts())).toBe('Across 2 cards and 1 e-wallet');
  });

  it('restores a backup made before accounts existed', () => {
    saveAccount(card, 0);
    const { accounts, ...old } = getAllData();
    restoreData(old as ReturnType<typeof getAllData>);
    expect(getAccounts()).toEqual([]);
  });
});

describe('accounts screens', () => {
  it('adds a bank card', async () => {
    await openAt('/accounts');
    await press('+ Add account');
    await type('Bank or card name', 'Everyday');
    await type('Balance', '250.50');
    await type('Last 4 digits', '12a34');
    await fireEvent.press(screen.getByRole('button', { name: 'Add card' }));
    expect(saved('accounts')[0]).toMatchObject({ type: 'card', name: 'Everyday', last4: '1234', openingCents: 25050 });
    expect(screen.getByTestId('total-balance')).toHaveTextContent('S$ 250.50');
  });

  it('adds an e-wallet', async () => {
    await openAt('/account');
    await press('E-wallet');
    await press('GCash');
    await type('Balance', '20');
    await fireEvent.press(screen.getByRole('button', { name: 'Add e-wallet' }));
    expect(saved('accounts')[0]).toMatchObject({ type: 'wallet', name: 'GCash', openingCents: 2000 });
  });

  it('asks for a name', async () => {
    await openAt('/account');
    await fireEvent.press(screen.getByRole('button', { name: 'Add card' }));
    expect(screen.getByText('Enter a name')).toBeTruthy();
  });

  it('deletes on the second tap', async () => {
    const { id } = saveAccount(card, 0);
    await openAt(`/account?id=${id}`);
    await pressLabelled('Delete account');
    await pressLabelled('Tap again to delete this account');
    expect(saved('accounts')).toEqual([]);
  });

  it('shows the total on Home and opens the accounts from it', async () => {
    saveAccount(card, 100000);
    saveAccount(wallet, 2000);
    await openAt('/');
    expect(screen.getByTestId('balance')).toHaveTextContent('S$ 1,020');
    expect(screen.getByText('Across 1 card and 1 e-wallet')).toBeTruthy();
    await pressLabelled('Open accounts');
    expect(screen).toHavePathname('/accounts');
  });

  it('records an expense against the chosen account', async () => {
    saveAccount(card, 100000);
    const { id } = saveAccount(wallet, 2000);
    await openAt('/add');
    await pressLabelled('Choose GCash');
    await type('Amount', '5');
    await press('Save food expense');
    expect(saved('transactions')[0].accountId).toBe(id);
    expect(balanceOf(id)).toBe(1500);
  });
});
