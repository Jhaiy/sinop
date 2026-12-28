// The design's "squircle" corners. React Native only draws circular corners on Android,
// so the shape is drawn behind the content instead.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useThemeColors } from './ui/theme-provider';

type ThemeColor = keyof ReturnType<typeof useThemeColors>;

/** How far the curve's handles reach into the corner. A circle is 0.55; this matches CSS `squircle`. */
const HANDLE = 0.91;

/** A rectangle with superellipse corners, inset so a 1px line is not cut off. */
export function squirclePath(width: number, height: number, radius: number): string {
  const [left, top, right, bottom] = [1, 1, width - 1, height - 1];
  const r = Math.max(0, Math.min(radius, (right - left) / 2, (bottom - top) / 2));
  const k = r * (1 - HANDLE);
  return [
    `M${left + r} ${top}H${right - r}`,
    `C${right - k} ${top} ${right} ${top + k} ${right} ${top + r}V${bottom - r}`,
    `C${right} ${bottom - k} ${right - k} ${bottom} ${right - r} ${bottom}H${left + r}`,
    `C${left + k} ${bottom} ${left} ${bottom - k} ${left} ${bottom - r}V${top + r}`,
    `C${left} ${top + k} ${left + k} ${top} ${left + r} ${top}Z`,
  ].join('');
}

/** The background of a chart card. Put it first, so the content is drawn on top of it. */
export function Squircle({ fill, stroke }: { fill: ThemeColor; stroke: ThemeColor }) {
  const colors = useThemeColors();
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]} onLayout={(event) => setSize(event.nativeEvent.layout)}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Path d={squirclePath(width, height, 26)} fill={colors[fill]} stroke={colors[stroke]} strokeWidth={1} />
        </Svg>
      )}
    </View>
  );
}
