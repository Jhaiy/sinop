import { router } from 'expo-router';
import { ChevronDown, Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Card, Choice, PressableCard, ProgressBar, Screen, ScreenTitle, ThemeToggle, TransactionRow, Txt } from '@/components/parts';
import { AreaChart } from '@/components/ui/area-chart';
import { BarChart } from '@/components/ui/bar-chart';
import { PieChart } from '@/components/ui/pie-chart';
import { useThemeColors } from '@/components/ui/theme-provider';
import {
  flowSeries, formatMoney, goalProgress, inMonth, lastMonths, monthName, percentChange, previousMonth,
  savedByMonth, spendingByCategory, spendingByWeek, toDateKey, totals, type FlowRange,
} from '@/lib/finance';
import { useSavedData, type Transaction } from '@/lib/store';

const RANGES: { value: FlowRange; label: string }[] = [
  { value: '6months', label: 'Last 6 months' },
  { value: '30days', label: 'Last 30 days' },
  { value: '7days', label: 'Last 7 days' },
];
const TOP_CATEGORIES = 3;

function changeLabel(change: number | null): string {
  if (change === null) return 'No data for last month';
  return `${change > 0 ? '+' : ''}${change}% on last month`;
}

function Stat({ label, value, change, testID }: { label: string; value: string; change: number | null; testID: string }) {
  return (
    <Card className="flex-1">
      <Txt className="text-sm text-muted-foreground">{label}</Txt>
      <Txt weight="700" className="text-2xl" testID={testID} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      <Txt className="text-xs text-muted-foreground">{changeLabel(change)}</Txt>
    </Card>
  );
}

function ChartTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <View>
      <Txt weight="600">{title}</Txt>
      <Txt className="text-sm text-muted-foreground">{hint}</Txt>
    </View>
  );
}

/** "Month" button that picks which of the last 6 months the summary cards show. */
function MonthPicker({ months, selected, onSelect }: { months: string[]; selected: string; onSelect: (month: string) => void }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose month" className="min-h-12 flex-row items-center gap-1 px-2" onPress={() => setOpen(true)}>
        <Txt weight="600" className="text-sm">{monthName(selected)}</Txt>
        <ChevronDown color={colors.foreground} size={16} />
      </Pressable>
      {open && (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable className="flex-1 items-center justify-center bg-black/50 px-8" onPress={() => setOpen(false)}>
            <Card className="w-full">
              {months.map((month) => (
                <Choice
                  key={month}
                  label={`${monthName(month)} ${month.slice(0, 4)}`}
                  selected={month === selected}
                  onPress={() => {
                    onSelect(month);
                    setOpen(false);
                  }}
                />
              ))}
            </Card>
          </Pressable>
        </Modal>
      )}
    </>
  );
}

