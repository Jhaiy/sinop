// Corrects the current balance, or what is left to spend this month.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Field, Screen, ScreenTitle, Txt } from '@/components/parts';
import { currencySymbol, inMonth, leftToSpend, toCents, toDateKey, totals } from '@/lib/finance';
import { saveSettings, useSavedData } from '@/lib/store';
import { showToast } from '@/lib/toast';

const asText = (cents: number) => (cents > 0 ? String(cents / 100) : '');

export default function AmountScreen() {
  const isLeft = useLocalSearchParams<{ kind?: 'balance' | 'left' }>().kind === 'left';
  const { settings, budgets, transactions } = useSavedData();
  const month = toDateKey(new Date()).slice(0, 7);
  const spent = totals(inMonth(transactions, month)).expenseCents;
  const computedBalance = totals(transactions.filter((t) => t.date.slice(0, 7) <= month)).balanceCents;
  const [amount, setAmount] = useState(() =>
    asText(
      isLeft
        ? leftToSpend(settings.monthlyLimitCents, budgets, transactions, month)
        : computedBalance + settings.balanceAdjustmentCents
    )
  );
  const { error, save } = useSave();
  const label = isLeft ? 'Left to spend this month' : 'Current balance';

  function submit() {
    save(() => {
      const cents = toCents(amount);
      // toCents also returns 0 for text it cannot read, and 0 is a real answer here.
      if (!cents && !/^0+(\.0{0,2})?$/.test(amount.trim())) throw new Error('Enter an amount');
      if (isLeft) saveSettings({ monthlyLimitCents: cents + spent });
      else saveSettings({ balanceAdjustmentCents: cents - computedBalance });
      showToast({ state: 'success', title: isLeft ? 'Amount saved' : 'Balance saved' });
    });
  }

  return (
    <Screen footer={<FormButtons saveLabel={isLeft ? 'Save amount' : 'Save balance'} onSave={submit} />}>
      <ScreenTitle title={isLeft ? 'Edit left to spend' : 'Edit balance'} />
      <Field
        label={label}
        suffix={currencySymbol(settings.currency)}
        size="lg"
        keyboardType="decimal-pad"
        placeholder="0"
        maxLength={12}
        value={amount}
        onChangeText={setAmount}
      />
      <FormError message={error} />
      <Txt className="text-muted-foreground">
        {isLeft
          ? 'Your monthly limit changes to match. What you have already spent stays the same.'
          : 'Set this to match your bank or wallet. Your past transactions stay the same.'}
      </Txt>
    </Screen>
  );
}
