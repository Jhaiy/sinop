import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { View } from 'react-native';

import { PressableCard, ProgressBar, Screen, ScreenTitle, Txt } from '@/components/parts';
import { Button } from '@/components/ui/button';
import Svg, { Circle } from 'react-native-svg';
import { useThemeColors } from '@/components/ui/theme-provider';
import { budgetStatus, formatMoney, leftToSpend, toDateKey } from '@/lib/finance';
import { useSavedData } from '@/lib/store';

/** How much of all budgets together is used. */
function UsedRing({ percent }: { percent: number }) {
  const colors = useThemeColors();
  const around = 2 * Math.PI * 35;
  return (
    <View className="h-[84px] w-[84px] items-center justify-center" accessible accessibilityLabel={`${percent}% of total budget used`}>
      <Svg width={84} height={84} style={{ position: 'absolute' }}>
        <Circle cx={42} cy={42} r={35} fill="none" stroke={colors.border} strokeWidth={10} />
        <Circle
          cx={42}
          cy={42}
          r={35}
          fill="none"
          stroke={colors.green}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(percent, 100) / 100) * around} ${around}`}
          transform="rotate(-90 42 42)"
        />
      </Svg>
      <Txt weight="600" className="text-sm">{`${percent}%`}</Txt>
    </View>
  );
}

export default function BudgetsScreen() {
  const { settings, categories, budgets, transactions } = useSavedData();
  const colors = useThemeColors();
  const month = toDateKey(new Date()).slice(0, 7);
  const money = (cents: number) => formatMoney(cents, settings.currency);

  const rows = budgets.map((budget) => ({
    budget,
    name: categories.find((c) => c.id === budget.categoryId)?.name ?? 'Uncategorised',
    ...budgetStatus(budget, transactions, month),
  }));

  const limitTotal = rows.reduce((total, row) => total + row.budget.limitCents, 0);
  const spentTotal = rows.reduce((total, row) => total + row.spentCents, 0);

  return (
    <Screen>
      <ScreenTitle title="Budgets" />
      <PressableCard
        chart
        accessibilityLabel="Edit left to spend this month"
        className="flex-row items-center justify-between gap-3 py-3.5"
        onPress={() => router.push('/amount?kind=left')}>
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Txt className="text-[13px] text-muted-foreground">Left to spend this month</Txt>
            <Pencil color={colors.mutedForeground} size={16} />
          </View>
          <Txt weight="700" className="text-[28px]" testID="left-to-spend" numberOfLines={1} adjustsFontSizeToFit>
            {money(leftToSpend(settings.monthlyLimitCents, budgets, transactions, month))}
          </Txt>
        </View>
        {limitTotal > 0 && <UsedRing percent={Math.round((spentTotal / limitTotal) * 100)} />}
      </PressableCard>

      {!rows.length && <Txt className="text-muted-foreground">No budgets yet.</Txt>}
      {rows.map((row) => (
        <PressableCard
          key={row.budget.categoryId}
          accessibilityLabel={`Edit ${row.name} budget`}
          onPress={() => router.push(`/budget?category=${row.budget.categoryId}`)}>
          <View className="flex-row items-center gap-2">
            <Txt className="text-[15px]">{row.name}</Txt>
            {row.nearLimit && (
              <View className="rounded-full bg-primary px-2 py-0.5">
                <Txt weight="600" className="text-xs text-primary-foreground">
                  Near limit
                </Txt>
              </View>
            )}
            <Txt className="flex-1 text-right text-[15px] text-muted-foreground">{`${money(row.spentCents)} / ${money(row.budget.limitCents)}`}</Txt>
            <Pencil color={colors.mutedForeground} size={14} />
          </View>
          <ProgressBar percent={row.percent} tall color={row.nearLimit ? colors.destructive : undefined} />
        </PressableCard>
      ))}

      <View className="flex-row gap-2.5">
        <Button variant="outline" fill="muted" dashed className="flex-1" onPress={() => router.push('/budget')}>
          + New budget
        </Button>
        <Button variant="outline" fill="muted" dashed className="flex-1" onPress={() => router.push('/goal')}>
          + New goal
        </Button>
      </View>
    </Screen>
  );
}
