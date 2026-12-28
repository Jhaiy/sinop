import { router } from 'expo-router';
import { ChevronDown, Pencil, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Bars } from '@/components/bars';
import { DuePayments } from '@/components/due-payments';
import { Icon } from '@/components/icons';
import { RecentMilestone, StreakAvatar } from '@/components/milestones';
import { TourTarget } from '@/components/tour';
import { Card, Choice, DeleteButton, EyeButton, ProgressBar, Screen, ScreenTitle, ThemeToggle, TransactionRow, Txt } from '@/components/parts';
import { AreaChart } from '@/components/ui/area-chart';
import { PieChart } from '@/components/ui/pie-chart';
import { useThemeColors } from '@/components/ui/theme-provider';
import {
  accountBalance, accountSummary, flowSeries, formatMoney, goalProgress, inMonth, lastMonths, monthName, percentChange, previousMonth,
  savedByMonth, spendingByCategory, spendingByWeek, toDateKey, totals, type FlowRange,
} from '@/lib/finance';
import { useAmountsShown, usePrivateMoney } from '@/lib/privacy';
import { deleteGoal, useSavedData, type Goal, type Transaction } from '@/lib/store';
import { showToast } from '@/lib/toast';

const RANGES: { value: FlowRange; label: string }[] = [
  { value: '6months', label: 'Last 6 months' },
  { value: '30days', label: 'Last 30 days' },
  { value: '7days', label: 'Last 7 days' },
];
const TOP_CATEGORIES = 3;

/** The top cards arrive one after another. */
const rise = (order: number) => FadeInDown.delay(order * 70).duration(320);

function changeLabel(change: number | null): string {
  if (change === null) return 'No data for last month';
  return `${change > 0 ? '+' : ''}${change}% on last month`;
}

/** The rounded "+5%" tag in the corner of a summary card. */
function ChangeTag({ change }: { change: number | null }) {
  const colors = useThemeColors();
  if (change === null) return null;
  const Trend = change < 0 ? TrendingDown : TrendingUp;
  // Up is green and down is red. No change stays plain.
  const color = change > 0 ? colors.green : change < 0 ? colors.destructive : colors.foreground;
  return (
    <View className="flex-row items-center gap-1 rounded-full border border-border px-2 py-0.5">
      <Trend color={color} size={12} />
      <Txt weight="500" className="text-xs" style={{ color }}>{`${change > 0 ? '+' : ''}${change}%`}</Txt>
    </View>
  );
}

function Stat({ label, value, change, testID }: { label: string; value: string; change: number | null; testID: string }) {
  return (
    <Card className="flex-1 gap-1.5">
      <View className="flex-row items-center justify-between gap-1">
        <Txt className="text-[13px] text-muted-foreground">{label}</Txt>
        <ChangeTag change={change} />
      </View>
      <Txt weight="600" className="text-[22px]" testID={testID} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      <Txt className="mt-2 text-xs text-muted-foreground">{change === null ? changeLabel(change) : 'Against last month'}</Txt>
    </Card>
  );
}

function ChartTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <View>
      <Txt weight="600" className="text-[15px]">{title}</Txt>
      <Txt className="text-[13px] text-muted-foreground">{hint}</Txt>
    </View>
  );
}

