import { useState } from 'react';
import type { IntelCompareResponse, ScenarioId } from '@baybridge/shared';
import { api } from '../../lib/api';
import { useTC } from '../../lib/tc';

interface Props {
  scenario: ScenarioId;
  input: Record<string, unknown>;
}

export function DualIntelPanel({ scenario, input }: Props) {
  const { t } = useTC();
  const [data, setData] = useState<IntelCompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focusTopic, setFocusTopic] = useState('');

  async function load(forceRefresh = false) {
    setLoading(true);
    setError('');
    try {
      const res = await api.compareIntel({ scenario, input, focusTopic: focusTopic || undefined, forceRefresh });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '拉取失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-bold">
            {t('官方政策口径')} × {t('知乎真实体感')}
          </h3>
          <p className="mt-1 text-xs muted">
            {t('并发检索全网权威来源与知乎高赞实测，由 deepseek-v4-flash 提炼“温差洞察”。')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            className="input max-w-[220px]"
            placeholder={t('聚焦话题（可选）')}
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
          />
          <button className="btn btn-primary" onClick={() => load(false)} disabled={loading}>
            {loading ? t('检索中…') : data ? t('重新拉取') : t('拉取双栏情报')}
          </button>
          {data ? (
            <button className="btn" onClick={() => load(true)} disabled={loading}>
              {t('强制刷新')}
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}

      {data ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="chip">{data.meta.generatedBy}</span>
            <span className="chip">{data.meta.zhihuQuery}</span>
            {data.meta.degraded ? (
              <span className="rounded-full bg-amber-100 px-2 py-1 font-medium text-amber-800">
                {t('降级兜底')}：{t(data.meta.degradedReason ?? '')}
              </span>
            ) : null}
            {data.meta.cached ? <span className="chip">{t('6 小时缓存命中')}</span> : null}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold">
                <span className="h-2 w-2 rounded-full bg-sky-600" />
                {t('全网官方口径')}
              </h4>
              <div className="space-y-2">
                {data.officialFacts.map((fact) => (
                  <a
                    key={fact.url + fact.title}
                    href={fact.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border p-3 transition hover:border-teal-500"
                    style={{ borderColor: 'var(--bb-line)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{t(fact.title)}</span>
                      <span className="chip">{t(fact.authorityLevel ?? fact.sourceName)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed muted">{t(fact.summary)}</p>
                  </a>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold">
                <span className="h-2 w-2 rounded-full bg-teal-600" />
                {t('知乎社区实测')}
              </h4>
              <div className="space-y-2">
                {data.communityVoices.map((voice) => (
                  <a
                    key={voice.url + voice.title}
                    href={voice.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border p-3 transition hover:border-teal-500"
                    style={{ borderColor: 'var(--bb-line)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{t(voice.title)}</span>
                      <span className="text-[11px] muted">
                        {voice.voteUpCount} 赞 · {voice.commentCount} 评
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed muted">{t(voice.excerpt)}</p>
                    <p className="mt-1 text-[11px] text-[var(--bb-accent-ink)]">
                      {voice.authorName}
                      {voice.authorBadge ? ` · ${voice.authorBadge}` : ''}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <h4 className="mb-2 text-sm font-bold text-amber-700">{t('温差洞察卡')}</h4>
            <div className="grid gap-2 md:grid-cols-2">
              {data.gapAlerts.map((gap) => (
                <div key={gap.title} className="rounded-xl border-l-4 border-amber-500 bg-amber-50/70 p-3">
                  <p className="text-sm font-semibold">{t(gap.title)}</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    <span className="font-semibold text-sky-700">{t('政策口径')}：</span>
                    {t(gap.policyClaim)}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed">
                    <span className="font-semibold text-[var(--bb-accent-ink)]">{t('真实体感')}：</span>
                    {t(gap.communityReality)}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-amber-800">{t(gap.actionableTip)}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
