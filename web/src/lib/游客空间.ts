/** 游客身份由服务端提供；这里只做客户端命名空间与失效请求隔离。 */
export const WORKSPACE_OWNER_KEY = 'bb.workspace.owner.v1';
export const WORKSPACE_EVENT = 'bb-workspace-change';
export const SESSION_EXPIRED_EVENT = 'bb-workspace-expired';

let owner: string | null = null;
let generation = 0;
const requests = new Set<AbortController>();

export function getWorkspaceOwner(): string | null { return owner; }
export function workspaceGeneration(): number { return generation; }
export function previousWorkspaceOwner(): string | null {
  try { return localStorage.getItem(WORKSPACE_OWNER_KEY); } catch { return null; }
}
export function assertWorkspaceGeneration(expected: number): void {
  if (expected !== generation) throw new DOMException('游客空间已切换，已丢弃旧请求。', 'AbortError');
}
export function beginWorkspaceTransition(): void {
  generation += 1;
  owner = null;
  for (const controller of requests) controller.abort();
  requests.clear();
}
export function activateWorkspace(userId: string): void {
  beginWorkspaceTransition();
  owner = userId;
  try { localStorage.setItem(WORKSPACE_OWNER_KEY, userId); } catch { /* 当前页面仍可使用 */ }
}
export function forgetWorkspaceCredential(): void {
  beginWorkspaceTransition();
  try { localStorage.removeItem(WORKSPACE_OWNER_KEY); } catch { /* 当前页面已卸载 */ }
}
export function trackWorkspaceRequest(controller: AbortController): () => void {
  requests.add(controller);
  return () => requests.delete(controller);
}
export function workspaceStorageKey(key: string): string {
  if (!owner) throw new Error('请先进入游客空间。');
  return `bb.workspace.${encodeURIComponent(owner)}:${key}`;
}
export function workspaceDatabaseName(name: string): string {
  return workspaceStorageKey(`idb:${name}`);
}
export type WorkspaceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** 异步流程可在开始时捕获此对象；身份变化后写入会被拒绝。 */
export function captureWorkspaceStorage(): WorkspaceStorage {
  const expected = generation;
  const capturedOwner = owner;
  const keyOf = (key: string) => `bb.workspace.${encodeURIComponent(capturedOwner ?? '')}:${key}`;
  return {
    getItem(key) {
      if (!capturedOwner || generation !== expected || owner !== capturedOwner) return null;
      try { return localStorage.getItem(keyOf(key)); } catch { return null; }
    },
    setItem(key, value) {
      if (!capturedOwner || generation !== expected || owner !== capturedOwner) return;
      localStorage.setItem(keyOf(key), value);
    },
    removeItem(key) {
      if (!capturedOwner || generation !== expected || owner !== capturedOwner) return;
      localStorage.removeItem(keyOf(key));
    },
  };
}

/** 同步读写入口；不会读取任何旧的无归属键。 */
export const workspaceLocalStorage: WorkspaceStorage = {
  getItem: key => captureWorkspaceStorage().getItem(key),
  setItem: (key, value) => captureWorkspaceStorage().setItem(key, value),
  removeItem: key => captureWorkspaceStorage().removeItem(key),
};

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === WORKSPACE_OWNER_KEY && event.oldValue !== event.newValue) {
      beginWorkspaceTransition();
      window.dispatchEvent(new Event(WORKSPACE_EVENT));
    }
  });
}
