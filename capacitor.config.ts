import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.finkeep.app',
  appName: 'FinKeep',
  webDir: 'out',
  server: {
    // This is required for live-reload to work with Next.js
    // and is ignored during the native app build process.
    url: 'http://192.168.0.101:9002', // Replace with your computer's local IP address
    cleartext: true,
  },
};

export default config;
