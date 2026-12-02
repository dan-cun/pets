import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StandardCalcResult } from '@baybridge/shared';
import { useTC } from '../../lib/tc';

export function CostBars({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  const data = result.costComparison.items.map((item) => ({
    name: t(item.label),
    baseline: item.baselineHkd,
    crossBorder: item.crossBorderHkd,
  }));
  return (
    <div className="card">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h3 className="font-bold">{t('资金总账拆解')}</h3>
          <p className="text-xs muted">
            {t(result.costComparison.unitLabel)} · {t('净差额')}{' '}
            <span className="font-semibold text-[var(--bb-accent-ink)]">
              HK$ {result.costComparison.netSavingHkd.toLocaleString()}
            </span>
          </p>
        </div>
        <span className="chip">{t('HKD')}</span>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--bb-line)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--bb-muted)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--bb-muted)' }} width={60} />
            <Tooltip
              formatter={(value: number) => `HK$ ${Number(value).toLocaleString()}`}
              contentStyle={{ background: 'var(--bb-card)', border: '1px solid var(--bb-line)', color: 'var(--bb-ink)' }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="baseline" name={t(result.costComparison.baselineLabel)} fill="#94a3b8" radius={[6, 6, 0, 0]} />
            <Bar dataKey="crossBorder" name={t(result.costComparison.crossBorderLabel)} fill="#0d9488" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ChartsSection({ result }: { result: StandardCalcResult }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <CostBars result={result} />
      <RadarPanel result={result} />
    </div>
  );
}

export function RadarPanel({ result }: { result: StandardCalcResult }) {
  const { t } = useTC();
  const data = result.radar.map((p) => ({ axis: t(p.axis), baseline: p.baseline, crossBorder: p.crossBorder }));
  return (
    <div className="card">
      <h3 className="mb-1 font-bold">{t('五维生活雷达')}</h3>
      <p className="mb-2 text-xs muted">{t('灰色为本地基准，青色为跨境方案')}</p>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid stroke="var(--bb-line)" />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 12, fill: 'var(--bb-muted)' }} />
            <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--bb-muted)' }} />
            <Radar name={t('本地基准')} dataKey="baseline" stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.22} />
            <Radar name={t('跨境方案')} dataKey="crossBorder" stroke="#0d9488" fill="#0d9488" fillOpacity={0.35} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Tooltip />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
