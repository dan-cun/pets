import type { MiddlewareHandler } from 'hono';
import { appConfig } from './config.js';

export function trustedOrigin(origin: string): boolean {
  return origin === appConfig.APP_ORIGIN || appConfig.corsOrigins.includes(origin)
    || origin === 'https://localhost' || origin === 'capacitor://localhost'
    || (appConfig.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
}

/** Protect cookie-authenticated mutations even when CORS would only hide the response. */
export const protectRequestOrigin: MiddlewareHandler = async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
    const origin = c.req.header('origin');
    if ((origin && !trustedOrigin(origin)) || (!origin && c.req.header('sec-fetch-site') === 'cross-site')) {
      return c.json({ error: 'ORIGIN_DENIED', message: '请求来源未获允许。' }, 403);
    }
  }
  await next();
};
