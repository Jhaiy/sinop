// Draws the toast at the top of the screen. The look and timings follow Sileo (sileo.aaryan.design).
import { Check, CircleAlert, Info, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { MOCK_TOAST, USE_MOCK_DATA } from '@/lib/overrides';
import { dismissToast, showToast, TOAST_HEIGHT, toastShape, useToast, type Toast, type ToastState } from '@/lib/toast';

import { Txt } from './parts';
import { useThemeColors } from './ui/theme-provider';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const STATES: Record<ToastState, { color: string; icon: LucideIcon }> = {
  success: { color: '#22c55e', icon: Check },
  error: { color: '#ef4444', icon: X },
  warning: { color: '#eab308', icon: CircleAlert },
  info: { color: '#0ea5e9', icon: Info },
};

const OPEN_AFTER_MS = 150;
const CLOSE_AFTER_MS = 4000;
const LEAVE_AFTER_MS = 6000;
const EXIT_MS = 300;
const SPRING = { duration: 600, dampingRatio: 0.75 };
const MAX_WIDTH = 350;
const SWIPE_TO_DISMISS = 30;

function ToastCard({ toast }: { toast: Toast }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width - 24, MAX_WIDTH);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Measured on screen. The starting values only last until the first layout.
  const [headerWidth, setHeaderWidth] = useState(160);
  const [contentHeight, setContentHeight] = useState(56);
  const { color, icon: StateIcon } = STATES[toast.state];
  const canOpen = Boolean(toast.description);

  const shown = useSharedValue(0);
  const progress = useSharedValue(0);
  const pillWidth = useSharedValue(headerWidth);

  useEffect(() => {
    const timers = [
      setTimeout(() => setOpen(true), OPEN_AFTER_MS),
      setTimeout(() => setOpen(false), CLOSE_AFTER_MS),
      setTimeout(() => setLeaving(true), LEAVE_AFTER_MS),
      setTimeout(() => dismissToast(toast.id), LEAVE_AFTER_MS + EXIT_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [toast.id]);

  useEffect(() => {
    shown.set(leaving ? withTiming(0, { duration: EXIT_MS }) : withSpring(1, SPRING));
    progress.set(withSpring(open && canOpen && !leaving ? 1 : 0, SPRING));
    pillWidth.set(withSpring(headerWidth, SPRING));
  }, [open, canOpen, leaving, headerWidth, shown, progress, pillWidth]);

  const entrance = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: (shown.get() - 1) * 12 }, { scale: 0.95 + shown.get() * 0.05 }],
  }));
  const shape = useAnimatedProps(() => ({ d: toastShape(width, pillWidth.get(), contentHeight, progress.get()) }));
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, progress.get() * 2 - 1)) }));

  // Created once, so a re-render in the middle of a swipe does not lose it.
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) => gesture.dy < -8,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy >= -SWIPE_TO_DISMISS) return;
        setLeaving(true);
        // Removing by id does nothing if another toast has taken this one's place.
        setTimeout(() => dismissToast(toast.id), EXIT_MS);
      },
    }),
  );

  return (
    <View pointerEvents="box-none" className="absolute inset-x-0 items-center" style={{ top: insets.top + 8 }}>
      <Animated.View {...swipe.panHandlers} style={[{ width }, entrance]} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Pressable onPress={() => setOpen(!open)} style={{ height: open && canOpen ? TOAST_HEIGHT + contentHeight : TOAST_HEIGHT }}>
          <Svg width={width} height={TOAST_HEIGHT + contentHeight + 24} style={{ position: 'absolute' }} pointerEvents="none">
            <AnimatedPath animatedProps={shape} fill={colors.foreground} />
          </Svg>

          <View className="items-center justify-center" style={{ height: TOAST_HEIGHT }}>
            <View
              className="flex-row items-center gap-2 px-3"
              style={{ maxWidth: width }}
              onLayout={(event) => setHeaderWidth(Math.ceil(event.nativeEvent.layout.width))}>
              <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: `${color}33` }}>
                <StateIcon color={color} size={16} />
              </View>
              <Txt weight="600" className="shrink text-sm" style={{ color }} numberOfLines={1}>
                {toast.title}
              </Txt>
            </View>
          </View>

          {canOpen && (
            <Animated.View
              className="absolute inset-x-0 px-4 pb-4 pt-3"
              style={[{ top: TOAST_HEIGHT }, fade]}
              onLayout={(event) => setContentHeight(Math.ceil(event.nativeEvent.layout.height))}>
              <Txt className="text-sm" style={{ color: colors.background, opacity: 0.7 }} numberOfLines={3}>
                {toast.description}
              </Txt>
            </Animated.View>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function Toaster() {
  const toast = useToast();

  useEffect(() => {
    if (__DEV__ && USE_MOCK_DATA && MOCK_TOAST) showToast(MOCK_TOAST);
  }, []);

  // A new key for each toast restarts its timers and animation.
  return toast ? <ToastCard key={toast.id} toast={toast} /> : null;
}