function GoalProgress({ today }: { today: string }) {
  const { settings, goals, goalEntries } = useSavedData();
  const colors = useThemeColors();
  const [focusedId, setFocusedId] = useState('');
  const money = (cents: number) => formatMoney(cents, settings.currency);

  const shown = goals.some((g) => g.id === focusedId) ? goals.filter((g) => g.id === focusedId) : goals;
  const target = shown.reduce((total, goal) => total + goal.targetCents, 0);
  const months = lastMonths(today, 6);
  const savedPerMonth = savedByMonth(shown, goalEntries, months);
  const current = savedPerMonth[savedPerMonth.length - 1];
  const percent = target ? Math.round((current / target) * 100) : 0;
  const points = months.map((month, i) => ({ label: monthName(month), value: target ? (savedPerMonth[i] / target) * 100 : 0 }));
  const targetLine = points.map((point) => ({ ...point, value: 100 }));

  return (
    <Card>
      <ChartTitle title="Goal progress" hint={shown.length === 1 ? shown[0].name : 'All goals'} />
      {goals.length === 0 ? (
        <Txt className="text-muted-foreground">No goals yet.</Txt>
      ) : (
        <>
          <Txt weight="700" className="text-2xl" testID="goal-total">
            {money(current)}
          </Txt>
          <Txt className="text-sm text-muted-foreground">{`saved of ${money(target)} · ${percent}%`}</Txt>
          <Txt className="text-xs text-muted-foreground">Top line: 100% of target</Txt>
          <AreaChart
            height={140}
            data={points}
            series={[
              { data: points, color: colors.foreground },
              { data: targetLine, color: colors.border },
            ]}
          />
          {goals.map((goal) => {
            const progress = goalProgress(goal, goalEntries);
            const focused = goal.id === focusedId;
            return (
              <Pressable
                key={goal.id}
                accessibilityRole="button"
                accessibilityLabel={`${goal.name} goal`}
                accessibilityState={{ selected: focused }}
                onPress={() => setFocusedId(focused ? '' : goal.id)}
                className={`gap-1 rounded-xl border p-2 ${focused ? 'border-primary' : 'border-border'}`}>
                <View className="flex-row items-center gap-2">
                  <Icon name={goal.icon} color={colors.foreground} size={18} />
                  <Txt weight="600" className="flex-1 text-sm">
                    {goal.name}
                  </Txt>
                  <Txt className="text-xs text-muted-foreground">{`${money(progress.savedCents)} / ${money(goal.targetCents)}`}</Txt>
                  <Txt weight="600" className="text-xs">{`${progress.percent}%`}</Txt>
                </View>
                <ProgressBar percent={progress.percent} />
              </Pressable>
            );
          })}
        </>
      )}
      <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push('/goal')}>
        <Txt weight="600" className="text-sm">
          + New goal
        </Txt>
      </Pressable>
    </Card>
  );
}

function SpendingByCategory({ transactions, month }: { transactions: Transaction[]; month: string }) {
  const { categories } = useSavedData();
  const colors = useThemeColors();
  const shades = [colors.foreground, colors.accent, colors.mutedForeground, colors.border];
  const spending = spendingByCategory(transactions, month);
  const top = spending.slice(0, TOP_CATEGORIES).map((row) => ({
    label: categories.find((c) => c.id === row.categoryId)?.name ?? 'Uncategorised',
    cents: row.cents,
    percent: row.percent,
  }));
  const rest = spending.slice(TOP_CATEGORIES);
  if (rest.length) {
    top.push({
      label: 'Everything else',
      cents: rest.reduce((total, row) => total + row.cents, 0),
      percent: rest.reduce((total, row) => total + row.percent, 0),
    });
  }

  return (
    <Card>
      <ChartTitle title="Spending by category" hint={monthName(month)} />
      {!top.length && <Txt className="text-muted-foreground">No spending this month.</Txt>}
      {top.length > 0 && <PieChart height={160} innerRadius={0.6} data={top.map((row, i) => ({ value: row.cents, color: shades[i] }))} />}
      {top.map((row, i) => (
        <View key={`${i}-${row.label}`} className="flex-row items-center gap-2">
          <View className="h-3 w-3 rounded-full" style={{ backgroundColor: shades[i] }} />
          <Txt className="flex-1 text-sm">{row.label}</Txt>
          <Txt weight="600" className="text-sm">{`${row.percent}%`}</Txt>
        </View>
      ))}
    </Card>
  );
}

