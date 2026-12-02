import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.baybridge.pet',
  appName: '宠物行李箱',
  webDir: 'dist',
  backgroundColor: '#f6ecdc',
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: '#f6ecdc',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#f6ecdc',
      overlaysWebView: false,
    },
  },
};

export default config;
