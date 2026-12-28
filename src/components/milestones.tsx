// Milestones and the logging streak, shown on Home and on the Milestones tab.
import { router } from 'expo-router';
import { ChevronRight, Flame, PiggyBank, Target, TrendingDown, Trophy, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { addDays, formatMoney, loggingStreak, milestones, toDateKey, type Milestone } from '@/lib/finance';
import { useSavedData, type Goal } from '@/lib/store';
import { Card, PressableCard, ProfilePicture, Txt } from './parts';
import { useThemeColors } from './ui/theme-provider';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export type Post = { key: string; when: string; title: string; text: string; percent: number; compare?: boolean; color: string; icon: LucideIcon };

/** Each kind of milestone has its own colour. All of them carry a white icon, on black and on white. */
const LOOKS = {
  spentLess: { color: '#2563eb', icon: TrendingDown },
  budgetKept: { color: '#0d9488', icon: PiggyBank },
  streak: { color: '#ea580c', icon: Flame },
  goalHalfway: { color: '#7c3aed', icon: Target },
  goalReached: { color: '#d97706', icon: Trophy },
};

export function MilestoneBadge({ post, small }: { post: Post; small?: boolean }) {
  const Shape = post.icon;
  return (
    <View className={`items-center justify-center rounded-full ${small ? 'h-6 w-6 border-2 border-card' : 'h-11 w-11'}`} style={{ backgroundColor: post.color }}>
      <Shape size={small ? 12 : 22} color="#ffffff" />
    </View>
  );
}

function describe(milestone: Milestone, goals: Goal[], money: (cents: number) => string): Post {
  const look = LOOKS[milestone.type];
  switch (milestone.type) {
    case 'spentLess':
      return { ...look, key: milestone.type, when: 'This month', title: 'You spent less this month', text: `Spending is down ${milestone.percent}% on the same days last month.`, percent: 100 - milestone.percent, compare: true };
    case 'budgetKept':
      return { ...look, key: milestone.type, when: 'Last week', title: 'Budget kept', text: 'You finished the week under budget.', percent: milestone.percentUsed };
    case 'streak':
      return { ...look, key: milestone.type, when: 'Today', title: `${milestone.days} days in a row`, text: 'You have logged something every day. Keep it going.', percent: 100 };
    default: {
      const name = goals.find((g) => g.id === milestone.goalId)?.name ?? 'savings';
      const reached = milestone.type === 'goalReached';
      return {
        ...look,
        key: `${milestone.type}-${milestone.goalId}`,
        when: 'Savings goal',
        title: reached ? `You reached your ${name} goal` : `Halfway to your ${name} goal`,
        text: `${money(milestone.savedCents)} saved of ${money(milestone.targetCents)}.`,
        percent: Math.min(Math.round((milestone.savedCents / milestone.targetCents) * 100), 100),
      };
    }
  }
}

/** The milestones reached right now, ready to show. */
export function useMilestones(): Post[] {
  const { settings, transactions, goals, goalEntries, budgets } = useSavedData();
  return milestones({ transactions, goals, goalEntries, budgets, today: toDateKey(new Date()) }).map((m) =>
    describe(m, goals, (cents) => formatMoney(cents, settings.currency))
  );
}

/** Home's short version of the newest milestone. Nothing when there is none. */
export function RecentMilestone() {
  // A streak comes last in the list, so it only shows here when there is nothing else: it has its own card.
  const post = useMilestones()[0];
  const colors = useThemeColors();
  if (!post) return null;
  return (
    <PressableCard accessibilityLabel="Open milestones" onPress={() => router.push('/milestones?tab=feed')}>
      <View className="flex-row items-center gap-3">
        <MilestoneBadge post={post} />
        <View className="flex-1">
          <Txt className="text-xs text-muted-foreground">{`Recent milestone · ${post.when}`}</Txt>
          <Txt weight="700" className="text-[15px]">
            {post.title}
          </Txt>
        </View>
        <ChevronRight size={18} color={colors.mutedForeground} />
      </View>
      <Txt className="text-[13px] text-muted-foreground">{post.text}</Txt>
    </PressableCard>
  );
}

/** This week, Monday first, and which of its days have something logged. */
function useWeek() {
  const { transactions } = useSavedData();
  const today = toDateKey(new Date());
  const logged = new Set(transactions.map((t) => t.date));
  const [year, month, date] = today.split('-').map(Number);
  const monday = addDays(today, -((new Date(year, month - 1, date).getDay() + 6) % 7));
  const days = WEEKDAYS.map((letter, i) => ({ letter, day: addDays(monday, i), done: logged.has(addDays(monday, i)) }));
  return { days, today, loggedToday: logged.has(today), streak: loggingStreak(transactions, today) };
}

const RING = 48;

/** One seventh of the ring, clockwise from the top, with a gap after it. */
function segment(index: number): string {
  const point = (degrees: number) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return `${RING / 2 + 22 * Math.cos(angle)} ${RING / 2 + 22 * Math.sin(angle)}`;
  };
  const start = (index * 360) / 7 + 6;
  return `M${point(start)}A22 22 0 0 1 ${point(start + 360 / 7 - 12)}`;
}

/** The profile picture inside this week's streak. Tapping logs today, or opens Profile once that is done. */
export function StreakAvatar() {
  const { settings } = useSavedData();
  const colors = useThemeColors();
  const { days, loggedToday, streak } = useWeek();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${loggedToday ? 'Open profile' : 'Log today'}, ${streak}-day logging streak`}
      className="items-center justify-center active:opacity-70"
      style={{ width: RING, height: RING }}
      onPress={() => router.push(loggedToday ? '/profile' : '/add')}>
      <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
        {days.map(({ day, done }, i) => (
          <Path key={day} d={segment(i)} stroke={done ? LOOKS.streak.color : colors.border} strokeWidth={3} strokeLinecap="round" fill="none" />
        ))}
      </Svg>
      <ProfilePicture name={settings.name} photoUri={settings.photoUri} size={36} />
    </Pressable>
  );
}

/** This week's logged days. */
export function StreakCard() {
  const { days, today, streak } = useWeek();
  return (
    <Card>
      <View className="flex-row items-center gap-2">
        <Flame size={20} color={LOOKS.streak.color} />
        <Txt weight="600">{`${streak}-day logging streak`}</Txt>
      </View>
      <View className="flex-row justify-between">
        {days.map(({ letter, day, done }) => {
          const border = done ? 'border-green bg-green' : day === today ? 'border-foreground' : 'border-border';
          return (
            <View key={day} className="items-center gap-1">
              <View className={`h-8 w-8 rounded-full border ${border}`} />
              <Txt className="text-xs text-muted-foreground">{letter}</Txt>
            </View>
          );
        })}
      </View>
    </Card>
  );
}
