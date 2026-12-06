import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { getConnInfo } from '@hono/node-server/conninfo';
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
  const session = sessionStore.get(sessionId);
  const expectedOwner = c.req.header('x-workspace-owner');
  return session && (!expectedOwner || expectedOwner === session.user.id) ? session : null;
}

export const authRoutes = new Hono();

const guestBudget = new Map<string, { count: number; until: number }>();
authRoutes.get(API_ROUTES.AUTH_GUEST, (c) => {
  c.header('Cache-Control', 'private, no-store');
  const session = readSession(c);
  if (!session) return c.json({ error: 'UNAUTHORIZED', message: '请先进入游客工作区。' }, 401);
  return c.json({ user: session.user, expiresAt: session.expiresAt });
});

authRoutes.post(API_ROUTES.AUTH_GUEST, async (c) => {
  c.header('Cache-Control', 'private, no-store');
  const parsed = z.object({ startNew: z.boolean().default(false), expectedWorkspace: z.boolean().default(false) }).strict().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'INVALID_REQUEST' }, 400);
  const previous = readSession(c);
  if (previous && !parsed.data.startNew) return c.json({ user: previous.user, token: previous.sessionId, created: false, expiresAt: previous.expiresAt });
  if (!previous && !parsed.data.startNew && (parsed.data.expectedWorkspace || sessionIdOf(c))) {
    return c.json({ error: 'WORKSPACE_EXPIRED', message: '原游客身份已失效。请明确选择新工作区；不会自动带入其他身份的资料。' }, 401);
  }
  for (const [key, value] of guestBudget) if (value.until < Date.now()) guestBudget.delete(key);
  // Never trust a caller-supplied X-Forwarded-For as the creation budget identity.
  let peer = 'local';
  try { peer = getConnInfo(c).remote.address ?? 'local'; } catch { /* internal request without socket */ }
  const budget = guestBudget.get(peer) ?? { count: 0, until: Date.now() + 10 * 60 * 1000 };
  if (budget.count >= 100 || guestBudget.size > 5000) return c.json({ error: 'CREATE_LIMIT', message: '创建工作区过于频繁，请稍后再试。' }, 429);
  guestBudget.set(peer, { ...budget, count: budget.count + 1 });
  const user: AuthUser = { id: `guest-${randomUUID()}`, fullname: `游客 #${randomBytes(3).toString('hex').toUpperCase()}`, provider: 'guest', headline: '独立游客工作区' };
  const session = sessionStore.create(user, null, 86400 * 30);
  if (previous) sessionStore.delete(previous.sessionId);
  setCookie(c, SESSION_COOKIE, session.sessionId, cookieOptions(86400 * 30));
  return c.json({ user, token: session.sessionId, created: true, expiresAt: session.expiresAt }, 201);
});

authRoutes.get(API_ROUTES.AUTH_ME, (c) => {
  c.header('Cache-Control', 'private, no-store');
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
  if (!expectedState || !state || state !== expectedState) {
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
