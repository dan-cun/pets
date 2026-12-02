import { appConfig } from './config.js';

export interface ZhihuSearchItem {
  Title: string;
  ContentType?: string;
  ContentID?: string;
  ContentText: string;
  Url: string;
  CommentCount?: number;
  VoteUpCount?: number;
  AuthorName?: string;
  AuthorAvatar?: string;
  AuthorBadgeText?: string;
  EditTime?: number;
  CommentInfoList?: Array<{ Content: string }>;
  AuthorityLevel?: string;
}

interface ZhihuEnvelope<T> {
  Code: number;
  Message: string;
  Data?: T;
}

const BASE_URL = 'https://developer.zhihu.com';

function buildAuthHeaders(): Record<string, string> {
  if (!appConfig.flags.hasZhihuSecret) {
    throw new Error('ZHIHU_ACCESS_SECRET is not configured');
  }
  return {
    Authorization: `Bearer ${appConfig.ZHIHU_ACCESS_SECRET}`,
    'X-Request-Timestamp': String(Math.floor(Date.now() / 1000)),
    'Content-Type': 'application/json',
  };
}

export async function globalSearch(
  query: string,
  options: { count?: number; searchDB?: 'all' | 'realtime' | 'static'; filter?: string } = {}
): Promise<ZhihuSearchItem[]> {
  const params = new URLSearchParams({
    Query: query,
    Count: String(Math.min(Math.max(options.count ?? 6, 1), 20)),
    SearchDB: options.searchDB ?? 'all',
  });
  if (options.filter) params.set('Filter', options.filter);

  const res = await fetch(`${BASE_URL}/api/v1/content/global_search?${params.toString()}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`Zhihu global_search HTTP ${res.status}`);
  }
  const body = (await res.json()) as ZhihuEnvelope<{ Items?: ZhihuSearchItem[] }>;
  if (body.Code !== 0) {
    throw new Error(`Zhihu global_search error ${body.Code}: ${body.Message}`);
  }
  return body.Data?.Items ?? [];
}

export async function zhihuSearch(query: string, count = 6): Promise<ZhihuSearchItem[]> {
  const params = new URLSearchParams({
    Query: query,
    Count: String(Math.min(Math.max(count, 1), 10)),
  });

  const res = await fetch(`${BASE_URL}/api/v1/content/zhihu_search?${params.toString()}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`Zhihu zhihu_search HTTP ${res.status}`);
  }
  const body = (await res.json()) as ZhihuEnvelope<{ Items?: ZhihuSearchItem[] }>;
  if (body.Code !== 0) {
    throw new Error(`Zhihu zhihu_search error ${body.Code}: ${body.Message}`);
  }
  return body.Data?.Items ?? [];
}

export async function* streamZhida(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  model: 'zhida-fast-1p5' | 'zhida-thinking-1p5' | 'zhida-agent' = 'zhida-fast-1p5'
): AsyncGenerator<string> {
  // Per official docs: only model, messages, stream are guaranteed fields; do not retry POST.
  const res = await fetch(`${BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify({ model, messages, stream: true }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Zhihu zhida HTTP ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith(':') || !line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const parsed = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string }; finish_reason?: string }>;
          error?: { message?: string };
        };
        if (parsed.error?.message) {
          throw new Error(parsed.error.message);
        }
        const chunk = parsed.choices?.[0]?.delta?.content;
        if (chunk) yield chunk;
      } catch (err) {
        if (err instanceof Error && !err.message.includes('JSON')) throw err;
      }
    }
  }
}
