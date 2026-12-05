const STORAGE_KEY = 'bb_session_token';
let memoryToken: string | null = null;

/** 同源浏览器优先 HttpOnly Cookie；只有原生或跨站 API 才需要 Bearer。 */
export function shouldUseBearerSession(): boolean {
  const capacitor = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (capacitor?.isNativePlatform?.()) return true;
  const base = import.meta.env.VITE_API_BASE;
  if (!base) return false;
  try { return new URL(base, location.href).origin !== location.origin; } catch { return false; }
}

/** 会话 token 与 Cookie 等价；APK/WebView 无法携带第三方 Cookie 时靠它鉴权。 */
export function getSessionToken(): string | null {
  if (!shouldUseBearerSession()) return null;
  try {
    memoryToken = localStorage.getItem(STORAGE_KEY);
    return memoryToken;
  } catch {
    return memoryToken;
  }
}

export function setSessionToken(token: string): void {
  if (!shouldUseBearerSession()) { clearSessionToken(); return; }
  memoryToken = token;
  try {
    localStorage.setItem(STORAGE_KEY, token);
  } catch {
    /* 隐私模式下存储不可用，退化为仅 Cookie */
  }
}

export function clearSessionToken(): void {
  memoryToken = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
