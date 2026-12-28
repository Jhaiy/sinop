import React, { useEffect } from "react";
import { Pressable, type GestureResponderEvent } from "react-native";
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Moon, Sun } from "lucide-react-native";
import { cn } from "@/lib/utils";
import { useThemeColors } from "@/components/ui/theme-provider";

export interface ThemeSwitchProps extends Omit<React.ComponentPropsWithoutRef<typeof Pressable>, "onPress"> {
  className?: string;
  isDark: boolean;
  onToggle: (event?: GestureResponderEvent) => void;
  size?: number;
  duration?: number;
}

/** Theme button: the moon (in light) and the sun (in dark) turn into each other. */
export function ThemeSwitch({ className, isDark, onToggle, size = 24, duration = 450, ...props }: ThemeSwitchProps) {
  const colors = useThemeColors();
  const tint = colors.accent;
  const progress = useSharedValue(isDark ? 1 : 0);

  useEffect(() => {
    progress.set(withTiming(isDark ? 1 : 0, { duration, easing: Easing.inOut(Easing.quad) }));
  }, [isDark, duration, progress]);

  const moonStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5], [1, 0], Extrapolation.CLAMP),
    transform: [
      { rotate: `${interpolate(progress.get(), [0, 1], [0, 90])}deg` },
      { scale: interpolate(progress.get(), [0, 1], [1, 0.4], Extrapolation.CLAMP) },
    ],
  }));
  const sunStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.5, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      { rotate: `${interpolate(progress.get(), [0, 1], [-90, 0])}deg` },
      { scale: interpolate(progress.get(), [0, 1], [0.4, 1], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: isDark }}
      accessibilityLabel={isDark ? "Switch to light theme" : "Switch to dark theme"}
      accessible={true}
      className={cn("min-h-12 min-w-12 items-center justify-center", className)}
      {...props}
    >
      <Animated.View style={[{ position: "absolute" }, moonStyle]}>
        <Moon size={size} color={tint} />
      </Animated.View>
      <Animated.View style={sunStyle}>
        <Sun size={size} color={tint} />
      </Animated.View>
    </Pressable>
  );
}
