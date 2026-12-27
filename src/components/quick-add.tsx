// The menu that pops up out of the "+" tab.
import { router, type Href } from 'expo-router';
import { PiggyBank, Plus, Target, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { cn } from '@/lib/utils';
import { Txt } from './parts';
import { useThemeColors } from './ui/theme-provider';

const ACTIONS: { title: string; hint: string; icon: LucideIcon; href: Href; primary?: boolean }[] = [
  { title: 'New goal', hint: 'Set a target to save for', icon: Target, href: '/goal' },
  { title: 'Add money to a goal', hint: 'Track what you have saved', icon: PiggyBank, href: '/add?type=goal' },
  { title: 'Add transaction', hint: 'Income or expense', icon: Plus, href: '/add', primary: true },
];
const OPEN_MS = 220;
const CLOSE_MS = 180;
const ROW = 72;
/** How far the whole deck rises while it appears. */
const LIFT = 16;

/** One card. They start stacked like a deck just above the "+" and slide apart upwards, without bouncing. */
function Action({ open, order, onPress, title, hint, primary, icon: ActionIcon }: {
  open: boolean;
  order: number;
  onPress: () => void;
  title: string;
  hint: string;
  icon: LucideIcon;
  primary?: boolean;
}) {
  const colors = useThemeColors();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(open ? 1 : 0, { duration: open ? OPEN_MS : CLOSE_MS, easing: Easing.out(Easing.cubic) }));
  }, [open, progress]);
  const dealing = useAnimatedStyle(() => {
    const left = 1 - progress.get();
    return {
      opacity: Math.min(progress.get() * 2, 1),
      // Cards further back in the deck are a little narrower.
      transform: [{ translateY: left * (order * ROW + LIFT) }, { scale: 1 - left * order * 0.04 }],
    };
  });

  // The bottom card is on top of the deck.
  return (
    <Animated.View style={[{ zIndex: ACTIONS.length - order }, dealing]}>
      <Pressable
        accessibilityRole="button"
        className={cn('min-h-16 flex-row items-center gap-3.5 rounded-[14px] border border-border px-4 active:opacity-80', primary ? 'bg-primary' : 'bg-muted')}
        onPress={onPress}>
        <ActionIcon color={primary ? colors.primaryForeground : colors.foreground} size={24} />
        <View>
          <Txt weight="600" className={cn(primary && 'text-primary-foreground')}>{title}</Txt>
          <Txt className={cn('text-xs', primary ? 'text-primary-foreground' : 'text-muted-foreground')}>{hint}</Txt>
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
