import { Tabs } from 'expo-router';
import { ChartPie, House, Plus, Trophy, User, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QuickAddMenu } from '@/components/quick-add';
import { TourTarget } from '@/components/tour';
import { TabBar, TabBarItem } from '@/components/ui/tab-bar';
import { useThemeColors } from '@/components/ui/theme-provider';
import { useSavedData } from '@/lib/store';

const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: 'Home', icon: House },
  milestones: { label: 'Milestones', icon: Trophy },
  budgets: { label: 'Plans', icon: ChartPie },
  profile: { label: 'Profile', icon: User },
};

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The "+" in the middle of the bar. It turns into a cross while the menu is open. */
function AddIcon({ open }: { open: boolean }) {
  const colors = useThemeColors();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withTiming(open ? 45 : 0, { duration: 200 }));
  }, [open, turn]);
  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));
  return (
    <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-primary">
      <Animated.View style={turning}>
        <Plus color={colors.primaryForeground} />
      </Animated.View>
    </View>
  );
}

/** The four tabs, with the "+" button that opens the quick-add menu in the middle. */
function BottomBar({ state, navigateToTab }: TabBarProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const { photoUri } = useSavedData().settings;

  const items = state.routes.map((route, index) => {
    const { label, icon: TabIcon } = TABS[route.name];
    const active = state.index === index;
    return (
      <TabBarItem
        key={route.key}
        active={active}
        accessibilityLabel={label}
        icon={
          // The current tab sits on a round grey patch.
          <View className={active ? 'h-12 w-12 items-center justify-center rounded-full bg-border' : 'h-12 w-12 items-center justify-center'}>
            {route.name === 'profile' && photoUri ? (
              <Image source={{ uri: photoUri }} style={{ width: 28, height: 28, borderRadius: 14, opacity: active ? 1 : 0.7 }} />
            ) : (
              <TabIcon color={active ? colors.foreground : colors.mutedForeground} size={24} />
            )}
          </View>
        }
        onPress={() => {
          setMenuOpen(false);
          navigateToTab(route.key);
        }}
      />
    );
  });

  return (
    <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {/* Sits above the bar, over the screen. */}
      <QuickAddMenu open={menuOpen} barHeight={height} onClose={() => setMenuOpen(false)} />
      <TabBar style={{ paddingBottom: insets.bottom + 8 }}>
        {items.slice(0, 2)}
        <TabBarItem
          accessibilityLabel={menuOpen ? 'Close' : 'Add'}
          accessibilityRole="button"
          accessibilityState={{ expanded: menuOpen }}
          icon={
            <TourTarget id="home.add">
              <AddIcon open={menuOpen} />
            </TourTarget>
          }
          onPress={() => setMenuOpen(!menuOpen)}
        />
        {items.slice(2)}
      </TabBar>
    </View>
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
