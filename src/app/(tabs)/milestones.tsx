import { router, useLocalSearchParams } from 'expo-router';
import { Check, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { Bars } from '@/components/bars';
import { MilestoneBadge, StreakCard, useMilestones, type Post } from '@/components/milestones';
import { Card, EyeButton, ProfilePicture, ProgressBar, Screen, ScreenTitle, TransactionRow, Txt } from '@/components/parts';
import { SearchBar } from '@/components/ui/search-bar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useThemeColors } from '@/components/ui/theme-provider';
import { TourTarget } from '@/components/tour';
import {
  addDays, flowSeries, inMonth, percentChange, previousMonth, toDateKey, totals,
} from '@/lib/finance';
import { usePrivateMoney } from '@/lib/privacy';
import { useSavedData, type Kind } from '@/lib/store';

type Tab = 'feed' | Kind;
const TABS: { value: Tab; label: string }[] = [
  { value: 'feed', label: 'Feed' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
];

function MilestoneCard({ post }: { post: Post }) {
  const colors = useThemeColors();
  const [cheered, setCheered] = useState(false);
  const { settings } = useSavedData();
  const firstName = settings.name.trim().split(' ')[0];
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        {/* Your picture, with the milestone's badge on its corner. */}
        <View className="pb-1 pr-2">
          <ProfilePicture name={settings.name} photoUri={settings.photoUri} size={44} />
          <View className="absolute bottom-0 right-0">
            <MilestoneBadge post={post} small />
          </View>
        </View>
        <View>
          <Txt weight="600" className="text-sm">
            {`${firstName || 'You'} reached a milestone`}
          </Txt>
          <Txt className="text-xs text-muted-foreground">{post.when}</Txt>
        </View>
      </View>
      <View className="gap-1">
        <Txt weight="700" className="text-[17px]" accessibilityRole="header">
          {post.title}
        </Txt>
        <Txt className="text-[13px] text-muted-foreground">{post.text}</Txt>
      </View>
      {post.compare ? (
        <View className="gap-1.5">
          {[
            { label: 'Last month', width: 100, fill: 'bg-border' },
            { label: 'This month', width: post.percent, fill: '' },
          ].map((bar) => (
            <View key={bar.label} className="flex-row items-center gap-2.5">
              <Txt className="w-20 text-xs text-muted-foreground">{bar.label}</Txt>
              <View className="flex-1">
                <View className={`h-3.5 rounded ${bar.fill}`} style={[{ width: `${bar.width}%` }, bar.fill ? null : { backgroundColor: post.color }]} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <ProgressBar percent={post.percent} color={post.color} />
      )}
      <View className="flex-row justify-between border-t border-border pt-1">
        <PostAction
          label={cheered ? 'Cheered' : 'Cheer'}
          selected={cheered}
          icon={<Check size={18} color={cheered ? post.color : colors.mutedForeground} />}
          onPress={() => setCheered(!cheered)}
        />
        <PostAction
          label="Share"
          icon={<Share2 size={18} color={colors.mutedForeground} />}
          onPress={() => void Share.share({ message: `${post.title}. ${post.text} (Sinop)` })}
        />
      </View>
    </Card>
  );
}

function PostAction({ label, icon, selected, onPress }: { label: string; icon: React.ReactNode; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-2 rounded-lg px-3 active:opacity-80">
      {icon}
      <Txt weight={selected ? '600' : '500'} className={selected ? 'text-[13px]' : 'text-[13px] text-muted-foreground'}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Feed() {
  const posts = useMilestones();

  return (
    <>
      <StreakCard />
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
  const money = usePrivateMoney(settings.currency);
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
      <Card chart>
        <View className="flex-row items-center justify-between gap-2">
          <Txt className="text-xs text-muted-foreground">{`Total ${noun} this month`}</Txt>
          <EyeButton />
        </View>
        <Txt weight="700" className="text-2xl">
          {money(totalOf(month))}
        </Txt>
        {change !== null && <Txt className="text-xs text-muted-foreground">{`${change > 0 ? '+' : ''}${change}% against last month`}</Txt>}
        <View className="mt-2">
          <Bars
            height={64}
            groups={flowSeries(ofKind, '6months', today).map((p, i) => ({
              label: p.label,
              values: [{ value: p.incomeCents + p.expenseCents, className: i === 5 ? 'bg-primary' : 'bg-border' }],
            }))}
          />
        </View>
      </Card>
      <SearchBar
        className="flex-1"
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
      <TourTarget id="milestones.tabs">
        <SegmentedControl<Tab> options={TABS} value={tab} onValueChange={(next) => router.setParams({ tab: next })} />
      </TourTarget>
      {tab === 'feed' ? <Feed /> : <Ledger key={tab} kind={tab} />}
    </Screen>
  );
}
