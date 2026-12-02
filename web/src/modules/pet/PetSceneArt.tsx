import type { PetSpecies } from '@baybridge/shared';

export type PetSceneState = 'idle' | 'checking' | 'pass' | 'alert' | 'celebrate';

const STATE_LABEL: Record<PetSceneState, string> = {
  idle: '待建档，正在等你填路线',
  checking: '正在核对四道手续',
  pass: '全部条件满足，可以出发',
  alert: '有红黄线需要先处理',
  celebrate: '方案已保存',
};

export function CityBackdrop({ variant }: { variant: 'macau' | 'hk' }) {
  return (
    <svg
      viewBox="0 0 375 440"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--bb-scene-sky-a)" />
          <stop offset="72%" stopColor="var(--bb-scene-sky-b)" />
        </linearGradient>
        <radialGradient id="bb-sun-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--bb-scene-glow)" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>

      <rect width="375" height="440" fill="url(#bb-sky)" />
      <circle cx="286" cy="86" r="62" fill="url(#bb-sun-glow)" />
      <circle cx="286" cy="86" r="22" fill="var(--bb-scene-sun)" opacity="0.9" />

      <g fill="var(--bb-scene-far)" opacity="0.65">
        <ellipse cx="74" cy="72" rx="34" ry="10" />
        <ellipse cx="96" cy="64" rx="22" ry="11" />
        <ellipse cx="238" cy="52" rx="28" ry="9" />
        <ellipse cx="258" cy="46" rx="18" ry="8" />
      </g>

      <g fill="var(--bb-scene-far)">
        <rect x="8" y="196" width="24" height="96" rx="3" />
        <rect x="38" y="172" width="30" height="120" rx="3" />
        <rect x="74" y="210" width="20" height="82" rx="3" />
        <rect x="100" y="186" width="26" height="106" rx="3" />
        <rect x="20" y="236" width="90" height="56" rx="4" opacity="0.55" />
      </g>

      <g fill="var(--bb-scene-mid)">
        {variant === 'macau' ? (
          <>
            <path d="M262 236c0-34 22-58 50-58s50 24 50 58v56h-100z" />
            <rect x="296" y="132" width="18" height="54" rx="4" />
            <path d="M305 120l10 20h-20z" />
            <circle cx="305" cy="196" r="7" opacity="0.8" />
            <path d="M244 240h120v20H244z" opacity="0.7" />
          </>
        ) : (
          <>
            <rect x="254" y="150" width="34" height="142" rx="6" />
            <rect x="296" y="186" width="26" height="106" rx="4" />
            <rect x="328" y="168" width="40" height="124" rx="6" />
            <path d="M254 150l17-18 17 18z" />
            <path d="M328 168l20-16 20 16z" />
            <rect x="262" y="172" width="18" height="18" rx="2" fill="var(--bb-scene-sky-a)" opacity="0.35" />
            <rect x="336" y="190" width="24" height="86" rx="3" opacity="0.55" />
          </>
        )}
      </g>

      <rect x="0" y="292" width="375" height="82" fill="var(--bb-scene-water)" />
      <g stroke="var(--bb-scene-water)" strokeWidth="2" opacity="0.8">
        <path d="M16 310h52M72 326h38M112 344h60M210 316h54M242 336h46M36 356h44" />
      </g>

      <g fill="none" stroke="var(--bb-scene-bridge)" strokeLinecap="round">
        <path d="M42 318c58-54 150-54 208 0" strokeWidth="7" />
        <path d="M42 318c58-42 150-42 208 0" strokeWidth="2" opacity="0.5" />
        <path d="M74 296v22M120 280v22M168 274v24M216 280v22M256 296v22" strokeWidth="3" />
      </g>
      <g fill="var(--bb-scene-near)" opacity="0.9">
        <circle cx="48" cy="322" r="9" />
        <circle cx="246" cy="322" r="9" />
        <path d="M18 328h58v12H18zM232 328h56v12h-56z" opacity="0.55" />
      </g>

      <rect y="374" width="375" height="66" fill="var(--bb-scene-mid)" opacity="0.55" />
      <path d="M0 386c80-22 160-22 240 0s90 8 135-2v56H0z" fill="var(--bb-scene-near)" opacity="0.35" />
    </svg>
  );
}

