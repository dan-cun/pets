import { Hono } from 'hono';
import { API_ROUTES } from '@baybridge/shared';
import { appConfig } from '../core/config.js';
import { getLiveStatus } from '../core/hkgov-client.js';
import { allModules } from '../core/registry.js';

export const systemRoutes = new Hono();

systemRoutes.get(API_ROUTES.HEALTH, (c) =>
  c.json({
    ok: true,
    service: 'baybridge-ai',
    version: '0.1.0',
    modules: allModules.map((m) => m.id),
    flags: appConfig.flags,
    time: new Date().toISOString(),
  })
);

systemRoutes.get(API_ROUTES.LIVE_STATUS, async (c) => {
  const status = await getLiveStatus();
  return c.json(status);
});

systemRoutes.get(API_ROUTES.MODULES, (c) =>
  c.json({
    modules: allModules.map((m) => m.meta),
  })
);
