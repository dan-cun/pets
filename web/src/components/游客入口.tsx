import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AuthUser } from '@baybridge/shared';
import { api } from '../lib/api';
import { clearSessionToken } from '../lib/session-token';
import { activateWorkspace, beginWorkspaceTransition, forgetWorkspaceCredential, previousWorkspaceOwner, SESSION_EXPIRED_EVENT, WORKSPACE_EVENT, workspaceGeneration } from '../lib/游客空间';
import { WelcomeCover } from '../pet-journey/欢迎封面';
import './游客入口.css';

interface GuestContext {
  user: AuthUser;
  code: string;
  generation: number;
  expiresAt?: number;
}
const GuestWorkspaceContext = createContext<GuestContext | null>(null);
export function useGuestWorkspace(): GuestContext {
  const context = useContext(GuestWorkspaceContext);
  if (!context) throw new Error('请先进入游客空间。');
  return context;
}
function guestCode(user: AuthUser) { return user.id.replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase(); }

/** 未核实服务端身份前不挂载业务页面；身份变化会销毁整个旅程与对话树。 */
export function GuestBoundary({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState<GuestContext | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const controlsRef = useRef<HTMLElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);
  const operation = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => {
      if (!controlsRef.current?.contains(event.target as Node)) { setMenu(false); setConfirmNew(false); }
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [menu]);

  const accept = useCallback((user: AuthUser, expiresAt?: number) => {
    if (!user.id || typeof user.id !== 'string') throw new Error('游客身份不完整，请重试。');
    activateWorkspace(user.id);
    setWorkspace({ user, code: guestCode(user), generation: workspaceGeneration(), expiresAt });
    setError(''); setMenu(false); setConfirmNew(false);
  }, []);

  useEffect(() => {
    let disposed = false;
    mounted.current = true;
    const sequence = ++operation.current;
    const recover = async () => {
      try {
        const { user } = await api.me();
        if (disposed || sequence !== operation.current) return;
        if (user && previousWorkspaceOwner() && previousWorkspaceOwner() !== user.id) {
          setError('浏览器当前身份与原空间不同，已收起个人资料。请明确选择新空间，避免混用身份。');
        } else if (user) accept(user);
        else {
          const result = await api.guest(false, Boolean(previousWorkspaceOwner()));
          if (!disposed && sequence === operation.current) {
            if (previousWorkspaceOwner() && previousWorkspaceOwner() !== result.user.id) throw new Error('空间归属已变化，请重新确认后打开小屋。');
            accept(result.user, result.expiresAt);
          }
        }
      } catch (reason) {
        if (!disposed && sequence === operation.current) setError(reason instanceof Error ? reason.message : '暂时无法打开小屋，请重试。');
      } finally { if (!disposed && sequence === operation.current) setChecking(false); }
    };
    void recover();
    const identityChanged = () => {
      operation.current++;
      setWorkspace(null); setMenu(false); setConfirmNew(false); setBusy(false); setChecking(false);
      setError('其他页面已切换游客身份。请重新连接，当前页面不会继续显示原空间资料。');
    };
    const expired = () => {
      operation.current++;
      beginWorkspaceTransition(); clearSessionToken(); setWorkspace(null); setMenu(false); setBusy(false); setChecking(false);
      setError('游客会话已失效。当前资料已收起，请重新连接或开始新空间。');
    };
    window.addEventListener(WORKSPACE_EVENT, identityChanged);
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    return () => { disposed = true; mounted.current = false; operation.current++; window.removeEventListener(WORKSPACE_EVENT, identityChanged); window.removeEventListener(SESSION_EXPIRED_EVENT, expired); };
  }, [accept]);

  async function connect(startNew: boolean) {
    if (busy || checking) return;
    const sequence = ++operation.current;
    beginWorkspaceTransition();
    setWorkspace(null); setMenu(false); setBusy(true); setError('');
    try {
      const result = await api.guest(startNew, !startNew && Boolean(previousWorkspaceOwner()));
      if (!mounted.current || sequence !== operation.current) return;
      if (!startNew && previousWorkspaceOwner() && previousWorkspaceOwner() !== result.user.id) throw new Error('游客身份已变化，不能自动带入原资料。请明确选择新空间。');
      accept(result.user, result.expiresAt);
    } catch (reason) { if (mounted.current && sequence === operation.current) setError(reason instanceof Error ? reason.message : '暂时无法进入，请稍后重试。'); }
    finally { if (mounted.current && sequence === operation.current) { setBusy(false); setConfirmNew(false); } }
  }
  async function logout() {
    const sequence = ++operation.current;
    beginWorkspaceTransition();
    setWorkspace(null); setMenu(false); setBusy(true); setError('');
    try { await api.logout(); if (mounted.current && sequence === operation.current) forgetWorkspaceCredential(); }
    catch { if (mounted.current && sequence === operation.current) setError('退出尚未完成，页面已收起资料。请联网后重试连接或开始新空间。'); }
    finally { if (mounted.current && sequence === operation.current) setBusy(false); }
  }

  if (!workspace) return <WelcomeCover busy={checking || busy} error={error} onEnter={() => void connect(false)}>
      {error && previousWorkspaceOwner() && !checking && !busy && <button onClick={() => setConfirmNew(true)}>开始新的空白空间</button>}
      {confirmNew && <div className="guest-entry-confirm" role="group" aria-label="确认开始新空间">
        <p>将切换为新的游客身份，旧会话会失效。原空间资料不会进入新空间；没有账号或恢复凭证时，不能从新空间找回旧资料。</p>
        <button className="guest-entry-primary" onClick={() => void connect(true)} disabled={busy}>确认开始新空间</button>
        <button onClick={() => setConfirmNew(false)} disabled={busy}>取消</button>
      </div>}
  </WelcomeCover>;

  return <GuestWorkspaceContext.Provider value={workspace}>
    <div key={`${workspace.user.id}:${workspace.generation}`} className="guest-workspace-root">{children}</div>
    <aside ref={controlsRef} className="guest-space-controls" data-open={menu} aria-label="游客空间"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) { setMenu(false); setConfirmNew(false); } }}
      onKeyDown={event => { if (event.key === 'Escape' && menu) { event.stopPropagation(); setMenu(false); setConfirmNew(false); badgeRef.current?.focus(); } }}>
      <button ref={badgeRef} className="guest-space-badge" aria-label={`游客空间，当前游客 #${workspace.code}`} aria-controls="guest-space-menu" aria-expanded={menu} onClick={() => { setMenu(!menu); setConfirmNew(false); }}>
        <span className="guest-space-identity">游客 #{workspace.code}</span><span className="guest-space-grip" aria-hidden="true" />
      </button>
      {menu && <section id="guest-space-menu" className="guest-space-menu">
        <strong>当前游客空间 #{workspace.code}</strong>
        <p>照片与消息只对当前身份开放。共用设备使用结束后请退出。</p>
        {workspace.expiresAt && <p>会话到期：{new Date(workspace.expiresAt * 1000).toLocaleDateString()}</p>}
        {confirmNew ? <><p>切换后旧会话失效，无法从新空间找回原资料。确定继续？</p><button onClick={() => void connect(true)}>确认开始新空间</button><button onClick={() => setConfirmNew(false)}>取消</button></> : <><button onClick={() => setConfirmNew(true)}>切换为新游客</button><button onClick={() => void logout()}>退出当前空间</button></>}
        <button onClick={() => { setMenu(false); setConfirmNew(false); badgeRef.current?.focus(); }}>收起</button>
      </section>}
    </aside>
  </GuestWorkspaceContext.Provider>;
}
