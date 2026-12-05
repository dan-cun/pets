import type { ZodType } from 'zod';
import { appConfig } from './config.js';
import { streamZhida } from './zhihu-client.js';

export type LlmTier = 'fast' | 'deep';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function getEndpoint(tier: LlmTier): { baseUrl: string; apiKey: string; model: string } | null {
  if (tier === 'fast') {
    if (!appConfig.flags.hasFastLlm) return null;
    return {
      baseUrl: appConfig.FAST_LLM_BASE_URL.replace(/\/+$/, ''),
      apiKey: appConfig.FAST_LLM_API_KEY,
      model: appConfig.FAST_LLM_MODEL,
    };
  }
  if (!appConfig.flags.hasDeepLlm) {
    // Graceful fallback to fast model if only one key is set
    return getEndpoint('fast');
  }
  return {
    baseUrl: appConfig.DEEP_LLM_BASE_URL.replace(/\/+$/, ''),
    apiKey: appConfig.DEEP_LLM_API_KEY,
    model: appConfig.DEEP_LLM_MODEL,
  };
}

function extractJsonObject(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] ? fenced[1].trim() : raw.trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

export async function completeStructuredJson<T>(
  tier: LlmTier,
  schema: ZodType<T>,
  messages: LlmMessage[],
  options: { signal?: AbortSignal; maxTokens?: number; timeoutMs?: number } = {}
): Promise<{ data: T; model: string } | null> {
  const ep = getEndpoint(tier);
  if (!ep) return null;

  const res = await fetch(`${ep.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ep.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: ep.model,
      messages,
      temperature: tier === 'fast' ? 0.2 : 0.4,
      response_format: { type: 'json_object' },
      ...(options.maxTokens ? { max_tokens: Math.min(4096, Math.max(1, Math.floor(options.maxTokens))) } : {}),
    }),
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(Math.min(120000, Math.max(1000, options.timeoutMs ?? appConfig.LLM_TIMEOUT_MS)))])
      : AbortSignal.timeout(Math.min(120000, Math.max(1000, options.timeoutMs ?? appConfig.LLM_TIMEOUT_MS))),
  });

  if (!res.ok) {
    throw new Error(`LLM ${ep.model} HTTP ${res.status}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
  };
  if (json.choices?.[0]?.finish_reason && json.choices[0].finish_reason !== 'stop') throw new Error(`LLM ${ep.model} interrupted: ${json.choices[0].finish_reason}`);
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`LLM ${ep.model} returned empty content`);
  }
  const parsed = JSON.parse(extractJsonObject(content));
  return { data: schema.parse(parsed), model: ep.model };
}

export async function* streamAdvisorChat(
  tier: 'fast' | 'deep' | 'zhida',
  messages: LlmMessage[]
): AsyncGenerator<{ delta: string; model: string }> {
  if (tier === 'zhida') {
    if (!appConfig.flags.hasZhihuSecret) {
      yield {
        delta: '当前未配置 `ZHIHU_ACCESS_SECRET`，已切换本地提示模式：请配置环境变量后重试知乎直答。',
        model: 'fallback',
      };
      return;
    }
    for await (const delta of streamZhida(messages, 'zhida-fast-1p5')) {
      yield { delta, model: 'zhida-fast-1p5' };
    }
    return;
  }

  const ep = getEndpoint(tier);
  if (!ep) {
    yield {
      delta:
        '当前处于无大模型 Key 的本地演示模式。在 `.env` 配置 `FAST_LLM_API_KEY`（deepseek-v4-flash）或 `DEEP_LLM_API_KEY`（gpt-6.1-sol）后，即可解锁带上下文的实时流式追问。',
      model: 'local-fallback',
    };
    return;
  }

  const res = await fetch(`${ep.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ep.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: ep.model,
      messages,
      stream: true,
      temperature: 0.4,
    }),
    signal: AbortSignal.timeout(appConfig.LLM_TIMEOUT_MS),
  });

  if (!res.ok || !res.body) {
    throw new Error(`LLM stream ${ep.model} HTTP ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let hasContent = false;
  let completed = false;
  try {
    while (!completed) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      if (done && buffer) { lines.push(buffer); buffer = ''; }
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') { completed = true; break; }
        let parsed: {
          error?: { message?: string };
          choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>;
        };
        try { parsed = JSON.parse(data); }
        catch { throw new Error(`LLM stream ${ep.model} returned invalid JSON`); }
        if (parsed.error) throw new Error(`LLM stream ${ep.model}: ${parsed.error.message ?? 'upstream error'}`);
        const choice = parsed.choices?.[0];
        const delta = choice?.delta?.content;
        if (delta) { hasContent = true; yield { delta, model: ep.model }; }
        if (choice?.finish_reason) {
          if (choice.finish_reason !== 'stop') throw new Error(`LLM stream ${ep.model} interrupted: ${choice.finish_reason}`);
          completed = true;
        }
      }
      if (done) break;
    }
    if (!hasContent) throw new Error(`LLM stream ${ep.model} returned empty content`);
    if (!completed) throw new Error(`LLM stream ${ep.model} ended before completion`);
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
