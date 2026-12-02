import { useMemo, useState } from 'react';
import type { AuthUser, StandardCalcResult } from '@baybridge/shared';
import { api } from '../../lib/api';
import { useTC } from '../../lib/tc';
import { Drawer } from './Drawer';

interface Props {
  open: boolean;
  onClose: () => void;
  input: Record<string, unknown>;
  result: StandardCalcResult | null;
  user: AuthUser | null;
  onUserChange: (user: AuthUser) => void;
  senior: boolean;
  onSeniorChange: (senior: boolean) => void;
}

const STEPS = ['看路线', '看代价', '定身份', '列计划', '做承诺'];

const ROUTE_LABEL: Record<string, string> = {
  'mainland-macau': '内地 → 澳门',
  'mainland-hk': '内地 → 香港',
  'hk-mainland': '香港 → 内地',
  'macau-mainland': '澳门 → 内地',
};

const PET_PAINS = [
  '“带宠物两天往返”在多数方向根本不成立',
  '抗体采血有 90–365 天窗口，错过要重来',
  '芯片号、疫苗记录、证书不一致会直接作废',
];

export function Onboarding(props: Props) {
  const { open, onClose, input, result, user, onUserChange, senior, onSeniorChange } = props;
  const { t } = useTC();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user?.fullname ?? '湾区体验官');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const planItems = useMemo(() => {
    if (result?.recommendations.length) {
      return result.recommendations.slice(0, 3).map((r) => `${r.name}：${r.highlight}`);
    }
    return PET_PAINS;
  }, [result]);

  async function commit() {
    if (!result || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      let current = user;
      if (!current) {
        const res = await api.mockLogin(name.trim() || undefined);
        current = res.user;
        onUserChange(current);
      }
      await api.savePlan({
        scenario: 'pet',
        title: `${current.fullname} · 携宠跨境承诺`,
        input,
        calcResult: result,
      });
      try {
        localStorage.setItem('bb.onboarded', '1');
      } catch {
        // ignore storage failures
      }
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Drawer open={open} title="5 步看懂这趟能不能走" subtitle="先看清风险，再做能兑现的承诺" onClose={onClose} width="max-w-xl">
      <ol className="mb-4 flex gap-1.5" aria-label={t('引导步骤')}>
        {STEPS.map((label, idx) => (
          <li
            key={label}
            aria-current={idx === step ? 'step' : undefined}
            className={`flex-1 rounded-full px-2 py-1 text-center text-[11px] font-semibold ${
              idx <= step ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {idx + 1}. {t(label)}
          </li>
        ))}
      </ol>

      <div className="min-h-[300px]">
        {step === 0 ? (
          <section>
            <h4 className="font-bold">{t('先确认这趟带谁、走哪条线')}</h4>
            <div className="mt-3 rounded-xl border p-4" style={{ borderColor: 'var(--bb-line)' }}>
              <p className="text-sm font-semibold">
                {t(ROUTE_LABEL[String(input.route ?? '')] ?? '待选择路线')} ·{' '}
                {input.species === 'dog' ? t('狗') : t('猫')} · {Number(input.petCount ?? 1)} {t('只')}
              </p>
              <p className="mt-1 text-xs muted">
                {t('目前只保留携宠跨境一条主线；路线、物种与日期可在下方参数卡里调整。')}
              </p>
            </div>
          </section>
        ) : null}

        {step === 1 ? (
          <section>
            <h4 className="font-bold">{t('不提前算清楚，代价是什么？')}</h4>
            <ul className="mt-3 space-y-2">
              {PET_PAINS.map((pain) => (
                <li key={pain} className="rounded-xl border-l-4 border-l-amber-400 bg-amber-50 px-3 py-2 text-sm">
                  {t(pain)}
                </li>
              ))}
            </ul>
            {result ? (
              <p className="mt-3 rounded-xl bg-[var(--bb-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--bb-accent-ink)]">
                {t('本题结论')}：{result.verdict.headline}
              </p>
            ) : null}
          </section>
        ) : null}

        {step === 2 ? (
          <section>
            <h4 className="font-bold">{t('这份结论是给谁看的？')}</h4>
            <label className="mt-3 block">
              <span className="label">{t('称呼')}</span>
              <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="mt-3 flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: 'var(--bb-line)' }}>
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={senior}
                onChange={(e) => onSeniorChange(e.target.checked)}
              />
              <span className="text-sm">{t('家里长辈也会一起看（自动开启适老大字）')}</span>
            </label>
          </section>
        ) : null}

        {step === 3 ? (
          <section>
            <h4 className="font-bold">{t('先做这三件事')}</h4>
            <ol className="mt-3 space-y-2">
              {planItems.map((item, idx) => (
                <li key={item} className="flex gap-2 rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--bb-line)' }}>
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
            {!result ? <p className="mt-2 text-xs muted">{t('测算结果返回后，这里会自动换成与你参数匹配的行动项。')}</p> : null}
          </section>
        ) : null}

        {step === 4 ? (
          <section>
            <h4 className="font-bold">{t('给自己一个可兑现的期限')}</h4>
            <label className="mt-3 block">
              <span className="label">{t('我将在这一天前完成第一步')}</span>
              <input type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
              {t('承诺会以方案形式保存')}：{name || t('我')} · {t('在')} {deadline} {t('前完成')}
              {result ? `「${result.verdict.headline}」` : t('这份携宠计划')}
            </p>
            {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
            {saved ? <p className="mt-2 text-sm font-semibold text-[var(--bb-accent-ink)]">{t('已保存到方案库，可在顶部「方案库」查看。')}</p> : null}
          </section>
        ) : null}
      </div>

      <div className="mt-4 flex gap-2">
        <button className="btn flex-1" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          {t('上一步')}
        </button>
        {step < STEPS.length - 1 ? (
          <button className="btn btn-primary flex-1" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
            {t('下一步')}
          </button>
        ) : (
          <button className="btn btn-primary flex-1" onClick={() => void commit()} disabled={submitting || !result || saved}>
            {submitting ? t('保存中…') : saved ? t('已完成') : t('保存承诺')}
          </button>
        )}
      </div>
    </Drawer>
  );
}
