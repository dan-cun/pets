import { Capacitor } from '@capacitor/core';

/**
 * Android 套壳四件事：状态栏配色、启动屏收尾、演示常亮、返回键。
 * Web / H5 下直接返回空清理函数。
 */
export async function initNativeShell(onBack: () => boolean): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};

  const cleanups: Array<() => void> = [];
  try {
    const [{ StatusBar, Style }, { SplashScreen }, { KeepAwake }, { App }] = await Promise.all([
      import('@capacitor/status-bar'),
      import('@capacitor/splash-screen'),
      import('@capacitor-community/keep-awake'),
      import('@capacitor/app'),
    ]);

    await StatusBar.setStyle({ style: Style.Dark });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#f6ecdc' });
    }
    await SplashScreen.hide().catch(() => {});
    await KeepAwake.keepAwake().catch(() => {});
    cleanups.push(() => {
      void KeepAwake.allowSleep().catch(() => {});
    });

    const backListener = await App.addListener('backButton', () => {
      if (onBack()) return;
      if (window.confirm('退出宠物行李箱？')) {
        void App.exitApp();
      }
    });
    cleanups.push(() => {
      void backListener.remove();
    });
  } catch {
    // 原生插件不可用时保持 Web 行为，不影响 H5。
  }

  return () => {
    for (const cleanup of cleanups.reverse()) cleanup();
  };
}
