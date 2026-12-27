import { router, Tabs, type Href } from 'expo-router';
import { ArrowLeftRight, ChartPie, House, PiggyBank, Plus, Target, Trophy, User, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/parts';
import { TabBar, TabBarItem } from '@/components/ui/tab-bar';
import { useThemeColors } from '@/components/ui/theme-provider';

const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: 'Home', icon: House },
  milestones: { label: 'Milestones', icon: Trophy },
  budgets: { label: 'Budgets', icon: ChartPie },
  profile: { label: 'Profile', icon: User },
};

const QUICK_ACTIONS: { title: string; hint: string; icon: LucideIcon; href: Href }[] = [
  { title: 'New goal', hint: 'Set a target to save for', icon: Target, href: '/goal' },
  { title: 'Add money to a goal', hint: 'Track what you have saved', icon: PiggyBank, href: '/add?type=goal' },
  { title: 'Add transaction', hint: 'Income or expense', icon: ArrowLeftRight, href: '/add' },
];

function QuickAddMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  if (!open) return null;
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/50" accessibilityLabel="Close menu" onPress={onClose} />
      <View className="absolute inset-x-4 gap-2" style={{ bottom: insets.bottom + 16 }}>
        {QUICK_ACTIONS.map(({ title, hint, icon: ActionIcon, href }) => (
          <Pressable
            key={title}
            accessibilityRole="button"
            className="min-h-16 flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4"
            onPress={() => {
              onClose();
              router.push(href);
            }}>
            <ActionIcon color={colors.foreground} size={22} />
            <View>
              <Txt weight="600">{title}</Txt>
              <Txt className="text-xs text-muted-foreground">{hint}</Txt>
            </View>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          className="h-14 w-14 items-center justify-center self-center rounded-full bg-primary">
          <X color={colors.primaryForeground} />
        </Pressable>
      </View>
    </Modal>
  );
}

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The four tabs, with the "+" button that opens the quick-add menu in the middle. */
function BottomBar({ state, navigateToTab }: TabBarProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);

  const items = state.routes.map((route, index) => {
    const { label, icon: TabIcon } = TABS[route.name];
    const active = state.index === index;
    return (
      <TabBarItem
        key={route.key}
        active={active}
        accessibilityLabel={label}
        icon={<TabIcon color={active ? colors.foreground : colors.mutedForeground} size={24} />}
        onPress={() => navigateToTab(route.key)}
      />
    );
  });

  return (
    <>
      <TabBar style={{ paddingBottom: insets.bottom + 8 }}>
        {items.slice(0, 2)}
        <TabBarItem
          accessibilityLabel="Add"
          accessibilityRole="button"
          icon={
            <View className="h-12 w-12 items-center justify-center rounded-full bg-primary">
              <Plus color={colors.primaryForeground} />
            </View>
          }
          onPress={() => setMenuOpen(true)}
        />
        {items.slice(2)}
      </TabBar>
      <QuickAddMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BottomBar {...props} />}>
      {Object.keys(TABS).map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
