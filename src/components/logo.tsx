// The Sinop mark, an S coin going into a jar (wireframe logo concept "B. Coin drop").
// The app icons in assets/images are rendered from the same paths.
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// A solid disc with the S left open (fill rule "evenodd").
const COIN = 'M50 8a26 26 0 1 1 0 52a26 26 0 1 1 0-52ZM50.59 49Q45.01 49 41.83 46.25Q38.66 43.5 38.34 38.89L44.52 38.61Q44.89 41.16 46.38 42.53Q47.88 43.91 50.67 43.91Q52.93 43.91 54.2 43.08Q55.48 42.25 55.48 40.59Q55.48 39.58 54.99 38.83Q54.51 38.08 53.13 37.46Q51.76 36.83 49.09 36.22Q45.41 35.37 43.17 34.32Q40.92 33.27 39.91 31.68Q38.9 30.08 38.9 27.65Q38.9 25.11 40.18 23.14Q41.45 21.18 43.87 20.09Q46.3 19 49.66 19Q53.21 19 55.68 20.25Q58.15 21.51 59.52 23.69Q60.9 25.87 61.22 28.7L55.07 29.03Q54.83 26.8 53.44 25.45Q52.04 24.09 49.58 24.09Q47.47 24.09 46.28 25.02Q45.09 25.95 45.09 27.45Q45.09 28.5 45.61 29.21Q46.14 29.92 47.43 30.44Q48.73 30.97 51.07 31.45Q55.07 32.26 57.38 33.49Q59.68 34.73 60.67 36.43Q61.66 38.12 61.66 40.31Q61.66 42.98 60.31 44.94Q58.96 46.9 56.47 47.95Q53.98 49 50.59 49Z';

export function Logo({ size, color }: { size: number; color: string }) {
  const stroke = { fill: 'none', stroke: color, strokeWidth: 9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Sinop logo">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={COIN} fill={color} fillRule="evenodd" />
        <Path d="M18 66H31M69 66H82" {...stroke} />
        <Path d="M24 66C24 80 35 88 50 88C65 88 76 80 76 66" {...stroke} />
      </Svg>
    </View>
  );
}
