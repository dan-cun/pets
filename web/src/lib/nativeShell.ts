import { Capacitor } from '@capacitor/core';

/**
 * Android 套壳四件事：状态栏配色、启动屏收尾、演示常亮、返回键。
 * Web / H5 下直接返回空清理函数。
 */
export async function initNativeShell(onBack: () => boolean): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};

  const cleanups: Array<() => void> = [];
  // 返回键优先注册，不因状态栏/启动屏等装饰插件失败而失效。
  try {
    const { App } = await import('@capacitor/app');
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
    // 原生插件缺失时保持浏览器路径。
  }
  await Promise.allSettled([
    import('@capacitor/status-bar').then(async ({ StatusBar, Style }) => {
      await StatusBar.setStyle({ style: Style.Dark });
    }),
    import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide()),
    import('@capacitor-community/keep-awake').then(async ({ KeepAwake }) => {
      await KeepAwake.keepAwake();
      cleanups.push(() => { void KeepAwake.allowSleep().catch(() => {}); });
    }),
  ]);

  return () => {
    for (const cleanup of cleanups.reverse()) cleanup();
  };
}
