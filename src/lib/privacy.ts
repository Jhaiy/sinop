// Whether balances, income and card numbers are on show. Kept in memory only, so every
// fresh start of the app begins with them hidden.
import { useSyncExternalStore } from 'react';

import { currencySymbol, formatMoney } from './finance';

let shown = false;
const listeners = new Set<() => void>();

export function setAmountsShown(value: boolean): void {
  shown = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAmountsShown(): boolean {
  return useSyncExternalStore(subscribe, () => shown);
}

/** Like `formatMoney`, but only dots while amounts are hidden. */
export function usePrivateMoney(currency: string): (cents: number) => string {
  const visible = useAmountsShown();
  return (cents) => (visible ? formatMoney(cents, currency) : `${currencySymbol(currency)} ••••••`);
}
