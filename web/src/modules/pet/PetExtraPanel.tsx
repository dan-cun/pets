import type { PetExtra, PetMaterial, StandardCalcResult } from '@baybridge/shared';
import { useTC } from '../../lib/tc';
import { PetScene } from './PetScene';

const STATUS_STYLE: Record<PetMaterial['status'], { label: string; badge: string; dot: string }> = {
  have: { label: '已具备', badge: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' },
  pending: { label: '待核', badge: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
  missing: { label: '待补', badge: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500' },
  expired: { label: '已过期', badge: 'bg-rose-100 text-rose-700', dot: 'bg-rose-500' },
};

export function PetExtraPanel({
  result,
  onAction,
  onAsk,
}: {
  result: StandardCalcResult;
  onAction?: () => void;
  onAsk?: () => void;
}) {
  const { t } = useTC();
  const extra = result.extra?.['pet'] as PetExtra | undefined;
  if (!extra) return null;

  return (
    <div className="space-y-4">
      <PetScene extra={extra} onAction={onAction} onAsk={onAsk} />

      {extra.redlines.length > 0 ? (
        <div className="card">
          <h3 className="font-bold">{t('红黄线 · 先处理再订票')}</h3>
          <ul className="mt-2 space-y-2">
            {extra.redlines.map((line) => (
              <li
                key={line.code}
                className={`rounded-xl border-l-4 px-3 py-2 ${
                  line.severity === 'danger' ? 'border-l-rose-500 bg-rose-50' : 'border-l-amber-500 bg-amber-50'
                }`}
              >
                <p className={`text-sm font-bold ${line.severity === 'danger' ? 'text-rose-700' : 'text-amber-800'}`}>
                  {t(line.title)}
                </p>
                <p className="mt-0.5 text-[11px] muted">{t(line.detail)}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold">{t('宠物档案 · 材料清单')}</h3>
            <p className="text-xs muted">{t('芯片、疫苗、抗体与证书按四道手续归档')}</p>
          </div>
          <span className="chip">{t('口径')} {extra.asOf}</span>
        </div>
        <ul className="space-y-2">
          {extra.materials.map((material) => {
            const style = STATUS_STYLE[material.status];
            return (
              <li
                key={material.id}
                className="rounded-xl border p-3"
                style={{ borderColor: 'var(--bb-line)' }}
              >
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                  <span className="text-sm font-bold">{t(material.label)}</span>
                  <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${style.badge}`}>
                    {t(style.label)}
                  </span>
                </div>
                {material.due ? (
                  <p className="mt-1 text-[11px] muted">
                    {t('期限')} {material.due}
                  </p>
                ) : null}
                {material.note ? <p className="mt-1 text-[11px] muted">{t(material.note)}</p> : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <h3 className="font-bold">{t('四道手续 · 先后不能反')}</h3>
        <ol className="mt-3 space-y-2">
          {extra.touchpoints.map((step) => (
            <li key={step.seq} className="rounded-xl border p-3" style={{ borderColor: 'var(--bb-line)' }}>
              <div className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                  {step.seq}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold">{t(step.title)}</p>
                  <p className="text-[11px] muted">{t(step.place)}</p>
                </div>
                <span className="ml-auto shrink-0 text-[11px] muted">
                  {step.window ? `${step.window.from} → ${step.window.to}` : t('窗口待核')}
                </span>
              </div>
              {step.docs.length > 0 ? (
                <p className="mt-2 text-[11px] muted">{step.docs.map((doc) => t(doc)).join(' · ')}</p>
              ) : null}
              {step.feeHkd !== undefined ? (
                <p className="mt-1 text-[11px] font-semibold text-[var(--bb-accent-ink)]">HK${step.feeHkd}</p>
              ) : null}
            </li>
          ))}
        </ol>
      </div>

      {extra.pending.length > 0 ? (
        <div className="card">
          <h3 className="font-bold">{t('口径待核 · 官方热线')}</h3>
          <ul className="mt-2 space-y-1.5">
            {extra.pending.map((item) => (
              <li key={item.topic} className="flex items-start justify-between gap-2 text-[11px]">
                <span className="muted">{t(item.topic)}</span>
                <a className="shrink-0 font-semibold text-[var(--bb-accent-ink)]" href={`tel:${item.hotline.replace(/[^\d+]/g, '')}`}>
                  {item.hotline}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
