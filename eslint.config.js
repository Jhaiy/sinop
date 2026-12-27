// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Chart sources copied from AniUI. They assign Reanimated shared values, which these rules reject.
    files: ['src/components/ui/*-chart.tsx'],
    rules: { 'react-hooks/immutability': 'off', 'react-hooks/exhaustive-deps': 'off' },
  },
]);
