/* global jest */
// In-memory stand-ins for the native modules the screens use.
const mockStorage = new Map();
globalThis.mockStorage = mockStorage;

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key) => globalThis.mockStorage.get(key) ?? null,
    setItemSync: (key, value) => void globalThis.mockStorage.set(key, value),
  },
}));

jest.mock('@expo-google-fonts/geist', () => ({ useFonts: () => [true, null] }));
jest.mock('uniwind', () => ({ Uniwind: { setTheme: jest.fn() } }));
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// Taking a picture of the screen needs a device, so the theme changes at once in tests.
jest.mock('@shopify/react-native-skia', () => ({ makeImageFromView: () => Promise.reject(new Error('No device')) }));

// The charts draw with Skia, which needs a device. Tests check the numbers around them.
function mockChart(testID) {
  const { View } = require('react-native');
  const Chart = () => <View testID={testID} />;
  return { AreaChart: Chart, BarChart: Chart, PieChart: Chart, RadialChart: Chart };
}
jest.mock('@/components/ui/area-chart', () => mockChart('area-chart'));
jest.mock('@/components/ui/bar-chart', () => mockChart('bar-chart'));
jest.mock('@/components/ui/pie-chart', () => mockChart('pie-chart'));
jest.mock('@/components/ui/radial-chart', () => mockChart('radial-chart'));

// Swiping needs the native gesture and animation runtime. This draws the row and keeps its callbacks.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: (props) => require('react').createElement(View, props) };
});

// Walkthroughs would cover every screen under test. tour.test.tsx turns them back on.
jest.mock('@/lib/overrides', () => ({ ...jest.requireActual('@/lib/overrides'), SHOW_TOURS: false }));
