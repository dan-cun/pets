import { useEffect, useState } from 'react';
import type {
  ActionCardResponse,
  AuthUser,
  PlanCompareResponse,
  SavedPlan,
  ScenarioId,
  StandardCalcResult,
} from '@baybridge/shared';
import { api, apiUrl } from '../../lib/api';
import { useTC } from '../../lib/tc';
import { Drawer } from './Drawer';

interface Props {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioId;
  input: Record<string, unknown>;
  calcResult: StandardCalcResult | null;
  actionCard: ActionCardResponse | null;
  user: AuthUser | null;
  onUserChange: (user: AuthUser | null) => void;
}

export function PlansDrawer({ open, onClose, scenario, input, calcResult, actionCard, user, onUserChange }: Props) {
  const { t } = useTC();
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  const [title, setTitle] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [compare, setCompare] = useState<PlanCompareResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  async function refresh() {
    try {
      const res = await api.plans();
      setPlans(res.plans);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取方案库失败');
    }
  }

  async function login() {
    setBusy(true);
    setError('');
    try {
      const res = await api.mockLogin('湾区体验官');
      onUserChange(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api.logout().catch(() => undefined);
    onUserChange(null);
    setPlans([]);
    setSelected([]);
    setCompare(null);
  }

  async function save() {
    if (!calcResult) {
      setError('请先完成一次测算');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.savePlan({
        scenario,
        title: title.trim() || `双城方案 ${new Date().toLocaleDateString('zh-CN')}`,
        input,
        calcResult,
        actionCard: actionCard ?? undefined,
      });
      setTitle('');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1]!, id];
      return [...prev, id];
    });
  }

  async function runCompare() {
    if (selected.length !== 2) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.comparePlans([selected[0]!, selected[1]!]);
      setCompare(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PK 失败');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    await api.deletePlan(id).catch(() => undefined);
    setSelected((prev) => prev.filter((x) => x !== id));
    await refresh();
  }

  return (
    <Drawer open={open} title="我的双城方案库" subtitle="登录后可保存方案，勾选任意两个做横向 PK" onClose={onClose}>
      {!user ? (
        <div className="card">
          <p className="text-sm muted">{t('游客可完整体验全部测算；登录后可保存方案并做双方案 PK。')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => void login()} disabled={busy}>
              {t('本地演示登录')}
            </button>
            <a className="btn" href={apiUrl('/api/auth/zhihu/login')}>
              {t('知乎账号登录')}
            </a>
          </div>
          <p className="mt-2 text-[11px] muted">
            {t('知乎 OAuth 需在 .env 配置 ZHIHU_OAUTH_APP_ID / APP_KEY，并在 12.05 项目大厅登记一致的回调地址。')}
          </p>
        </div>
      ) : (
        <>
          <div className="card mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">{user.fullname}</p>
              <p className="text-[11px] muted">{user.headline ?? user.provider}</p>
            </div>
            <button className="btn" onClick={() => void logout()}>
              {t('退出登录')}
            </button>
          </div>

          <div className="card mb-3">
            <label className="label">{t('保存当前方案')}</label>
            <div className="flex gap-2">
              <input className="input" placeholder={t('方案名称（可选）')} value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="btn btn-primary shrink-0" onClick={() => void save()} disabled={busy}>
                {t('保存')}
              </button>
            </div>
          </div>

          <div className="card mb-3">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="font-bold">
                {t('方案列表')} <span className="muted text-xs">({plans.length})</span>
              </h4>
              <button className="btn btn-primary" onClick={() => void runCompare()} disabled={selected.length !== 2 || busy}>
                {t('PK 选中的两个方案')}
              </button>
            </div>
            {plans.length === 0 ? (
              <p className="py-6 text-center text-sm muted">{t('还没有保存过方案')}</p>
            ) : (
              <div className="space-y-2">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${selected.includes(plan.id) ? 'border-teal-600 bg-[var(--bb-accent-soft)]' : ''}`}
                    style={{ borderColor: selected.includes(plan.id) ? undefined : 'var(--bb-line)' }}
                  >
                    <input type="checkbox" checked={selected.includes(plan.id)} onChange={() => toggle(plan.id)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{plan.title}</p>
                      <p className="text-[11px] muted">
                        {plan.scenario} · {plan.calcResult.verdict.score}/100 · {new Date(plan.createdAt).toLocaleString('zh-CN')}
                      </p>
                    </div>
                    <button className="text-xs text-rose-600" onClick={() => void remove(plan.id)}>
                      {t('删除')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {compare ? (
            <div className="card">
              <h4 className="font-bold">{compare.verdictTitle}</h4>
              <p className="mt-1 text-sm muted">{compare.verdictSummary}</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs muted">
                      <th className="py-2">{t('维度')}</th>
                      <th className="py-2">{compare.plans[0].title}</th>
                      <th className="py-2">{compare.plans[1].title}</th>
                      <th className="py-2">{t('优势')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compare.dimensions.map((dim) => (
                      <tr key={dim.dimension} className="border-t" style={{ borderColor: 'var(--bb-line)' }}>
                        <td className="py-2 font-medium">{t(dim.dimension)}</td>
                        <td className="py-2">{dim.planA}</td>
                        <td className="py-2">{dim.planB}</td>
                        <td className="py-2 font-semibold text-[var(--bb-accent-ink)]">
                          {dim.advantage === 'tie' ? '—' : dim.advantage}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}

      {error ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
    </Drawer>
  );
}
