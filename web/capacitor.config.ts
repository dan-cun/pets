import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.baybridge.pet',
  appName: '宠物行李箱',
  webDir: 'dist-android',
  backgroundColor: '#f6ecdc',
  android: {
    allowMixedContent: process.env.ANDROID_ALLOW_HTTP === 'true',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: '#f6ecdc',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#f6ecdc',
      overlaysWebView: true,
    },
  },
};

export default config;
