import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { FormError } from '@/components/form';
import { Bubble, Card, Field, ProgressBar, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { RadialChart } from '@/components/ui/radial-chart';
import { useThemeColors } from '@/components/ui/theme-provider';
import { budgetStatus, currencySymbol, formatMoney, leftToSpend, toCents, toDateKey } from '@/lib/finance';
import { saveBudget, useSavedData } from '@/lib/store';
import { showToast } from '@/lib/toast';

/** The "New budget" sheet. Saving an existing category replaces its limit. */
function BudgetSheet({ onClose }: { onClose: () => void }) {
  const { settings, categories } = useSavedData();
  const options = categories.filter((c) => c.kind === 'expense');
  const [categoryId, setCategoryId] = useState(options[0]?.id ?? '');
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');

  function submit() {
    try {
      saveBudget({ categoryId, limitCents: toCents(limit) });
      showToast({ state: 'success', title: 'Budget saved', description: options.find((c) => c.id === categoryId)?.name });
      onClose();
    } catch (problem) {
      console.error('[budgets] save failed:', (problem as Error).message);
      setError((problem as Error).message);
    }
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/50" accessibilityLabel="Close budget sheet" onPress={onClose} />
      <ScrollView className="max-h-[75%] grow-0 rounded-t-3xl bg-background" contentContainerClassName="gap-3 p-4" keyboardShouldPersistTaps="handled">
        <Txt weight="700" className="text-lg">
          New budget
        </Txt>
        <View className="flex-row flex-wrap">
          {options.map((c) => (
            <Bubble key={c.id} label={c.name} icon={c.icon} selected={c.id === categoryId} onPress={() => setCategoryId(c.id)} />
          ))}
        </View>
        <Field label="Monthly limit" suffix={currencySymbol(settings.currency)} keyboardType="decimal-pad" placeholder="0" maxLength={12} value={limit} onChangeText={setLimit} />
        <FormError message={error} />
        <Button onPress={submit}>Save budget</Button>
      </ScrollView>
    </Modal>
  );
}

export default function BudgetsScreen() {
  const { settings, categories, budgets, transactions } = useSavedData();
  const colors = useThemeColors();
  const [adding, setAdding] = useState(false);
  const month = toDateKey(new Date()).slice(0, 7);
  const money = (cents: number) => formatMoney(cents, settings.currency);
  const shades = [colors.foreground, colors.accent, colors.mutedForeground, colors.border];

  const rows = budgets.map((budget) => ({
    budget,
    name: categories.find((c) => c.id === budget.categoryId)?.name ?? 'Uncategorised',
    ...budgetStatus(budget, transactions, month),
  }));

  return (
    <Screen>
      <ScreenTitle title="Budgets" />
      <Card>
        <Txt className="text-sm text-muted-foreground">Left to spend this month</Txt>
        <Txt weight="700" className="text-3xl" testID="left-to-spend">
          {money(leftToSpend(settings.monthlyLimitCents, budgets, transactions, month))}
        </Txt>
        {rows.length > 0 && (
          <RadialChart
            height={160}
            data={rows.slice(0, shades.length).map((row, i) => ({ value: Math.min(row.spentCents, row.budget.limitCents), maxValue: row.budget.limitCents, color: shades[i] }))}
          />
        )}
      </Card>

      {!rows.length && <Txt className="text-muted-foreground">No budgets yet.</Txt>}
      {rows.map((row) => (
        <Card key={row.budget.categoryId}>
          <View className="flex-row items-center gap-2">
            <Txt weight="600">{row.name}</Txt>
            {row.nearLimit && (
              <View className="rounded-full bg-primary px-2 py-0.5">
                <Txt weight="600" className="text-xs text-primary-foreground">
                  Near limit
                </Txt>
              </View>
            )}
            <Txt className="flex-1 text-right text-sm text-muted-foreground">{`${money(row.spentCents)} / ${money(row.budget.limitCents)}`}</Txt>
          </View>
          <ProgressBar percent={row.percent} />
        </Card>
      ))}

      <View className="flex-row gap-2">
        <Button className="flex-1" onPress={() => setAdding(true)}>
          + New budget
        </Button>
        <Button variant="outline" className="flex-1" onPress={() => router.push('/goal')}>
          + New goal
        </Button>
      </View>
      {adding && <BudgetSheet onClose={() => setAdding(false)} />}
    </Screen>
  );
}
