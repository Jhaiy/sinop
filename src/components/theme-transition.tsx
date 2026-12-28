// Changing theme: the new colours grow out of the button in a circle.
import { Canvas, Circle, Group, Image, makeImageFromView, Paint, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';

import { saveSettings, type Settings } from '@/lib/store';

const DURATION = 600;

type Shot = { image: SkImage; theme: Settings['theme']; x: number; y: number };

let start: ((theme: Settings['theme'], x?: number, y?: number) => Promise<void>) | undefined;

/** Saves the theme, spreading it from the point (x, y) of the screen. */
export function switchTheme(theme: Settings['theme'], x?: number, y?: number) {
  if (start) void start(theme, x, y);
  else saveSettings({ theme });
}

const frames = async (count: number) => {
  for (let i = 0; i < count; i++) await new Promise(requestAnimationFrame);
};

/**
 * Wraps the app. A picture of the screen in the old theme is laid on top, the theme changes
 * underneath it, and a growing hole in the picture uncovers the new colours.
 */
export function ThemeTransition({ children }: { children: ReactNode }) {
  const root = useRef<View>(null);
  const busy = useRef(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const radius = useSharedValue(0);
  const { width, height } = useWindowDimensions();
  const [size, setSize] = useState({ width, height });

  useEffect(() => {
    start = async (theme, x = size.width, y = 0) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const image = await makeImageFromView(root);
        if (!image) throw new Error('No picture of the screen');
        radius.set(0);
        setShot({ image, theme, x, y });
      } catch {
        // Without the picture the theme still changes, just at once.
        saveSettings({ theme });
        busy.current = false;
      }
    };
    return () => {
      start = undefined;
    };
  }, [radius, size]);

  useEffect(() => {
    if (!shot) return;
    let timer: ReturnType<typeof setTimeout>;
    void (async () => {
      // The picture has to be on screen before the theme changes under it, or the new colours flash.
      await frames(2);
      saveSettings({ theme: shot.theme });
      await frames(3);
      const corner = Math.hypot(Math.max(shot.x, size.width - shot.x), Math.max(shot.y, size.height - shot.y));
      radius.set(withTiming(corner, { duration: DURATION, easing: Easing.inOut(Easing.cubic) }));
      timer = setTimeout(() => {
        setShot(null);
        busy.current = false;
      }, DURATION + 50);
    })();
    return () => clearTimeout(timer);
  }, [shot, radius, size]);

  return (
    <View style={{ flex: 1 }} onLayout={(event) => setSize(event.nativeEvent.layout)}>
      {/* collapsable={false} keeps this a real native view, which the picture is taken of. */}
      <View ref={root} collapsable={false} style={{ flex: 1 }}>
        {children}
      </View>
      {shot && (
        <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          <Canvas style={{ flex: 1 }}>
            <Group layer={<Paint />}>
              <Image image={shot.image} x={0} y={0} width={size.width} height={size.height} fit="fill" />
              <Circle cx={shot.x} cy={shot.y} r={radius} blendMode="clear" />
            </Group>
          </Canvas>
        </View>
      )}
    </View>
  );
}
