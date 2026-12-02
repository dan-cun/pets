import { randomBytes, randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { API_ROUTES, type AuthUser } from '@baybridge/shared';
import { appConfig } from '../core/config.js';
import { sessionStore, type StoredSession } from '../core/db.js';
import {
  buildZhihuAuthorizeUrl,
  exchangeZhihuAuthCode,
  fetchZhihuUserProfile,
} from '../core/zhihu-oauth.js';

export const SESSION_COOKIE = 'bb_session';
const OAUTH_STATE_COOKIE = 'bb_oauth_state';

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    // 以站点协议为准：HTTP 部署时 Secure Cookie 会被浏览器丢弃
    secure: appConfig.APP_ORIGIN.startsWith('https://'),
    sameSite: 'Lax' as const,
    path: '/',
    maxAge,
  };
}

function sessionIdOf(c: Context): string | null {
  const bearer = c.req.header('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  return bearer?.trim() || getCookie(c, SESSION_COOKIE) || null;
}

export function readSession(c: Context): StoredSession | null {
  const sessionId = sessionIdOf(c);
  if (!sessionId) return null;
  return sessionStore.get(sessionId);
}

export const authRoutes = new Hono();

authRoutes.get(API_ROUTES.AUTH_ME, (c) => {
  const session = readSession(c);
  return c.json({ user: session?.user ?? null });
});

authRoutes.get(API_ROUTES.AUTH_ZHIHU_LOGIN, (c) => {
  if (!appConfig.flags.hasZhihuOAuth) {
    return c.redirect(`${appConfig.APP_ORIGIN}/?auth_error=oauth_not_configured`);
  }
  const state = randomBytes(16).toString('hex');
  setCookie(c, OAUTH_STATE_COOKIE, state, cookieOptions(600));
  return c.redirect(buildZhihuAuthorizeUrl() + `&state=${state}`);
});

authRoutes.get(API_ROUTES.AUTH_ZHIHU_CALLBACK, async (c) => {
  const code = c.req.query('code') ?? c.req.query('authorization_code');
  const state = c.req.query('state');
  const expectedState = getCookie(c, OAUTH_STATE_COOKIE);
  deleteCookie(c, OAUTH_STATE_COOKIE, { path: '/' });

  if (!code) {
    return c.redirect(`${appConfig.APP_ORIGIN}/?auth_error=missing_code`);
  }
  if (expectedState && state !== expectedState) {
    return c.redirect(`${appConfig.APP_ORIGIN}/?auth_error=state_mismatch`);
  }

  try {
    const { accessToken } = await exchangeZhihuAuthCode(code);
    const user = await fetchZhihuUserProfile(accessToken);
    const session = sessionStore.create(user, accessToken);
    setCookie(c, SESSION_COOKIE, session.sessionId, cookieOptions(86400 * 7));
    return c.redirect(`${appConfig.APP_ORIGIN}/?auth=ok`);
  } catch (err) {
    const reason = err instanceof Error ? encodeURIComponent(err.message) : 'oauth_failed';
    return c.redirect(`${appConfig.APP_ORIGIN}/?auth_error=${reason}`);
  }
});

authRoutes.post(API_ROUTES.AUTH_MOCK_LOGIN, async (c) => {
  if (!appConfig.flags.allowMockOAuth) {
    return c.json({ error: 'MOCK_LOGIN_DISABLED' }, 403);
  }
  const body = (await c.req.json().catch(() => ({}))) as { fullname?: string };
  const user: AuthUser = {
    id: `mock-${randomUUID()}`,
    fullname: body.fullname?.trim() || '湾区体验官',
    headline: '本地演示账号（Mock OAuth）',
    provider: 'mock',
  };
  const session = sessionStore.create(user, null);
  setCookie(c, SESSION_COOKIE, session.sessionId, cookieOptions(86400 * 7));
  // token 与 Cookie 等价，供 APK / 跨站 WebView 使用（无法携带第三方 Cookie）
  return c.json({ user, token: session.sessionId });
});

authRoutes.post(API_ROUTES.AUTH_LOGOUT, (c) => {
  const sessionId = sessionIdOf(c);
  if (sessionId) sessionStore.delete(sessionId);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});
