// Plain column charts, drawn as in the design.
import { View } from 'react-native';

import { Txt } from './parts';

export type BarGroup = { label: string; values: { value: number; className: string }[] };

/** One column per value, scaled to the tallest. A zero still shows a sliver. */
export function Bars({ groups, height, gap = 'gap-2.5' }: { groups: BarGroup[]; height: number; gap?: string }) {
  const top = Math.max(1, ...groups.flatMap((group) => group.values.map((bar) => bar.value)));
  return (
    <View className="gap-1.5">
      <View className={`flex-row items-end ${gap}`} style={{ height }}>
        {groups.map((group, i) => (
          <View key={i} className="h-full flex-1 flex-row items-end justify-center gap-1">
            {group.values.map((bar, j) => (
              <View key={j} className={`flex-1 rounded-t-md ${bar.className}`} style={{ height: Math.max((bar.value / top) * height, 2) }} />
            ))}
          </View>
        ))}
      </View>
      <View className={`flex-row ${gap}`}>
        {groups.map((group, i) => (
          <Txt key={i} className="flex-1 text-center text-xs text-muted-foreground">
            {group.label}
          </Txt>
        ))}
      </View>
    </View>
  );
}
