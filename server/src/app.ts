import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from '@hono/node-server/serve-static';
import { appConfig } from './core/config.js';
import { authRoutes } from './routes/auth.js';
import { guideRoutes } from './routes/guide.js';
import { plansRoutes } from './routes/plans.js';
import { scenarioRoutes } from './routes/scenario.js';
import { systemRoutes } from './routes/system.js';
import { protectRequestOrigin } from './core/request-origin.js';
import { journeyRoutes } from './routes/journeys.js';
import { JourneyError } from './core/journey-store.js';

export function createApp(): Hono {
  const app = new Hono();

  app.use(
    '*',
    cors({
      origin: (origin) => {
        // 无 Origin：同源页面、curl、SSR 请求，不设置跨域头
        if (!origin) return undefined;
        // 站点自身、显式白名单、本地开发与 Capacitor WebView（https://localhost）
        if (
          origin === appConfig.APP_ORIGIN ||
          appConfig.corsOrigins.includes(origin) ||
          /^https?:\/\/localhost(:\d+)?$/.test(origin)
        ) {
          return origin;
        }
        return undefined;
      },
      credentials: true,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Workspace-Owner'],
      maxAge: 86400,
    })
  );

  app.onError((err, c) => {
    if (err instanceof JourneyError) return c.json({ error: err.code, message: err.message }, err.status);
    console.error('[baybridge] unhandled error:', err);
    return c.json({ error: 'INTERNAL_ERROR' }, 500);
  });

  app.notFound((c) => c.json({ error: 'NOT_FOUND', path: c.req.path }, 404));
  app.use('/api/*', protectRequestOrigin);

  app.route('/', systemRoutes);
  app.route('/', scenarioRoutes);
  app.route('/', guideRoutes);
  app.route('/', authRoutes);
  app.route('/', plansRoutes);
  app.route('/', journeyRoutes);

  const webDist = resolve(process.cwd(), '../web/dist');
  if (existsSync(webDist)) {
    app.use('/*', serveStatic({ root: webDist }));
    const indexHtml = resolve(webDist, 'index.html');
    app.get('*', (c) =>
      c.req.path.startsWith('/api/')
        ? c.json({ error: 'NOT_FOUND', path: c.req.path }, 404)
        : c.html(readFileSync(indexHtml, 'utf8'))
    );
  }

  return app;
}

export const app = createApp();
