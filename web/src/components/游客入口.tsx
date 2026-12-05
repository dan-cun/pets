import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser } from '@baybridge/shared';
import { api } from '../lib/api';
import { clearSessionToken } from '../lib/session-token';
import { activateWorkspace, beginWorkspaceTransition, forgetWorkspaceCredential, previousWorkspaceOwner, SESSION_EXPIRED_EVENT, WORKSPACE_EVENT, workspaceGeneration } from '../lib/游客空间';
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

  const accept = useCallback((user: AuthUser, expiresAt?: number) => {
    if (!user.id || typeof user.id !== 'string') throw new Error('游客身份不完整，请重试。');
    activateWorkspace(user.id);
    setWorkspace({ user, code: guestCode(user), generation: workspaceGeneration(), expiresAt });
    setError(''); setMenu(false); setConfirmNew(false);
  }, []);

  useEffect(() => {
    let disposed = false;
    const recover = async () => {
      try {
        const { user } = await api.me();
        if (disposed) return;
        if (user && previousWorkspaceOwner() && previousWorkspaceOwner() !== user.id) {
          setError('浏览器当前身份与原空间不同，已收起个人资料。请明确选择新空间，避免混用身份。');
        } else if (user) accept(user);
        else if (previousWorkspaceOwner()) setError('原游客空间暂时无法恢复。可以重试连接，或明确选择新的空白空间。');
      } catch (reason) {
        if (!disposed) setError(reason instanceof Error ? reason.message : '暂时无法连接游客空间。');
      } finally { if (!disposed) setChecking(false); }
    };
    void recover();
    const identityChanged = () => {
      setWorkspace(null); setMenu(false); setConfirmNew(false); setBusy(false); setChecking(false);
      setError('其他页面已切换游客身份。请重新连接，当前页面不会继续显示原空间资料。');
    };
    const expired = () => {
      beginWorkspaceTransition(); clearSessionToken(); setWorkspace(null); setMenu(false); setBusy(false);
      setError('游客会话已失效。当前资料已收起，请重新连接或开始新空间。');
    };
    window.addEventListener(WORKSPACE_EVENT, identityChanged);
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    return () => { disposed = true; window.removeEventListener(WORKSPACE_EVENT, identityChanged); window.removeEventListener(SESSION_EXPIRED_EVENT, expired); };
  }, [accept]);

  async function connect(startNew: boolean) {
    beginWorkspaceTransition();
    setWorkspace(null); setMenu(false); setBusy(true); setError('');
    try {
      const result = await api.guest(startNew, !startNew && Boolean(previousWorkspaceOwner()));
      if (!startNew && previousWorkspaceOwner() && previousWorkspaceOwner() !== result.user.id) throw new Error('游客身份已变化，不能自动带入原资料。请明确选择新空间。');
      accept(result.user, result.expiresAt);
    } catch (reason) { setError(reason instanceof Error ? reason.message : '暂时无法进入，请稍后重试。'); }
    finally { setBusy(false); setConfirmNew(false); }
  }
  async function logout() {
    beginWorkspaceTransition();
    setWorkspace(null); setMenu(false); setBusy(true); setError('');
    try { await api.logout(); forgetWorkspaceCredential(); }
    catch { setError('退出尚未完成，页面已收起资料。请联网后重试连接或开始新空间。'); }
    finally { setBusy(false); }
  }

  if (!workspace) return <main className="guest-entry">
    <section className="guest-entry-card" aria-busy={checking || busy}>
      <span className="guest-entry-eyebrow">PET SUITCASE · YOUR LITTLE JOURNEY</span>
      <div className="guest-entry-mark" aria-hidden="true">✦</div>
      <h1>带上小旅伴，<br />开启专属旅程</h1>
      <p>以游客身份进入，行程、对话和画册分别保存在你的空间里。</p>
      <p className="guest-entry-note">无需填写手机号。请在自己的设备使用；退出会使当前会话失效，开始新游客空间不会自动带入旧资料。旧版无归属存档暂不自动导入。</p>
      {error && <p role="alert" className="guest-entry-error">{error}</p>}
      {checking || busy ? <p role="status">{checking ? '正在确认游客空间…' : '正在连接专属空间…'}</p> : <div className="guest-entry-actions">
        <button className="guest-entry-primary" onClick={() => void connect(false)}>{previousWorkspaceOwner() ? '重试连接原空间' : '以游客身份开始'}</button>
        {previousWorkspaceOwner() && <button onClick={() => setConfirmNew(true)}>开始新的空白空间</button>}
      </div>}
      {confirmNew && <div className="guest-entry-confirm" role="group" aria-label="确认开始新空间">
        <p>将切换为新的游客身份，旧会话会失效。原空间资料不会进入新空间；没有账号或恢复凭证时，不能从新空间找回旧资料。</p>
        <button className="guest-entry-primary" onClick={() => void connect(true)} disabled={busy}>确认开始新空间</button>
        <button onClick={() => setConfirmNew(false)} disabled={busy}>取消</button>
      </div>}
    </section>
  </main>;

  return <GuestWorkspaceContext.Provider value={workspace}>
    <div key={`${workspace.user.id}:${workspace.generation}`} className="guest-workspace-root">{children}</div>
    <aside className="guest-space-controls" aria-label="游客空间">
      <button className="guest-space-badge" aria-expanded={menu} onClick={() => { setMenu(!menu); setConfirmNew(false); }}>游客 #{workspace.code}</button>
      {menu && <section className="guest-space-menu">
        <strong>当前游客空间 #{workspace.code}</strong>
        <p>照片与消息只对当前身份开放。共用设备使用结束后请退出。</p>
        {workspace.expiresAt && <p>会话到期：{new Date(workspace.expiresAt * 1000).toLocaleDateString()}</p>}
        {confirmNew ? <><p>切换后旧会话失效，无法从新空间找回原资料。确定继续？</p><button onClick={() => void connect(true)}>确认开始新空间</button><button onClick={() => setConfirmNew(false)}>取消</button></> : <><button onClick={() => setConfirmNew(true)}>切换为新游客</button><button onClick={() => void logout()}>退出当前空间</button></>}
        <button onClick={() => setMenu(false)}>收起</button>
      </section>}
    </aside>
  </GuestWorkspaceContext.Provider>;
}