/** "Month" button that picks which of the last 6 months the summary cards show. */
function MonthPicker({ months, selected, onSelect }: { months: string[]; selected: string; onSelect: (month: string) => void }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose month" className="min-h-11 flex-row items-center gap-1 rounded-lg border border-border px-3" onPress={() => setOpen(true)}>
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
  const focusedGoal = goals.find((g) => g.id === focusedId);

  function remove(goal: Goal) {
    deleteGoal(goal.id);
    showToast({ state: 'success', title: 'Goal deleted', description: goal.name });
  }
  const points = months.map((month, i) => ({ label: monthName(month), value: target ? (savedPerMonth[i] / target) * 100 : 0 }));
  const targetLine = points.map((point) => ({ ...point, value: 100 }));

  return (
    <Card chart>
      <View className="flex-row items-center justify-between gap-2">
        <ChartTitle title="Goal progress" hint={shown.length === 1 ? shown[0].name : 'All goals'} />
        <Pressable accessibilityRole="link" hitSlop={14} onPress={() => router.push('/budgets?tab=goals')}>
          <Txt weight="600" className="text-[13px] underline">
            Manage
          </Txt>
        </Pressable>
      </View>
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
              { data: points, color: colors.chart1 },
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
                className={`gap-1 rounded-lg border p-2 ${focused ? 'border-primary' : 'border-border'}`}>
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
          {focusedGoal && (
            <View className="flex-row justify-end">
              {/* Keyed, so picking another goal asks for the second tap again. */}
              <DeleteButton key={focusedGoal.id} label="goal" onDelete={() => remove(focusedGoal)} />
            </View>
          )}
        </>
      )}
      <Pressable accessibilityRole="link" className="min-h-12 items-center justify-center rounded-[10px] border border-border bg-muted" onPress={() => router.push('/goal')}>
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
  const shades = [colors.chart1, colors.chart2, colors.chart3, colors.chart4];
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
    <Card chart>
      <ChartTitle title="Spending by category" hint={monthName(month)} />
      {!top.length && <Txt className="text-muted-foreground">No spending this month.</Txt>}
      {top.length > 0 && (
        <View className="flex-row items-center gap-5">
          <View className="w-32">
            <PieChart height={128} innerRadius={0.6} data={top.map((row, i) => ({ value: row.cents, color: shades[i] }))} />
          </View>
          <View className="flex-1 gap-2">
            {top.map((row, i) => (
              <View key={`${i}-${row.label}`} className="flex-row items-center gap-2">
                <View className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: shades[i] }} />
                <Txt className="flex-1 text-sm">{row.label}</Txt>
                <Txt className="text-sm text-muted-foreground">{`${row.percent}%`}</Txt>
              </View>
            ))}
          </View>
        </View>
      )}
    </Card>
  );
}