export function PetArt({ state, species }: { state: PetSceneState; species: PetSpecies }) {
  const cat = species === 'cat';
  const waking = state === 'checking';
  const happy = state === 'pass' || state === 'celebrate';
  const alert = state === 'alert';
  const body = cat ? 'var(--bb-warm-card)' : '#f0dcc0';
  const accent = 'var(--bb-warm-accent)';
  const ink = 'var(--bb-warm-text)';

  return (
    <svg
      width="152"
      height="152"
      viewBox="0 0 152 152"
      role="img"
      aria-label={STATE_LABEL[state]}
      className={state === 'alert' ? 'bb-shake-once' : state === 'idle' ? 'bb-breathe' : undefined}
    >
      <ellipse cx="76" cy="142" rx="43" ry="6" fill="rgba(59,52,44,0.14)" />

      <g>
        <rect x="36" y="92" width="80" height="48" rx="13" fill={accent} />
        <rect x="42" y="98" width="68" height="36" rx="9" fill="#ffffff" opacity="0.16" />
        <path d="M60 92v-6a10 10 0 0 1 10-10h12a10 10 0 0 1 10 10v6" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" />
        <rect x="48" y="112" width="56" height="3" rx="1.5" fill="#fff" opacity="0.5" />
      </g>

      <g>
        <path
          d={cat ? 'M46 62 40 30l26 14h20l26-14-6 32' : 'M44 60 38 40c-2-10 8-14 14-8l10 12h28l10-12c6-6 16-2 14 8l-6 20'}
          fill={body}
          stroke={ink}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <ellipse cx="76" cy="70" rx="33" ry="28" fill={body} stroke={ink} strokeWidth="2.2" />

        {cat ? (
          <>
            <path d="M60 50v8M92 50v8" stroke={ink} strokeWidth="2" strokeLinecap="round" opacity="0.4" />
            <path d="M46 66h-9M106 66h9" stroke={ink} strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
          </>
        ) : (
          <ellipse cx="76" cy="80" rx="15" ry="11" fill="#fff7ea" opacity="0.85" />
        )}

        {waking ? (
          <g>
            <rect x="60" y="64" width="32" height="3" rx="1.5" fill={ink} opacity="0.45" className="bb-scan" />
            <path d="M62 68q6 4 12 0M90 68q-6 4-12 0" fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        ) : happy ? (
          <path d="M62 68q7-8 14 0M90 68q-7-8-14 0" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        ) : alert ? (
          <g stroke={ink} strokeWidth="2.6" strokeLinecap="round">
            <path d="M63 66l8 6M89 66l-8 6" />
          </g>
        ) : (
          <g fill={ink}>
            <ellipse cx="65" cy="68" rx="3.4" ry="4.2" />
            <ellipse cx="87" cy="68" rx="3.4" ry="4.2" />
            <circle cx="64" cy="66.5" r="1.1" fill="#fff" />
            <circle cx="86" cy="66.5" r="1.1" fill="#fff" />
          </g>
        )}

        <path
          d={happy ? 'M69 79q7 7 14 0' : alert ? 'M70 83q6-5 12 0' : 'M71 80q5 3 10 0'}
          fill="none"
          stroke={ink}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <ellipse cx="55" cy="78" rx="6" ry="3.4" fill={accent} opacity="0.16" />
        <ellipse cx="97" cy="78" rx="6" ry="3.4" fill={accent} opacity="0.16" />
      </g>

      {state === 'checking' ? (
        <g>
          <rect x="104" y="66" width="28" height="34" rx="6" fill="var(--bb-warm-card)" stroke={accent} strokeWidth="2" />
          <path d="M110 74h16M110 80h16M110 86h10" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : null}

      {happy ? (
        <g className={state === 'pass' ? 'bb-float' : undefined}>
          <circle cx="122" cy="54" r="12" fill="var(--bb-state-pass)" />
          <path d="M116 54l4 4 8-8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M30 50l2 4 4 2-4 2-2 4-2-4-4-2 4-2zM128 96l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="var(--bb-scene-sun)" />
        </g>
      ) : null}

      {alert ? (
        <g>
          <circle cx="122" cy="54" r="12" fill="var(--bb-state-blocked)" />
          <path d="M122 47v8M122 60v1.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ) : null}

      {state === 'celebrate' ? (
        <g fill="var(--bb-warm-caution)">
          <circle cx="40" cy="42" r="3" />
          <circle cx="52" cy="32" r="2" />
          <circle cx="112" cy="36" r="2.5" />
          <path d="M96 28l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" />
        </g>
      ) : null}
    </svg>
  );
}
