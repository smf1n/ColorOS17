import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oppo.coloros17.findx9ultra',
  appName: 'ColorOS 17 · Find X9 Ultra',
  webDir: '.',
  server: {
    androidScheme: 'https'
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#0a0e1a'
  }
};

export default config;
