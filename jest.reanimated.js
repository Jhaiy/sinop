// The mock shipped with Reanimated 4.7 fails to load under Jest, so this stands in for what the UI uses.
const { View, Text, ScrollView } = require('react-native');

const identity = (value) => value;

module.exports = {
  __esModule: true,
  default: { View, Text, ScrollView, createAnimatedComponent: identity },
  useSharedValue: (initial) => {
    const shared = { value: initial, get: () => shared.value, set: (next) => void (shared.value = next) };
    return shared;
  },
  useAnimatedStyle: () => ({}),
  useAnimatedProps: () => ({}),
  useDerivedValue: (compute) => ({ value: compute() }),
  useAnimatedReaction: () => {},
  useEvent: () => () => {},
  withTiming: identity,
  withSpring: identity,
  withDelay: (_, value) => value,
  runOnJS: identity,
  interpolate: () => 0,
  Extrapolation: { CLAMP: 'clamp' },
  Easing: { inOut: identity, out: identity, in: identity, quad: identity, cubic: identity, linear: identity },
};
module.exports.withRepeat = identity;
module.exports.FadeInDown = { delay: () => ({ duration: () => undefined }) };
module.exports.SlideInDown = { duration: () => ({ easing: () => undefined }) };
