import type { AuthUser } from '@baybridge/shared';
import { appConfig } from './config.js';

const AUTHORIZE_URL = 'https://openapi.zhihu.com/authorize';
const ACCESS_TOKEN_URL = 'https://openapi.zhihu.com/access_token';
const USER_PROFILE_URL = 'https://openapi.zhihu.com/user';

/**
 * Losslessly quote large integer `uid` fields before JSON.parse so 64-bit Zhihu UIDs
 * never lose precision as JS IEEE-754 Numbers (per hackathon-user-profile-api.md).
 */
export function parseJsonWithLosslessUid(rawText: string): Record<string, unknown> {
  const safeText = rawText.replace(/"uid"\s*:\s*(\d{15,})/g, '"uid":"$1"');
  return JSON.parse(safeText) as Record<string, unknown>;
}

export function buildZhihuAuthorizeUrl(): string {
  if (!appConfig.flags.hasZhihuOAuth) {
    throw new Error('Zhihu OAuth is not configured (ZHIHU_OAUTH_APP_ID / ZHIHU_OAUTH_APP_KEY)');
  }
  const params = new URLSearchParams({
    redirect_uri: appConfig.ZHIHU_OAUTH_REDIRECT_URI,
    app_id: appConfig.ZHIHU_OAUTH_APP_ID,
    response_type: 'code',
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeZhihuAuthCode(
  authorizationCode: string
): Promise<{ accessToken: string; expiresIn: number }> {
  if (!appConfig.flags.hasZhihuOAuth) {
    throw new Error('Zhihu OAuth credentials are missing');
  }
  const form = new URLSearchParams({
    app_id: appConfig.ZHIHU_OAUTH_APP_ID,
    app_key: appConfig.ZHIHU_OAUTH_APP_KEY,
    grant_type: 'authorization_code',
    redirect_uri: appConfig.ZHIHU_OAUTH_REDIRECT_URI,
    code: authorizationCode,
  });

  const res = await fetch(ACCESS_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    signal: AbortSignal.timeout(12000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Zhihu access_token HTTP ${res.status}`);
  }
  const json = JSON.parse(text) as {
    access_token?: string;
    expires_in?: number;
    code?: number;
    data?: { access_token?: string; expires_in?: number };
  };
  // Per verified OAuth spec: code === 20000 is success; always check access_token directly.
  const accessToken = json.access_token ?? json.data?.access_token;
  const expiresIn = json.expires_in ?? json.data?.expires_in ?? 3600;
  if (!accessToken) {
    throw new Error('Zhihu OAuth response missing access_token');
  }
  return { accessToken, expiresIn };
}

export async function fetchZhihuUserProfile(accessToken: string): Promise<AuthUser> {
  const res = await fetch(USER_PROFILE_URL, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Zhihu /user HTTP ${res.status}`);
  }
  const parsed = parseJsonWithLosslessUid(raw);
  const payload =
    parsed.data && typeof parsed.data === 'object'
      ? (parsed.data as Record<string, unknown>)
      : parsed;

  const uid = payload.uid ? String(payload.uid) : '';
  const hashId = typeof payload.hash_id === 'string' ? payload.hash_id : '';
  const id = uid || hashId;
  if (!id) {
    throw new Error('Zhihu /user returned invalid or empty user identity');
  }
  return {
    id,
    fullname: typeof payload.fullname === 'string' && payload.fullname ? payload.fullname : '知乎用户',
    avatarUrl: typeof payload.avatar_path === 'string' ? payload.avatar_path : undefined,
    headline: typeof payload.headline === 'string' ? payload.headline : undefined,
    provider: 'zhihu',
  };
}
