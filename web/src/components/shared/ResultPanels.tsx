import type { StandardCalcResult } from '@baybridge/shared';
import { useTC } from '../../lib/tc';

const TONE: Record<string, string> = {
  neutral: 'var(--bb-ink)',
  positive: 'var(--bb-accent-ink)',
  warning: 'var(--bb-warning)',
  danger: 'var(--bb-danger)',
};

export function VerdictCard({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  const palette =
    result.verdict.level === 'recommended'
      ? 'from-teal-600 to-emerald-500'
      : result.verdict.level === 'caution'
        ? 'from-amber-500 to-orange-500'
        : 'from-rose-600 to-red-500';
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${palette} p-5 text-white shadow-card`}>
      <div className="flex items-center justify-between gap-4">
        <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
          {t('综合结论')} · {result.verdict.score}/100
        </span>
        <span className="text-xs opacity-80">
          {t('数据口径')} {result.dataAsOf} · 1 HKD ≈ {result.fxRateHkdToRmb} RMB
        </span>
      </div>
      <h2 className="mt-3 text-xl font-bold leading-snug">{t(result.verdict.headline)}</h2>
      <p className="mt-2 text-sm leading-relaxed text-white/90">{t(result.verdict.summary)}</p>
    </div>
  );
}

export function MetricCards({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {result.metrics.map((metric) => (
        <div key={metric.id} className="card-tight">
          <p className="text-xs muted">{t(metric.label)}</p>
          <p className="mt-1 text-lg font-bold" style={{ color: TONE[metric.tone] }}>
            {metric.value}
          </p>
          {metric.subtext ? <p className="mt-1 text-[11px] muted">{t(metric.subtext)}</p> : null}
        </div>
      ))}
    </div>
  );
}

export function TimelinePanel({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  if (!result.segments?.length) return null;
  const total = result.segments.reduce((sum, s) => sum + s.minutes, 0);
  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold">{t('关键节点（单次行程）')}</h3>
        <span className="chip">
          {t('合计')} {total} {t('分钟')}
        </span>
      </div>
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
        {result.segments.map((seg) => (
          <div
            key={seg.label}
            style={{ width: `${(seg.minutes / total) * 100}%`, background: seg.color }}
            title={`${t(seg.label)} ${seg.minutes} 分钟`}
          />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {result.segments.map((seg) => (
          <div key={seg.label} className="rounded-lg border p-2" style={{ borderColor: 'var(--bb-line)' }}>
            <div className="flex items-center gap-1.5 text-xs muted">
              <span className="h-2 w-2 rounded-full" style={{ background: seg.color }} />
              {t(seg.label)}
            </div>
            <div className="mt-1 text-sm font-semibold">
              {seg.minutes} {t('分钟')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const SEVERITY_LABEL: Record<string, string> = {
  danger: '红线',
  warning: '注意',
  info: '提示',
};
const SEVERITY_COLOR: Record<string, string> = {
  danger: '#dc2626',
  warning: '#d97706',
  info: '#0284c7',
};

export function AlertsPanel({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  return (
    <div className="card">
      <h3 className="mb-3 font-bold">
        {t('规则红线与风险提醒')} <span className="muted text-xs">({result.alerts.length})</span>
      </h3>
      <div className="space-y-2">
        {result.alerts.map((alert) => (
          <div key={alert.id} className={`rounded-xl bg-[var(--bb-card)] p-3 severity-${alert.severity}`} style={{ border: '1px solid var(--bb-line)' }}>
            <div className="flex items-center gap-2">
              <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: SEVERITY_COLOR[alert.severity] }}>
                {t(SEVERITY_LABEL[alert.severity] ?? '提示')}
              </span>
              <span className="text-sm font-semibold">{t(alert.title)}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed muted">{t(alert.detail)}</p>
            {alert.citationUrl ? (
              <a className="mt-1 inline-block text-[11px] text-[var(--bb-accent-ink)] underline" href={alert.citationUrl} target="_blank" rel="noreferrer">
                {t(alert.citationLabel ?? '官方来源')}
              </a>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function RecommendationsPanel({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  const palette = ['#0d9488', '#0f766e', '#f59e0b'];
  return (
    <div className="card">
      <h3 className="mb-3 font-bold">{t('智能匹配推荐 Top 3')}</h3>
      <div className="space-y-2">
        {result.recommendations.map((rec, idx) => (
          <div key={rec.id} className="flex gap-3 rounded-xl border p-3" style={{ borderColor: 'var(--bb-line)' }}>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ background: palette[idx % palette.length] }}
            >
              {idx + 1}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{t(rec.name)}</span>
                {rec.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="chip">
                    {t(tag)}
                  </span>
                ))}
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--bb-accent-ink)]">{t(rec.highlight)}</p>
              <p className="mt-0.5 text-[11px] muted">{t(rec.detail)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