export default function HomeScreen() {
  const { settings, categories, transactions } = useSavedData();
  const colors = useThemeColors();
  const today = toDateKey(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [range, setRange] = useState<FlowRange>('6months');
  const money = (cents: number) => formatMoney(cents, settings.currency);

  const lastMonth = previousMonth(month);
  const balanceUpTo = (limit: string) => totals(transactions.filter((t) => t.date.slice(0, 7) <= limit)).balanceCents;
  const thisMonth = totals(inMonth(transactions, month));
  const before = totals(inMonth(transactions, lastMonth));
  const balance = balanceUpTo(month) + settings.balanceAdjustmentCents;
  const balanceBefore = balanceUpTo(lastMonth) + settings.balanceAdjustmentCents;
  const name = settings.name.trim();
  const flow = flowSeries(transactions, range, today);
  const sixMonths = flowSeries(transactions, '6months', today);
  const incomeLine = flow.map((p) => ({ label: p.label, value: p.incomeCents / 100 }));
  const expenseLine = flow.map((p) => ({ label: p.label, value: p.expenseCents / 100 }));
  // Newest day first; within a day, the latest added first.
  const recent = [...transactions].reverse().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);

  return (
    <Screen>
      <ScreenTitle title={name ? `Welcome ${name}` : 'Welcome to Sinop'}>
        <View className="flex-row items-center">
          <MonthPicker months={lastMonths(today, 6).reverse()} selected={month} onSelect={setMonth} />
          <ThemeToggle />
        </View>
      </ScreenTitle>

      <PressableCard accessibilityLabel="Edit current balance" onPress={() => router.push('/amount?kind=balance')}>
        <View className="flex-row items-center gap-2">
          <Txt className="text-sm text-muted-foreground">Balance</Txt>
          <Pencil color={colors.mutedForeground} size={14} />
        </View>
        <Txt weight="700" className="text-3xl" testID="balance">
          {money(balance)}
        </Txt>
        <Txt className="text-xs text-muted-foreground">{changeLabel(percentChange(balance, balanceBefore))}</Txt>
      </PressableCard>
      <View className="flex-row gap-3">
        <Stat label="Income" testID="month-income" value={money(thisMonth.incomeCents)} change={percentChange(thisMonth.incomeCents, before.incomeCents)} />
        <Stat label="Expenses" testID="month-expenses" value={money(thisMonth.expenseCents)} change={percentChange(thisMonth.expenseCents, before.expenseCents)} />
      </View>

      <GoalProgress today={today} />

      <Card>
        <ChartTitle title="Money in and out" hint={RANGES.find((r) => r.value === range)!.label} />
        <View className="flex-row gap-2">
          {RANGES.map((option) => (
            <Choice key={option.value} label={option.label} selected={range === option.value} onPress={() => setRange(option.value)} />
          ))}
        </View>
        <AreaChart
          height={160}
          data={incomeLine}
          series={[
            { data: incomeLine, color: colors.foreground },
            { data: expenseLine, color: colors.mutedForeground },
          ]}
        />
      </Card>

      <Card>
        <ChartTitle title="Spending by week" hint="Last 4 weeks" />
        <BarChart height={140} data={spendingByWeek(transactions, today).map((cents, i) => ({ label: `W${i + 1}`, value: cents / 100 }))} />
      </Card>

      <SpendingByCategory transactions={transactions} month={month} />

      <Card>
        <ChartTitle title="Cash flow" hint="Dark: income. Light: expenses." />
        <BarChart
          height={160}
          data={[]}
          grouped={[
            { key: 'income', color: colors.foreground },
            { key: 'expenses', color: colors.mutedForeground },
          ]}
          groupedData={sixMonths.map((p) => ({ label: p.label, values: [p.incomeCents / 100, p.expenseCents / 100] }))}
        />
      </Card>

      <View className="flex-row items-center justify-between">
        <Txt weight="700" className="text-lg">
          Recent
        </Txt>
        <Pressable accessibilityRole="link" className="min-h-12 justify-center" onPress={() => router.push('/milestones?tab=expense')}>
          <Txt weight="600" className="text-sm">
            See all
          </Txt>
        </Pressable>
      </View>
      {!recent.length && <Txt className="text-muted-foreground">No transactions yet.</Txt>}
      {recent.map((t) => (
        <TransactionRow key={t.id} transaction={t} category={categories.find((c) => c.id === t.categoryId)} currency={settings.currency} showDate />
      ))}
    </Screen>
  );
}