export default function HomeScreen() {
  const { settings, categories, transactions, accounts, goalEntries } = useSavedData();
  const colors = useThemeColors();
  const today = toDateKey(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [range, setRange] = useState<FlowRange>('6months');
  const money = usePrivateMoney(settings.currency);
  const shown = useAmountsShown();

  const lastMonth = previousMonth(month);
  const balanceUpTo = (limit: string) => totals(transactions.filter((t) => t.date.slice(0, 7) <= limit)).balanceCents;
  const thisMonth = totals(inMonth(transactions, month));
  const before = totals(inMonth(transactions, lastMonth));
  // With accounts, the balance is what they hold between them.
  const balanceAt = (limit: string) =>
    accounts.length
      ? accounts.reduce((total, account) => total + accountBalance(account, transactions, goalEntries, limit), 0)
      : balanceUpTo(limit) + settings.balanceAdjustmentCents;
  const balance = balanceAt(month);
  const balanceBefore = balanceAt(lastMonth);
  const balanceChange = percentChange(balance, balanceBefore);
  const name = settings.name.trim();
  const flow = flowSeries(transactions, range, today);
  const sixMonths = flowSeries(transactions, '6months', today);
  const incomeLine = flow.map((p) => ({ label: p.label, value: p.incomeCents / 100 }));
  const expenseLine = flow.map((p) => ({ label: p.label, value: p.expenseCents / 100 }));
  // Newest day first; within a day, the latest added first.
  const recent = [...transactions].reverse().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2);

  const openAccounts = () => router.push('/accounts');

  return (
    <Screen>
      <ScreenTitle leading={<StreakAvatar />} title={name ? `Welcome ${name}` : 'Welcome to Sinop'}>
        <View className="flex-row items-center">
          <MonthPicker months={lastMonths(today, 6).reverse()} selected={month} onSelect={setMonth} />
          <ThemeToggle />
        </View>
      </ScreenTitle>

      <DuePayments />

      <Animated.View entering={rise(0)}>
        <TourTarget id="home.balance">
          {/* The eye sits beside the two tappable parts, not inside them, so it can be pressed and read out on its own. */}
          <Card>
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-3">
                <Pressable accessibilityRole="button" accessibilityLabel="Edit balance" hitSlop={12} className="flex-row items-center gap-2 active:opacity-80" onPress={openAccounts}>
                  <Txt className="text-[13px] text-muted-foreground">Balance</Txt>
                  <Pencil color={colors.mutedForeground} size={16} />
                </Pressable>
                <EyeButton />
              </View>
              <ChangeTag change={balanceChange} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Open accounts" className="gap-2 active:opacity-80" onPress={openAccounts}>
              <Txt weight="600" className="text-3xl" testID="balance">
                {money(balance)}
              </Txt>
              {balanceChange === null ? (
                <Txt className="text-xs text-muted-foreground">{changeLabel(balanceChange)}</Txt>
              ) : (
                <>
                  <Txt weight="500" className="mt-2 text-[13px]">{`Trending ${balanceChange < 0 ? 'down' : 'up'} this month`}</Txt>
                  <Txt className="text-xs text-muted-foreground">Compared with last month</Txt>
                </>
              )}
              {accounts.length > 0 && <Txt className="text-xs text-muted-foreground">{accountSummary(accounts)}</Txt>}
            </Pressable>
          </Card>
        </TourTarget>
      </Animated.View>
      <Animated.View entering={rise(1)}>
        <TourTarget id="home.stats">
          <View className="flex-row gap-3">
            <Stat label="Income" testID="month-income" value={money(thisMonth.incomeCents)} change={percentChange(thisMonth.incomeCents, before.incomeCents)} />
            <Stat label="Expenses" testID="month-expenses" value={money(thisMonth.expenseCents)} change={percentChange(thisMonth.expenseCents, before.expenseCents)} />
          </View>
        </TourTarget>
      </Animated.View>

      <RecentMilestone />

      <TourTarget id="home.goals">
        <GoalProgress today={today} />
      </TourTarget>

      <Card chart>
        <ChartTitle title="Money in and out" hint={RANGES.find((r) => r.value === range)!.label} />
        <View className="flex-row overflow-hidden rounded-lg border border-border">
          {RANGES.map((option, i) => (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: range === option.value }}
              onPress={() => setRange(option.value)}
              className={`min-h-11 flex-1 items-center justify-center ${i ? 'border-l border-border' : ''} ${range === option.value ? 'bg-border' : ''}`}>
              <Txt weight="500" className="text-[13px]">
                {option.label}
              </Txt>
            </Pressable>
          ))}
        </View>
        {/* Touching the chart reads out its amounts, so it is inert while they are hidden. */}
        <View pointerEvents={shown ? 'auto' : 'none'}>
          <AreaChart
            height={160}
            data={incomeLine}
            series={[
              { data: incomeLine, color: colors.green },
              { data: expenseLine, color: colors.chart1 },
            ]}
          />
        </View>
      </Card>

      <Card chart>
        <ChartTitle title="Spending by week" hint="Last 4 weeks" />
        <Bars
          height={110}
          gap="gap-5"
          groups={spendingByWeek(transactions, today).map((cents, i) => ({
            label: `W${i + 1}`,
            values: [{ value: cents, className: `bg-linear-to-b ${i === 3 ? 'from-chart-1 to-chart-1/45' : 'from-green to-green/45'}` }],
          }))}
        />
      </Card>

      <SpendingByCategory transactions={transactions} month={month} />

      <Card chart>
        <View className="flex-row items-start justify-between gap-2">
          <ChartTitle title="Cash flow" hint="Income and expenses" />
          <View className="flex-row gap-2.5">
            {[['Income', 'bg-green'], ['Expenses', 'bg-accent/55']].map(([label, fill]) => (
              <View key={label} className="flex-row items-center gap-1">
                <View className={`h-2.5 w-2.5 rounded-[3px] ${fill}`} />
                <Txt className="text-xs text-muted-foreground">{label}</Txt>
              </View>
            ))}
          </View>
        </View>
        <Bars
          height={96}
          groups={sixMonths.map((p) => ({
            label: p.label,
            values: [
              { value: p.incomeCents, className: 'bg-green' },
              { value: p.expenseCents, className: 'bg-accent/55' },
            ],
          }))}
        />
      </Card>

      <TourTarget id="home.recent">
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
      </TourTarget>
      {!recent.length && <Txt className="text-muted-foreground">No transactions yet.</Txt>}
      {recent.map((t) => (
        <TransactionRow key={t.id} transaction={t} category={categories.find((c) => c.id === t.categoryId)} currency={settings.currency} showDate />
      ))}
    </Screen>
  );
}
