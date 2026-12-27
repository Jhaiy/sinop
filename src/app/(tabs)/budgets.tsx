import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { View } from 'react-native';

import { PressableCard, ProgressBar, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { RadialChart } from '@/components/ui/radial-chart';
import { useThemeColors } from '@/components/ui/theme-provider';
import { budgetStatus, formatMoney, leftToSpend, toDateKey } from '@/lib/finance';
import { useSavedData } from '@/lib/store';

export default function BudgetsScreen() {
  const { settings, categories, budgets, transactions } = useSavedData();
  const colors = useThemeColors();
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
      <PressableCard accessibilityLabel="Edit left to spend this month" onPress={() => router.push('/amount?kind=left')}>
        <View className="flex-row items-center gap-2">
          <Txt className="text-sm text-muted-foreground">Left to spend this month</Txt>
          <Pencil color={colors.mutedForeground} size={14} />
        </View>
        <Txt weight="700" className="text-3xl" testID="left-to-spend">
          {money(leftToSpend(settings.monthlyLimitCents, budgets, transactions, month))}
        </Txt>
        {rows.length > 0 && (
          <RadialChart
            height={160}
            data={rows.slice(0, shades.length).map((row, i) => ({ value: Math.min(row.spentCents, row.budget.limitCents), maxValue: row.budget.limitCents, color: shades[i] }))}
          />
        )}
      </PressableCard>

      {!rows.length && <Txt className="text-muted-foreground">No budgets yet.</Txt>}
      {rows.map((row) => (
        <PressableCard
          key={row.budget.categoryId}
          accessibilityLabel={`Edit ${row.name} budget`}
          onPress={() => router.push(`/budget?category=${row.budget.categoryId}`)}>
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
        </PressableCard>
      ))}

      <View className="flex-row gap-2">
        <Button className="flex-1" onPress={() => router.push('/budget')}>
          + New budget
        </Button>
        <Button variant="outline" className="flex-1" onPress={() => router.push('/goal')}>
          + New goal
        </Button>
      </View>
    </Screen>
  );
}
