import { router, useLocalSearchParams } from 'expo-router';
import { Check, Flame, Share2, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { Card, ProgressBar, Screen, ScreenTitle, TransactionRow, Txt } from '@/components/parts';
import { BarChart } from '@/components/ui/bar-chart';
import { Button } from '@/components/ui/button';
import { SearchBar } from '@/components/ui/search-bar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useThemeColors } from '@/components/ui/theme-provider';
import {
  addDays, flowSeries, formatMoney, inMonth, loggingStreak, milestones, percentChange, previousMonth, toDateKey,
  totals, type Milestone,
} from '@/lib/finance';
import { useSavedData, type Goal, type Kind } from '@/lib/store';

type Tab = 'feed' | Kind;
const TABS: { value: Tab; label: string }[] = [
  { value: 'feed', label: 'Feed' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

type Post = { key: string; when: string; title: string; text: string; percent: number };

function describe(milestone: Milestone, goals: Goal[], money: (cents: number) => string): Post {
  switch (milestone.type) {
    case 'spentLess':
      return { key: milestone.type, when: 'This month', title: 'You spent less this month', text: `Spending is down ${milestone.percent}% on the same days last month.`, percent: 100 - milestone.percent };
    case 'budgetKept':
      return { key: milestone.type, when: 'Last week', title: 'Budget kept', text: 'You finished the week under budget.', percent: milestone.percentUsed };
    case 'streak':
      return { key: milestone.type, when: 'Today', title: `${milestone.days} days in a row`, text: 'You have logged something every day. Keep it going.', percent: 100 };
    default: {
      const name = goals.find((g) => g.id === milestone.goalId)?.name ?? 'savings';
      const reached = milestone.type === 'goalReached';
      return {
        key: `${milestone.type}-${milestone.goalId}`,
        when: 'Savings goal',
        title: reached ? `You reached your ${name} goal` : `Halfway to your ${name} goal`,
        text: `${money(milestone.savedCents)} saved of ${money(milestone.targetCents)}.`,
        percent: Math.min(Math.round((milestone.savedCents / milestone.targetCents) * 100), 100),
      };
    }
  }
}

function MilestoneCard({ post }: { post: Post }) {
  const colors = useThemeColors();
  const [cheered, setCheered] = useState(false);
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-muted">
          <Trophy size={18} color={colors.foreground} />
        </View>
        <View>
          <Txt weight="600" className="text-sm">
            You reached a milestone
          </Txt>
          <Txt className="text-xs text-muted-foreground">{post.when}</Txt>
        </View>
      </View>
      <Txt weight="700" className="text-lg">
        {post.title}
      </Txt>
      <Txt className="text-sm text-muted-foreground">{post.text}</Txt>
      <ProgressBar percent={post.percent} />
      <View className="flex-row gap-2">
        <Button
          variant={cheered ? 'default' : 'outline'}
          size="sm"
          className="flex-1"
          accessibilityState={{ selected: cheered }}
          icon={<Check size={16} color={cheered ? colors.primaryForeground : colors.foreground} />}
          onPress={() => setCheered(!cheered)}>
          {cheered ? 'Cheered' : 'Cheer'}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          icon={<Share2 size={16} color={colors.foreground} />}
          onPress={() => void Share.share({ message: `${post.title}. ${post.text} (Sinop)` })}>
          Share
        </Button>
      </View>
    </Card>
  );
}

function Feed() {
  const { settings, transactions, goals, goalEntries, budgets } = useSavedData();
  const colors = useThemeColors();
  const today = toDateKey(new Date());
  const logged = new Set(transactions.map((t) => t.date));
  const [year, month, date] = today.split('-').map(Number);
  const monday = addDays(today, -((new Date(year, month - 1, date).getDay() + 6) % 7));
  const posts = milestones({ transactions, goals, goalEntries, budgets, today }).map((m) =>
    describe(m, goals, (cents) => formatMoney(cents, settings.currency))
  );

  return (
    <>
      <Card>
        <View className="flex-row items-center gap-2">
          <Flame size={20} color={colors.foreground} />
          <Txt weight="600">{`${loggingStreak(transactions, today)}-day logging streak`}</Txt>
        </View>
        <View className="flex-row justify-between">
          {WEEKDAYS.map((letter, i) => (
            <View key={i} className="items-center gap-1">
              <View className={`h-8 w-8 rounded-full border ${logged.has(addDays(monday, i)) ? 'border-primary bg-primary' : 'border-border'}`} />
              <Txt className="text-xs text-muted-foreground">{letter}</Txt>
            </View>
          ))}
        </View>
      </Card>
      {!posts.length && <Txt className="text-muted-foreground">No milestones yet. Keep logging.</Txt>}
      {posts.map((post) => (
        <MilestoneCard key={post.key} post={post} />
      ))}
    </>
  );
}

/** The Income and Expenses tabs: this month's total, six months of bars, and a searchable list. */
function Ledger({ kind }: { kind: Kind }) {
  const { settings, categories, transactions } = useSavedData();
  const [query, setQuery] = useState('');
  const today = toDateKey(new Date());
  const month = today.slice(0, 7);
  const ofKind = transactions.filter((t) => t.kind === kind);
  const totalOf = (inWhich: string) => totals(inMonth(ofKind, inWhich))[kind === 'income' ? 'incomeCents' : 'expenseCents'];
  const change = percentChange(totalOf(month), totalOf(previousMonth(month)));
  const categoryOf = (id: string) => categories.find((c) => c.id === id);

  const wanted = query.trim().toLowerCase();
  const matches = [...ofKind]
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((t) => `${t.note} ${categoryOf(t.categoryId)?.name ?? ''}`.toLowerCase().includes(wanted));
  const days = [...new Set(matches.map((t) => t.date))];
  const dayLabel = (day: string) => (day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : day);
  const noun = kind === 'income' ? 'income' : 'spending';

  return (
    <>
      <Card>
        <Txt className="text-sm text-muted-foreground">{`Total ${noun} this month`}</Txt>
        <Txt weight="700" className="text-2xl">
          {formatMoney(totalOf(month), settings.currency)}
        </Txt>
        {change !== null && <Txt className="text-xs text-muted-foreground">{`${change > 0 ? '+' : ''}${change}% against last month`}</Txt>}
        <BarChart
          height={140}
          data={flowSeries(ofKind, '6months', today).map((p) => ({ label: p.label, value: (p.incomeCents + p.expenseCents) / 100 }))}
        />
      </Card>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder={kind === 'income' ? 'Search income' : 'Search expenses'}
        accessibilityLabel={kind === 'income' ? 'Search income' : 'Search expenses'}
      />
      {!matches.length && <Txt className="text-muted-foreground">{query ? 'Nothing matches your search.' : `No ${noun} yet.`}</Txt>}
      {days.map((day) => (
        <View key={day} className="gap-1">
          <Txt weight="600" className="text-sm text-muted-foreground">
            {dayLabel(day)}
          </Txt>
          {matches
            .filter((t) => t.date === day)
            .map((t) => (
              <TransactionRow key={t.id} transaction={t} category={categoryOf(t.categoryId)} currency={settings.currency} />
            ))}
        </View>
      ))}
    </>
  );
}

export default function MilestonesScreen() {
  const { tab = 'feed' } = useLocalSearchParams<{ tab?: Tab }>();
  return (
    <Screen>
      <ScreenTitle title="Milestones" />
      <SegmentedControl<Tab> options={TABS} value={tab} onValueChange={(next) => router.setParams({ tab: next })} />
      {tab === 'feed' ? <Feed /> : <Ledger key={tab} kind={tab} />}
    </Screen>
  );
}
