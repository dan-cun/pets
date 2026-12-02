import { Hono } from 'hono';
import { API_ROUTES, GuideCheckRequestSchema } from '@baybridge/shared';
import { runGuideCheck } from '../agent/guide-agent.js';

export const guideRoutes = new Hono();

guideRoutes.post(API_ROUTES.GUIDE_CHECK, async (c) => {
  const parsed = GuideCheckRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  try {
    return c.json(await runGuideCheck(parsed.data));
  } catch (err) {
    console.error('[guide] check failed:', err);
    return c.json({ error: 'GUIDE_FAILED', message: err instanceof Error ? err.message : 'unknown' }, 500);
  }
});
