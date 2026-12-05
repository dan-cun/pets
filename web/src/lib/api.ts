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
import { assertWorkspaceGeneration, getWorkspaceOwner, SESSION_EXPIRED_EVENT, trackWorkspaceRequest, workspaceGeneration } from './游客空间';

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

/** 私有 JSON、FormData、照片 Blob 和 SSE 共用；换身份会中断旧响应。 */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const expected = workspaceGeneration();
  const controller = new AbortController();
  const untrack = trackWorkspaceRequest(controller);
  const forwardAbort = () => controller.abort(init.signal?.reason);
  if (init.signal?.aborted) forwardAbort();
  else init.signal?.addEventListener('abort', forwardAbort, { once: true });
  const release = () => { untrack(); init.signal?.removeEventListener('abort', forwardAbort); };
  const headers = new Headers(init.headers);
  for (const [key, value] of Object.entries(authHeaders())) headers.set(key, value);
  const expectedOwner = getWorkspaceOwner();
  if (expectedOwner) headers.set('X-Workspace-Owner', expectedOwner);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(apiUrl(path), { ...init, credentials: 'include', cache: 'no-store', headers, signal: controller.signal });
    assertWorkspaceGeneration(expected);
  } catch (error) { release(); throw error; }
  if (response.status === 401 && getWorkspaceOwner()) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  if (!response.body) { release(); return response; }
  const reader = response.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(target) {
      try {
        assertWorkspaceGeneration(expected);
        const chunk = await reader.read();
        assertWorkspaceGeneration(expected);
        if (chunk.done) { release(); target.close(); }
        else target.enqueue(chunk.value);
      } catch (error) { release(); void reader.cancel().catch(() => undefined); target.error(error); }
    },
    async cancel(reason) { release(); controller.abort(); await reader.cancel(reason); },
  });
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

export async function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const expected = workspaceGeneration();
  const res = await authFetch(path, init);
  const text = await res.text();
  assertWorkspaceGeneration(expected);
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; }
  catch { throw new Error(res.ok ? '服务响应格式不正确，请重试。' : `服务暂不可用（HTTP ${res.status}）`); }
  if (!res.ok) {
    const details = data && typeof data === 'object' ? data as Record<string, unknown> : {};
    const message = typeof details.message === 'string' ? details.message : typeof details.error === 'string' ? details.error : `HTTP ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}
const request = authRequest;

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
  me: () => request<{ user: AuthUser | null }>('/api/auth/me', { signal: AbortSignal.timeout(15_000) }),
  guest: async (startNew = false, expectedWorkspace = false) => {
    const connect = () => request<{ user: AuthUser; token?: string; created: boolean; expiresAt: number }>('/api/auth/guest', {
      method: 'POST', body: JSON.stringify({ startNew, expectedWorkspace }), signal: AbortSignal.timeout(15_000),
    });
    // 同浏览器多个标签页启动时串行申请身份，避免同时创建相互覆盖的 Cookie。
    const res = navigator.locks?.request ? await navigator.locks.request('bb-guest-bootstrap', connect) : await connect();
    if (res.token) setSessionToken(res.token);
    return res;
  },
  mockLogin: async (fullname?: string) => {
    const res = await request<{ user: AuthUser; token?: string }>('/api/auth/mock-login', {
      method: 'POST',
      body: JSON.stringify({ fullname }),
    });
    if (res.token) setSessionToken(res.token);
    return res;
  },
  logout: async () => {
    const res = await request<{ ok: true }>('/api/auth/logout', { method: 'POST', signal: AbortSignal.timeout(15_000) });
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
  const expected = workspaceGeneration();
  const res = await authFetch('/api/chat/stream', {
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
    assertWorkspaceGeneration(expected);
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
