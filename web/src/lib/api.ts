import type {
  ActionCardRequest,
  ActionCardResponse,
  AuthUser,
  CalculateRequest,
  ChatStreamRequest,
  IntelCompareRequest,
  IntelCompareResponse,
  LiveStatusResponse,
  ModuleMeta,
  PlanCompareResponse,
  SavePlanRequest,
  SavedPlan,
  ScenarioId,
  StandardCalcResult,
} from '@baybridge/shared';
import { clearSessionToken, getSessionToken, setSessionToken } from './session-token';

// 子路径部署时默认跟随站点 base（如 /baybridge），APK 用 VITE_API_BASE 指向远端
const API_BASE = (import.meta.env.VITE_API_BASE ?? import.meta.env.BASE_URL ?? '').replace(/\/+$/, '');

function authHeaders(): Record<string, string> {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** 拼接后端绝对路径，兼容子路径部署与 APK 的 VITE_API_BASE。 */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string' && data.message) ||
      (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' && data.error) ||
      `HTTP ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  health: () => request<{ ok: boolean; flags: Record<string, boolean> }>('/api/health'),
  modules: () => request<{ modules: ModuleMeta[] }>('/api/modules'),
  liveStatus: () => request<LiveStatusResponse>('/api/live-status'),
  calculate: (scenario: ScenarioId, input: Record<string, unknown>, signal?: AbortSignal) =>
    request<StandardCalcResult>('/api/calculate', {
      method: 'POST',
      body: JSON.stringify({ scenario, input } satisfies CalculateRequest),
      signal,
    }),
  compareIntel: (body: IntelCompareRequest) =>
    request<IntelCompareResponse>('/api/compare-intel', { method: 'POST', body: JSON.stringify(body) }),
  actionCard: (body: ActionCardRequest) =>
    request<ActionCardResponse>('/api/action-card', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request<{ user: AuthUser | null }>('/api/auth/me'),
  mockLogin: async (fullname?: string) => {
    const res = await request<{ user: AuthUser; token?: string }>('/api/auth/mock-login', {
      method: 'POST',
      body: JSON.stringify({ fullname }),
    });
    if (res.token) setSessionToken(res.token);
    return res;
  },
  logout: async () => {
    const res = await request<{ ok: true }>('/api/auth/logout', { method: 'POST' });
    clearSessionToken();
    return res;
  },
  plans: () => request<{ plans: SavedPlan[] }>('/api/plans'),
  savePlan: (body: SavePlanRequest) =>
    request<{ plan: SavedPlan }>('/api/plans', { method: 'POST', body: JSON.stringify(body) }),
  deletePlan: (id: string) => request<{ ok: true }>(`/api/plans/${id}`, { method: 'DELETE' }),
  comparePlans: (planIds: [string, string]) =>
    request<PlanCompareResponse>('/api/plans/compare', {
      method: 'POST',
      body: JSON.stringify({ planIds }),
    }),
};

export async function streamChat(
  body: ChatStreamRequest,
  onDelta: (delta: string, model: string) => void
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw new Error(`SSE HTTP ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (line.startsWith('event:')) currentEvent = line.slice(6).trim();
      else if (line.startsWith('data:')) {
        const payload = line.slice(5).trim();
        if (!payload) continue;
        if (currentEvent === 'delta') {
          const parsed = JSON.parse(payload) as { delta: string; model: string };
          onDelta(parsed.delta, parsed.model);
        } else if (currentEvent === 'error') {
          const parsed = JSON.parse(payload) as { message: string };
          throw new Error(parsed.message);
        }
      }
    }
  }
}
