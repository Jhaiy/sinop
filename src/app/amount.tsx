// Corrects the current balance, or what is left to spend this month.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput } from 'react-native';

import { FormButtons, FormError, useSave } from '@/components/form';
import { Card, Label, Screen, ScreenTitle, Txt } from '@/components/parts';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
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
  const colors = useThemeColors();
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
      <ScreenTitle plain title={isLeft ? 'Edit left to spend' : 'Edit balance'} />
      <TourTarget id="amount.value">
        <Card className="items-center py-6">
          <Label>{`${label} (${currencySymbol(settings.currency)})`}</Label>
          <TextInput
            accessibilityLabel={label}
            className="w-full p-0 text-center text-[40px] text-foreground"
            style={{ fontFamily: 'Geist_600SemiBold' }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            cursorColor={colors.foreground}
            maxLength={12}
            value={amount}
            onChangeText={setAmount}
          />
        </Card>
      </TourTarget>
      <FormError message={error} />
      <Txt className="text-[13px] text-muted-foreground">
        {isLeft
          ? 'Your monthly limit changes to match. What you have already spent stays the same.'
          : 'Set this to match your bank or wallet. Your past transactions stay the same.'}
      </Txt>
    </Screen>
  );
}
