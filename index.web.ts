// Two things must load before any screen is imported: Skia, which draws the charts, and the SQLite
// worker, because the saved data is read straight away and without waiting.
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { openDatabaseAsync } from 'expo-sqlite';

async function start() {
  await Promise.all([
    LoadSkiaWeb({ locateFile: (file) => `/${file}` }),
    openDatabaseAsync(':memory:').then((database) => database.closeAsync()),
  ]);
  require('expo-router/entry');
}

void start();
