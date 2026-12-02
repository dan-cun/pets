import type { PetExtra } from '@baybridge/shared';
import { useTC } from '../../lib/tc';

type SceneState = 'idle' | 'preparing' | 'ready' | 'conditional' | 'blocked';

const SCENE_TONE: Record<SceneState, { title: string; badge: string; accent: string; bg: string }> = {
  idle: { title: '宠物档案待完善', badge: '待建档', accent: '#64748b', bg: 'from-slate-50 to-white' },
  preparing: { title: '行李正在打包', badge: '准备中', accent: '#0d9488', bg: 'from-teal-50 to-white' },
  ready: { title: '可以出发', badge: '条件满足', accent: '#0d9488', bg: 'from-teal-50 to-white' },
  conditional: { title: '有条件可出发', badge: '待补齐', accent: '#d97706', bg: 'from-amber-50 to-white' },
  blocked: { title: '当前不可出发', badge: '被拦截', accent: '#dc2626', bg: 'from-rose-50 to-white' },
};

function pickScene(extra: PetExtra): SceneState {
  if (extra.feasibility.status === 'blocked') return 'blocked';
  if (extra.feasibility.status === 'conditional') return 'conditional';
  const missing = extra.materials.filter((m) => m.status === 'missing' || m.status === 'expired').length;
  return missing > 0 ? 'preparing' : 'ready';
}

function bubbleText(extra: PetExtra, state: SceneState): string {
  if (state === 'blocked') return extra.feasibility.reasons[0]?.text ?? '存在硬性拦截项，请先处理红黄线。';
  if (state === 'conditional') return `最早 ${extra.feasibility.earliestDate} 出发，还需补齐 ${extra.materials.filter((m) => m.status !== 'have').length} 项材料。`;
  if (state === 'ready') return `最早 ${extra.feasibility.earliestDate} 可出发，材料与手续均已对齐。`;
  return `还差 ${extra.materials.filter((m) => m.status !== 'have').length} 项材料，先办芯片与狂犬疫苗。`;
}

function PetArt({ state }: { state: SceneState }) {
  const accent = SCENE_TONE[state].accent;
  const mouth =
    state === 'blocked'
      ? 'M86 108 Q96 100 106 108'
      : state === 'conditional'
        ? 'M86 106 Q96 108 106 106'
        : 'M86 104 Q96 113 106 104';
  const eyes = state === 'blocked' ? 'M84 88 l8 5 M108 88 l-8 5' : '';
  return (
    <svg
      width="152"
      height="152"
      viewBox="0 0 152 152"
      role="img"
      aria-label={SCENE_TONE[state].title}
      className={state === 'ready' ? 'motion-safe:animate-[pet-float_3s_ease-in-out_infinite]' : undefined}
    >
      <ellipse cx="76" cy="140" rx="44" ry="7" fill="rgba(15,61,92,0.10)" />
      <rect x="34" y="64" width="84" height="72" rx="14" fill={accent} opacity="0.92" />
      <rect x="40" y="70" width="72" height="60" rx="10" fill="#ffffff" opacity="0.16" />
      <path d="M58 64 v-6 a10 10 0 0 1 10-10 h16 a10 10 0 0 1 10 10 v6" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" />
      <rect x="46" y="92" width="60" height="3" rx="1.5" fill="#ffffff" opacity="0.55" />
      <ellipse cx="76" cy="104" rx="26" ry="22" fill="#fff7ed" />
      <path d="M54 92 l-6-18 16 8 z" fill="#f59e0b" opacity="0.9" />
      <path d="M98 92 l6-18 -16 8 z" fill="#f59e0b" opacity="0.9" />
      {state === 'blocked' ? (
        <g stroke="#dc2626" strokeWidth="3" strokeLinecap="round">
          <path d={eyes} />
        </g>
      ) : (
        <g fill="#1f2937">
          <circle cx="66" cy="100" r="3.2" />
          <circle cx="86" cy="100" r="3.2" />
        </g>
      )}
      <path d={mouth} fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="54" cy="108" r="4" fill={accent} opacity="0.25" />
      <circle cx="98" cy="108" r="4" fill={accent} opacity="0.25" />
      {state === 'ready' ? (
        <g>
          <circle cx="120" cy="58" r="12" fill="#0d9488" />
          <path d="M114 58 l4 4 8-8" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : null}
      {state === 'blocked' ? (
        <g>
          <circle cx="120" cy="58" r="12" fill="#dc2626" />
          <path d="M115 53 l10 10 M125 53 l-10 10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ) : null}
      {state === 'conditional' || state === 'preparing' ? (
        <g>
          <circle cx="120" cy="58" r="12" fill="#d97706" />
          <path d="M120 52 v8 M120 64 v1" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ) : null}
    </svg>
  );
}

export function PetScene({
  extra,
  onAction,
  onAsk,
}: {
  extra: PetExtra;
  onAction?: () => void;
  onAsk?: () => void;
}) {
  const { t } = useTC();
  const state = pickScene(extra);
  const tone = SCENE_TONE[state];
  const pendingSteps = extra.touchpoints.filter((s) => s.pending).length;

  return (
    <section
      className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br ${tone.bg} p-4`}
      style={{ borderColor: 'var(--bb-line)' }}
      aria-label={t('宠物出行状态')}
    >
      <style>{`@keyframes pet-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }`}</style>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--bb-accent-ink)]">
            Pet Suitcase · {t('宠物行李箱')}
          </p>
          <h3 className="mt-1 text-lg font-black leading-tight">{t(tone.title)}</h3>
        </div>
        <span
          className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
          style={{ background: tone.accent }}
        >
          {t(tone.badge)}
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <p
          className="relative max-w-[224px] rounded-2xl rounded-bl-sm border bg-white/90 px-3 py-2 text-xs leading-relaxed shadow-sm"
          style={{ borderColor: 'var(--bb-line)' }}
        >
          {t(bubbleText(extra, state))}
        </p>
        <div className="-mb-2 shrink-0">
          <PetArt state={state} />
        </div>
      </div>

      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-label={t('四道手续进度')}>
        {extra.touchpoints.map((step) => (
          <div key={step.seq} className="rounded-lg border bg-white/70 px-1.5 py-1 text-center" style={{ borderColor: 'var(--bb-line)' }}>
            <span
              className="mx-auto flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
              style={{ background: step.pending ? '#d97706' : '#0d9488' }}
            >
              {step.seq}
            </span>
            <p className="mt-0.5 truncate text-[10px] muted" title={step.title}>
              {t(step.title)}
            </p>
          </div>
        ))}
      </div>

      {pendingSteps > 0 ? (
        <p className="mt-2 text-[11px] text-amber-700">
          {pendingSteps} {t('道手续窗口待官方核验，先按建议时间准备')}
        </p>
      ) : null}

      <div className="mt-3 flex gap-2">
        {onAction ? (
          <button className="btn btn-primary h-11 flex-1" onClick={onAction}>
            {t('生成行动卡')}
          </button>
        ) : null}
        {onAsk ? (
          <button className="btn h-11 flex-1" onClick={onAsk}>
            {t('追问细节')}
          </button>
        ) : null}
      </div>
    </section>
  );
}
