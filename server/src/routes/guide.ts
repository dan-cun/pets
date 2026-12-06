import { Hono } from 'hono';
import { API_ROUTES, GuideCheckRequestSchema, PetReadinessRequestSchema, ReadinessChatRequestSchema } from '@baybridge/shared';
import { bodyLimit } from 'hono/body-limit';
import { getConnInfo } from '@hono/node-server/conninfo';
import { assessReadiness } from '../modules/pet/准备度.js';
import { chatReadiness, ReadinessChatError } from '../modules/pet/对话准备.js';
import { runGuideCheck } from '../agent/guide-agent.js';
import { readSession } from './auth.js';

export const guideRoutes = new Hono();

guideRoutes.post(API_ROUTES.PET_READINESS_CHAT, bodyLimit({ maxSize: 24 * 1024 }), async (c) => {
  c.header('Cache-Control', 'private, no-store');
  const owner = readSession(c);
  if (!owner) return c.json({ error: 'UNAUTHORIZED', message: '请先进入游客工作区再开始对话。' }, 401);
  const parsed = ReadinessChatRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'INVALID_REQUEST', message: '请输入不超过4000字的回答，或重新开始对话。' }, 400);
  try {
    let peer = 'local';
    try { peer = getConnInfo(c).remote.address ?? 'local'; } catch { /* app.request等无socket的内部入口 */ }
    return c.json(await chatReadiness(parsed.data, c.req.raw.signal, peer, owner.user.id));
  } catch (err) {
    if (err instanceof ReadinessChatError) return c.json({ error: err.code, message: err.message }, err.status);
    return c.json({ error: 'CHAT_FAILED', message: '对话暂时不可用，请重试。' }, 500);
  }
});

guideRoutes.post(API_ROUTES.PET_READINESS, async (c) => {
  const parsed = PetReadinessRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  return c.json(assessReadiness(parsed.data));
});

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
