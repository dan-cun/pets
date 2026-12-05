import { useEffect, useRef, useState } from 'react';
import { PetInputSchema, type PetInput, type RouteId } from '@baybridge/shared';
import { captureWorkspaceStorage, workspaceGeneration, workspaceLocalStorage } from '../lib/游客空间';
import { useTC } from '../lib/tc';
import { CAT_NAMES, CAT_SKIN_STORAGE_KEY, readCatSkin, type CatSkinId } from './猫咪外观';
import { DOG_APPEARANCES, DOG_APPEARANCE_KEY, dogArtwork, readDogAppearance, type DogAppearanceId } from './狗狗外观';
import { WelcomeCover } from './欢迎封面';
import './首次入屋.css';

type Step = 'cover' | 'species' | 'companion' | 'route';
type Species = 'cat' | 'dog' | 'other';
const STEPS: Step[] = ['cover', 'species', 'companion', 'route'];
const ROUTES: { id: RouteId; from: string; to: string }[] = [
  { id: 'mainland-macau', from: '内地', to: '澳门' },
  { id: 'mainland-hk', from: '内地', to: '香港' },
  { id: 'hk-mainland', from: '香港', to: '内地' },
  { id: 'macau-mainland', from: '澳门', to: '内地' },
];
const DRAFT_KEY = 'bb.first-room.draft.v1';
interface SetupDraft { step: Step; species: Species | null; name: string; cat: CatSkinId; dog: DogAppearanceId; route: RouteId | null; companionConfirmed: boolean }
function readSetupDraft(): SetupDraft {
  const empty: SetupDraft = { step: 'cover', species: null, name: '', cat: readCatSkin(), dog: readDogAppearance(), route: null, companionConfirmed: false };
  try {
    const value: unknown = JSON.parse(workspaceLocalStorage.getItem(DRAFT_KEY) || 'null');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return empty;
    const data = value as Record<string, unknown>;
    const species = ['cat', 'dog', 'other'].includes(String(data.species)) ? data.species as Species : null;
    const cat = typeof data.cat === 'string' && Object.hasOwn(CAT_NAMES, data.cat) ? data.cat as CatSkinId : empty.cat;
    const dog = DOG_APPEARANCES.find(item => item.id === data.dog)?.id ?? empty.dog;
    const route = ROUTES.find(item => item.id === data.route)?.id ?? null;
    const companionConfirmed = data.companionConfirmed === true && (species === 'cat' || species === 'dog');
    let step: Step = STEPS.includes(data.step as Step) ? data.step as Step : 'cover';
    if (STEPS.indexOf(step) > 1 && species !== 'cat' && species !== 'dog') step = 'species';
    if (step === 'route' && !companionConfirmed) step = 'companion';
    return { step, species, cat, dog, route, companionConfirmed, name: typeof data.name === 'string' && data.name.length <= 30 ? data.name : '' };
  } catch { return empty; }
}
let activeBack: (() => boolean) | null = null;
/** 原生返回优先调用；保存期间消费返回，避免重复创建或丢失输入。 */
export function backFirstJourneySetup(): boolean {
  return activeBack?.() ?? false;
}

function SetupPortrait({ source, species, label }: { source: string; species: 'cat' | 'dog'; label: string }) {
  const [failed, setFailed] = useState(0);
  const fallback = species === 'cat' ? `${import.meta.env.BASE_URL}assets/cats/black/portrait.webp` : dogArtwork('shiba', 'idle').source;
  useEffect(() => setFailed(0), [source]);
  return failed === 2 ? <span className="first-room-fallback" role="img" aria-label={label}>{species === 'cat' ? '🐈' : '🐕'}</span>
    : <img src={failed ? fallback : source} alt={label} width={300} height={300} draggable={false} onError={() => setFailed(value => value || source === fallback ? 2 : 1)} />;
}

