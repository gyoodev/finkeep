import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.finkeep.app',
  appName: 'FinKeep',
  webDir: 'out',
  backgroundColor: '#f2faf5',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  android: {
    backgroundColor: '#f2faf5',
  },
  ios: {
    backgroundColor: '#f2faf5',
    contentInset: 'automatic',
  },
};

export default config;
