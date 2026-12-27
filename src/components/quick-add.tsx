// The menu that pops up out of the "+" tab.
import { router, type Href } from 'expo-router';
import { ArrowLeftRight, PiggyBank, Target, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { Txt } from './parts';
import { useThemeColors } from './ui/theme-provider';

const ACTIONS: { title: string; hint: string; icon: LucideIcon; href: Href }[] = [
  { title: 'New goal', hint: 'Set a target to save for', icon: Target, href: '/goal' },
  { title: 'Add money to a goal', hint: 'Track what you have saved', icon: PiggyBank, href: '/add?type=goal' },
  { title: 'Add transaction', hint: 'Income or expense', icon: ArrowLeftRight, href: '/add' },
];
const STAGGER_MS = 40;
const CLOSE_MS = 180;
const ROW = 72;

/** One card. It grows out of the "+" below it, the nearest card first. */
function Action({ open, order, onPress, title, hint, icon: ActionIcon }: {
  open: boolean;
  order: number;
  onPress: () => void;
  title: string;
  hint: string;
  icon: LucideIcon;
}) {
  const colors = useThemeColors();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      open
        ? withDelay(order * STAGGER_MS, withSpring(1, { damping: 18, stiffness: 220 }))
        : withTiming(0, { duration: CLOSE_MS })
    );
  }, [open, order, progress]);
  const popping = useAnimatedStyle(() => ({
    opacity: Math.min(progress.get(), 1),
    transform: [{ translateY: (1 - progress.get()) * (order + 1) * ROW }, { scale: 0.2 + 0.8 * progress.get() }],
  }));

  return (
    <Animated.View style={[{ transformOrigin: 'bottom' }, popping]}>
      <Pressable
        accessibilityRole="button"
        className="min-h-16 flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 active:opacity-80"
        onPress={onPress}>
        <ActionIcon color={colors.foreground} size={22} />
        <View>
          <Txt weight="600">{title}</Txt>
          <Txt className="text-xs text-muted-foreground">{hint}</Txt>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Drawn above the tab bar rather than in a Modal, so the "+" stays in place and turns into the close button.
 * Android only delivers touches inside a parent's bounds, hence the full-height box.
 */
export function QuickAddMenu({ open, barHeight, onClose }: { open: boolean; barHeight: number; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const dim = useSharedValue(0);
  // Stays on screen after closing until the closing animation has played.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);

  useEffect(() => {
    dim.set(withTiming(open ? 1 : 0, { duration: CLOSE_MS }));
    if (open) {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => back.remove();
    }
    const timer = setTimeout(() => setShown(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open, onClose, dim]);
  const dimming = useAnimatedStyle(() => ({ opacity: dim.get() }));

  if (!shown) return null;
  return (
    <View
      className="absolute inset-x-0"
      style={{ bottom: barHeight, height: height - barHeight, pointerEvents: open ? 'box-none' : 'none' }}>
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }, dimming]}>
        <Pressable className="flex-1 bg-black/50" accessibilityLabel="Close menu" onPress={onClose} />
      </Animated.View>
      <View className="flex-1 justify-end gap-2 p-4" style={{ pointerEvents: 'box-none' }}>
        {ACTIONS.map(({ href, ...action }, index) => (
          <Action
            key={action.title}
            {...action}
            open={open}
            order={ACTIONS.length - 1 - index}
            onPress={() => {
              onClose();
              router.push(href);
            }}
          />
        ))}
      </View>
    </View>
  );
}