export function FirstJourneySetup({ onCreate, onCancel }: {
  onCreate: (data: { name: string; input: PetInput }, commitAppearance: () => void) => Promise<void>;
  onCancel?: () => void;
}) {
  const { t } = useTC();
  const [initial] = useState(readSetupDraft);
  const [step, setStep] = useState<Step>(initial.step);
  const [species, setSpecies] = useState<Species | null>(initial.species);
  const [name, setName] = useState(initial.name);
  const [cat, setCat] = useState<CatSkinId>(initial.cat);
  const [dog, setDog] = useState<DogAppearanceId>(initial.dog);
  const [route, setRoute] = useState<RouteId | null>(initial.route);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  const busyRef = useRef(false);
  const companionConfirmed = useRef(initial.companionConfirmed);
  const completed = useRef(false);
  const stateRef = useRef({ step, species, onCancel });
  stateRef.current = { step, species, onCancel };

  function navigate(next: Step) {
    if (busyRef.current) return;
    setError('');
    setStep(next);
    if (window.location.hash !== `#setup/${next}`) window.history.pushState(null, '', `#setup/${next}`);
  }
  function cancel() {
    if (!onCancel || busyRef.current) return;
    completed.current = true;
    try { workspaceLocalStorage.removeItem(DRAFT_KEY); } catch { /* 取消不修改原旅程。 */ }
    onCancel();
  }

  useEffect(() => {
    mounted.current = true;
    window.history.replaceState(null, '', `#setup/${initial.step}`);
    const back = () => {
      if (busyRef.current) return true;
      const current = stateRef.current;
      if (current.step === 'cover') {
        if (current.onCancel) {
          completed.current = true;
          try { workspaceLocalStorage.removeItem(DRAFT_KEY); } catch { /* 取消仍可返回旧旅程。 */ }
          current.onCancel();
          return true;
        }
        return false;
      }
      const previous = STEPS[Math.max(0, STEPS.indexOf(current.step) - 1)]!;
      setError(''); setStep(previous);
      window.history.replaceState(null, '', `#setup/${previous}`);
      return true;
    };
    activeBack = back;
    const syncHash = () => {
      if (busyRef.current) { window.history.replaceState(null, '', `#setup/${stateRef.current.step}`); return; }
      const candidate = window.location.hash.replace('#setup/', '') as Step;
      const currentSpecies = stateRef.current.species;
      const allowed = STEPS.includes(candidate) && (STEPS.indexOf(candidate) <= 1 || currentSpecies === 'cat' || currentSpecies === 'dog');
      const next = allowed ? candidate === 'route' && !companionConfirmed.current ? 'companion' : candidate : 'cover';
      setError(''); setStep(next);
      if (window.location.hash !== `#setup/${next}`) window.history.replaceState(null, '', `#setup/${next}`);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault(); back();
    };
    window.addEventListener('popstate', syncHash);
    window.addEventListener('hashchange', syncHash);
    document.addEventListener('keydown', keyboard);
    return () => {
      mounted.current = false;
      if (activeBack === back) activeBack = null;
      window.removeEventListener('popstate', syncHash);
      window.removeEventListener('hashchange', syncHash);
      document.removeEventListener('keydown', keyboard);
    };
  }, []);

  useEffect(() => { headingRef.current?.focus(); }, [step]);
  useEffect(() => {
    if (completed.current) return;
    const draft: SetupDraft = { step, species, name, cat, dog, route, companionConfirmed: companionConfirmed.current };
    try { workspaceLocalStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); }
    catch { /* 存储受限时当前页面输入保留，不影响服务端创建。 */ }
  }, [step, species, name, cat, dog, route]);

  async function create() {
    if (!route || (species !== 'cat' && species !== 'dog') || busyRef.current) return;
    const generation = workspaceGeneration();
    const storage = captureWorkspaceStorage();
    busyRef.current = true; setBusy(true); setError('');
    try {
      // 父组件在真实 POST 成功后、挂载角色之前调用，保证首帧外观正确。
      const commitAppearance = () => {
        if (generation !== workspaceGeneration()) return;
        storage.setItem(CAT_SKIN_STORAGE_KEY, cat);
        storage.setItem(DOG_APPEARANCE_KEY, dog);
        window.dispatchEvent(new Event('cat-appearance-change'));
        window.dispatchEvent(new Event('dog-appearance-change'));
      };
      await onCreate({ name: name.trim() || '毛孩子', input: PetInputSchema.parse({ route, species }) }, commitAppearance);
      completed.current = true;
      try { storage.removeItem(DRAFT_KEY); } catch { /* 旅程已创建；清理失败不触发重复创建。 */ }
    } catch (cause) {
      if (mounted.current && generation === workspaceGeneration()) setError(cause instanceof Error ? cause.message : t('暂时没能保存，请稍后重试。'));
    } finally {
      busyRef.current = false;
      if (mounted.current && generation === workspaceGeneration()) setBusy(false);
    }
  }

  if (step === 'cover') return <WelcomeCover onEnter={() => navigate('species')}>{onCancel && <button type="button" className="first-room-cancel" onClick={cancel}>{t('取消，回到原旅程')}</button>}</WelcomeCover>;

  const isCat = species === 'cat';
  const portrait = isCat ? `${import.meta.env.BASE_URL}assets/cats/${cat}/portrait.webp` : dogArtwork(dog, 'idle').source;
  const appearanceName = isCat ? CAT_NAMES[cat] : dogArtwork(dog, 'idle').name;
  const chosenRoute = ROUTES.find(item => item.id === route);

  return <main className="first-room" aria-busy={busy}>
    <div className="first-room-shell">
      <header className="first-room-nav"><button type="button" onClick={() => backFirstJourneySetup()} disabled={busy}>{t('返回')}</button><span>{t('携宠出发 · 初次相遇')}</span><span aria-label={t('设置进度')}>{STEPS.indexOf(step)} / 3</span>{onCancel && <button type="button" onClick={cancel} disabled={busy}>{t('取消另建')}</button>}</header>
      <section className="first-room-paper" aria-labelledby="first-room-heading">
        <p className="first-room-eyebrow">{t(step === 'species' ? '先认识一下' : step === 'companion' ? '你的专属小旅伴' : '下一站，去哪里')}</p>
        <h1 id="first-room-heading" ref={headingRef} tabIndex={-1}>{t(step === 'species' ? '谁陪你一起出发？' : step === 'companion' ? '给小旅伴一个名字' : '确认这次的旅行路线')}</h1>
        <p className="first-room-description">{t(step === 'species' ? '选择宠物类型，让我们从适用的准备开始。' : step === 'companion' ? '挑一个喜欢的外观，之后也能在小屋里更换。' : '请选择出发地与目的地。创建旅程后，再逐步核对手续与材料。')}</p>

        {step === 'species' && <>
          <div className="first-room-species" role="group" aria-label={t('选择宠物类型')}>
            {(['cat', 'dog'] as const).map(value => <button type="button" key={value} className="first-room-species-card" aria-label={t(value === 'cat' ? '选择猫咪' : '选择狗狗')} aria-pressed={species === value} onClick={() => { if (species !== value) companionConfirmed.current = false; setSpecies(value); }}>
              <SetupPortrait source={value === 'cat' ? `${import.meta.env.BASE_URL}assets/cats/${cat}/portrait.webp` : dogArtwork(dog, 'idle').source} species={value} label={t(value === 'cat' ? '猫咪' : '狗狗')} />
              <strong>{t(value === 'cat' ? '猫咪' : '狗狗')}</strong><span>{t(value === 'cat' ? '和小猫一起探索' : '和狗狗一起出发')}</span>
            </button>)}
          </div>
          <button type="button" className="first-room-other" aria-pressed={species === 'other'} onClick={() => { companionConfirmed.current = false; setSpecies('other'); }}>{t('我的旅伴是其他动物')}</button>
          {species === 'other' && <p className="first-room-notice" role="status">{t('目前的手续核对与场景旅程适用于猫和狗。其他动物的准入要求需要单独向目的地主管部门确认，暂不创建旅程。')}</p>}
          <footer className="first-room-actions"><button type="button" className="first-room-primary" disabled={species !== 'cat' && species !== 'dog'} onClick={() => navigate('companion')}>{t('认识这位小旅伴')}</button></footer>
        </>}

        {step === 'companion' && <>
          <div className="first-room-companion">
            <div className="first-room-portrait"><SetupPortrait source={portrait} species={isCat ? 'cat' : 'dog'} label={t(appearanceName)} /><span>{t(name.trim() || '毛孩子')}</span></div>
            <div className="first-room-details"><label className="first-room-name">{t('小旅伴的名字')}<input aria-label={t('小旅伴的名字')} value={name} maxLength={30} placeholder={t('毛孩子')} autoComplete="off" onChange={event => setName(event.target.value)} /><small>{t('可以先留空，之后再慢慢想。')} {name.length}/30</small></label>
              <fieldset className="first-room-looks"><legend>{t('选择外观')}</legend><div>
                {isCat ? (Object.keys(CAT_NAMES) as CatSkinId[]).map(value => <button type="button" key={value} aria-label={t(`选择${CAT_NAMES[value]}`)} aria-pressed={cat === value} onClick={() => setCat(value)}><SetupPortrait source={`${import.meta.env.BASE_URL}assets/cats/${value}/portrait.webp`} species="cat" label="" /><span>{t(CAT_NAMES[value])}</span></button>)
                  : DOG_APPEARANCES.map(value => <button type="button" key={value.id} aria-label={t(`选择${value.name}`)} aria-pressed={dog === value.id} onClick={() => setDog(value.id)}><SetupPortrait source={dogArtwork(value.id, 'idle').source} species="dog" label="" /><span>{t(value.name)}</span></button>)}
              </div></fieldset>
            </div>
          </div>
          <footer className="first-room-actions"><button type="button" className="first-room-primary" onClick={() => { companionConfirmed.current = true; navigate('route'); }}>{t('一起选下一站')}</button></footer>
        </>}

        {step === 'route' && <>
          <div className="first-room-routes" role="group" aria-label={t('选择旅行路线')}>{ROUTES.map(item => <button type="button" key={item.id} disabled={busy} aria-pressed={route === item.id} onClick={() => setRoute(item.id)}><span>{t(item.from)}</span><span aria-hidden="true">→</span><strong>{t(item.to)}</strong></button>)}</div>
          <div className="first-room-summary"><SetupPortrait source={portrait} species={isCat ? 'cat' : 'dog'} label={t(appearanceName)} /><div><strong>{t(name.trim() || '毛孩子')}</strong><p>{t(appearanceName)} · {chosenRoute ? `${t(chosenRoute.from)} → ${t(chosenRoute.to)}` : t('等待你选择路线')}</p></div></div>
          <p className="first-room-notice">{t('这一步只建立旅程档案，不表示手续已完成。进入小屋后，我们会陪你逐项准备。')}</p>
          {error && <p className="first-room-error" role="alert">{error}</p>}
          <footer className="first-room-actions"><button type="button" className="first-room-primary" disabled={!route || busy} onClick={() => void create()}>{t(busy ? '正在准备你们的小屋…' : '确认，进入小屋')}</button></footer>
        </>}
      </section>
    </div>
  </main>;
}
