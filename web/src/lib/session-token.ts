const STORAGE_KEY = 'bb_session_token';

/** 会话 token 与 Cookie 等价；APK/WebView 无法携带第三方 Cookie 时靠它鉴权。 */
export function getSessionToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, token);
  } catch {
    /* 隐私模式下存储不可用，退化为仅 Cookie */
  }
}

export function clearSessionToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
