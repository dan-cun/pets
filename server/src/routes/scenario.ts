import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import {
  API_ROUTES,
  ActionCardRequestSchema,
  CalculateRequestSchema,
  ChatStreamRequestSchema,
  IntelCompareRequestSchema,
  type ActionCardResponse,
} from '@baybridge/shared';
import { appConfig } from '../core/config.js';
import { currentFxRate } from '../core/hkgov-client.js';
import { runDualIntelCompare } from '../core/intel-service.js';
import { completeStructuredJson, streamAdvisorChat } from '../core/llm-router.js';
import { getModule } from '../core/registry.js';

export const scenarioRoutes = new Hono();

const CardLlmSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  badge: z.string(),
  sections: z.array(z.object({ heading: z.string(), bullets: z.array(z.string()) })).min(1),
  checklist: z.array(z.string()),
  emergencyNotes: z.array(z.string()),
  disclaimer: z.string(),
});

scenarioRoutes.post(API_ROUTES.CALCULATE, async (c) => {
  const parsed = CalculateRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  const mod = getModule(parsed.data.scenario);
  const fxRateHkdToRmb = currentFxRate();
  try {
    const result = mod.calculate(parsed.data.input, { fxRateHkdToRmb });
    return c.json(result);
  } catch (err) {
    return c.json({ error: 'CALCULATION_FAILED', message: err instanceof Error ? err.message : 'unknown' }, 400);
  }
});

scenarioRoutes.post(API_ROUTES.COMPARE_INTEL, async (c) => {
  const parsed = IntelCompareRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  const mod = getModule(parsed.data.scenario);
  const result = await runDualIntelCompare(mod, parsed.data.input, {
    focusTopic: parsed.data.focusTopic,
    forceRefresh: parsed.data.forceRefresh,
  });
  return c.json(result);
});

scenarioRoutes.post(API_ROUTES.ACTION_CARD, async (c) => {
  const parsed = ActionCardRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  const { scenario, input, style, seniorFriendly } = parsed.data;
  const mod = getModule(scenario);
  // 保留请求兼容性，以当前输入重算，避免旧缓存影响行动卡。
  let calcResult;
  try {
    calcResult = mod.calculate(input, { fxRateHkdToRmb: currentFxRate() });
  } catch {
    return c.json({ error: 'INVALID_INPUT', message: '请核对路线、日期与宠物资料' }, 400);
  }

  if (appConfig.flags.hasDeepLlm) {
    try {
      const prompt = mod.buildCardPrompt(input, calcResult, style, seniorFriendly);
      const llm = await completeStructuredJson('deep', CardLlmSchema, [
        { role: 'system', content: prompt.systemPrompt },
        { role: 'user', content: prompt.userPrompt },
      ]);
      if (llm) {
        const card: ActionCardResponse = {
          ...llm.data,
          style,
          seniorFriendly,
          generatedBy: llm.model,
          generatedAt: new Date().toISOString(),
        };
        return c.json(card);
      }
    } catch {
      // fall through to deterministic card
    }
  }

  return c.json(mod.fallbackActionCard(input, calcResult, style, seniorFriendly));
});

scenarioRoutes.post(API_ROUTES.CHAT_STREAM, async (c) => {
  const parsed = ChatStreamRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'INVALID_REQUEST', issues: parsed.error.flatten() }, 400);
  }
  const { scenario, modelTier, messages, contextSummary } = parsed.data;
  const mod = getModule(scenario);

  const systemPrompt = [
    `你是「湾区双城账」的${mod.meta.name}场景顾问。${mod.meta.tagline}。`,
    '回答必须区分香港与内地的制度口径，涉及政策、医疗券、配额、牌照与保险时必须提示以官方最新公布为准。',
    '不要编造链接与具体办事机构地址；不确定时明确说明需要核实。',
    '涉及隔离天数、金额、配额、时限等硬性数字时，只引用“用户当前测算上下文”中出现的数字；上下文未给出的，必须说明“具体以工作台判定与官方最新公布为准”，不得凭记忆给出旧政策数值。',
    contextSummary ? `用户当前测算上下文：${contextSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return streamSSE(c, async (stream) => {
    await stream.writeSSE({ event: 'meta', data: JSON.stringify({ scenario, modelTier }) });
    try {
      for await (const chunk of streamAdvisorChat(modelTier, [
        { role: 'system', content: systemPrompt },
        ...messages,
      ])) {
        await stream.writeSSE({ event: 'delta', data: JSON.stringify({ delta: chunk.delta, model: chunk.model }) });
      }
      await stream.writeSSE({ event: 'done', data: '[DONE]' });
    } catch (err) {
      await stream.writeSSE({
        event: 'error',
        data: JSON.stringify({ message: err instanceof Error ? err.message : 'stream failed' }),
      });
    }
  });
});
