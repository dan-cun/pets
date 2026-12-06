import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { JOURNEY_STAGES, JourneySchema, PetExtraSchema, PetInputSchema, type JourneyRecords, type JourneyStage, type PetExtra, type PetInput, type PetJourney as Journey } from '@baybridge/shared';
import { api, authRequest } from '../lib/api';
import { setFieldValue } from '../lib/fields';
import { initNativeShell } from '../lib/nativeShell';
import { loadTC, TCContext, toHongKong } from '../lib/tc';
import { workspaceLocalStorage } from '../lib/游客空间';
import { InputForm } from '../components/InputForm';
import { Drawer, closeTopDrawer } from '../components/shared/Drawer';
import { petFields } from '../modules/pet/PetModule';
import { FullscreenScene, type SceneAction } from './全屏场景';
import { ServerAlbum, STAGE_TITLES } from './服务端画册';
import { routeTitle } from './旅行存档';
import { usePreparationNotebook } from './准备手账';
import { MaterialsSuitcase, MaterialDetail } from './材料行李箱';
import { downloadOfflineGuide } from './准备模型';
import { TravelReadiness } from './出行准备度';
import { JourneyIcon } from './场景插画';
import { StageTasks, STAGE_HINTS } from './阶段任务';
import { PawPageTransition } from './猫爪转场';
import { FirstJourneySetup, backFirstJourneySetup } from './首次入屋';
import { JourneyTour } from './旅程引导';
import { WelcomeCover } from './欢迎封面';
import { closeTopTravelDialog } from './旅行相册';
import { cancelGalleryWindowOpening } from './窗外画廊';
import { unlockedGalleryCity } from './画廊准入';
import './小屋样式.css';
import './出发准备样式.css';
import './旅行手账样式.css';
import './旅程工作区.css';

const Cabinet = lazy(() => import('../pet-cabinet/PetCabinet').then(module => ({ default: module.PetCabinet })));
type Panel = 'task' | 'profile' | 'calendar' | 'materials' | 'pending' | 'chat' | 'map' | 'album' | 'settings' | 'sources' | 'cabinet' | null;
const PROFILE_FIELDS = new Set(['route', 'species', 'petCount', 'partySize', 'purpose', 'transport', 'travelDate']);
const errorText = (reason: unknown) => reason instanceof Error ? reason.message : '暂时无法保存，请稍后重试。';
export function PetJourney() {
  const [journeys, setJourneys] = useState<Journey[]>([]), [journey, setJourney] = useState<Journey | null>(null);
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [panel, setPanel] = useState<Panel>(null), [viewStage, setViewStage] = useState<JourneyStage>('profile');
  const [previewStage, setPreviewStage] = useState<JourneyStage | null>(null);
  const [setupNew, setSetupNew] = useState(false), [tourOpen, setTourOpen] = useState(false);
  const tourRef = useRef(tourOpen); tourRef.current = tourOpen;
  const creating = useRef(false);
  const closeTour = useCallback((completed: boolean) => {
    try { workspaceLocalStorage.setItem('bb.journey.tour.v1', completed ? 'completed' : 'skipped'); } catch { /* Current session still closes the tour. */ }
    setTourOpen(false);
  }, []);
  const [transitionSequence, setTransitionSequence] = useState(0), [transitionActive, setTransitionActive] = useState(false);
  const pendingPanel = useRef<Panel>(null);
  const [transitionTarget, setTransitionTarget] = useState<Panel>(null);
  const openingPanel = useRef(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const coverTransition = useCallback(() => {
    if (pendingPanel.current) setPanel(pendingPanel.current);
  }, []);
  const finishTransition = useCallback(() => {
    const next = pendingPanel.current;
    pendingPanel.current = null; openingPanel.current = false;
    setTransitionActive(false);
    if (next) setPanel(next);
  }, []);
  const [extra, setExtra] = useState<PetExtra | null>(null), [calculating, setCalculating] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<string | null>(null), [name, setName] = useState('毛孩子');
  const [draft, setDraft] = useState<PetInput>(() => PetInputSchema.parse({ route: 'mainland-macau', species: 'cat' }));
  const [records, setRecords] = useState<JourneyRecords | null>(null), [senior, setSenior] = useState(false);
  const [theme, setTheme] = useState(() => workspaceLocalStorage.getItem('bb.theme') === 'night' ? 'night' : 'light');
  const [tc, setTc] = useState(false), [tcBusy, setTcBusy] = useState(false);
  const journeyRef = useRef(journey); journeyRef.current = journey;
  const panelRef = useRef(panel); panelRef.current = panel;
  const materialRef = useRef(selectedMaterial); materialRef.current = selectedMaterial;
  const mounted = useRef(true), cabinetBack = useRef<() => boolean>(() => false);
  const t = (text: string) => tc ? toHongKong(text) : text;
  const input = journey?.input ?? draft;
  const book = usePreparationNotebook(input, extra, Boolean(journey && !calculating));
  const finished = Boolean(journey?.finishedAt && journey.arrived && ['released', 'not_required'].includes(journey.quarantineStatus));
  const readOnly = Boolean(journey && viewStage !== journey.currentStage);
  const pending = extra?.pending.filter(item => !input.route.startsWith('mainland-') || !item.policyIds.every(id => /exit-cert|endorsement/.test(id))) ?? [];

  function receive(next: Journey) {
    setJourney(next); journeyRef.current = next;
    setJourneys(current => [next, ...current.filter(item => item.id !== next.id)]);
    workspaceLocalStorage.setItem('bb.active.journey.v2', next.id);
  }
  function enter(next: Journey) {
    receive(next); setViewStage(next.currentStage); setName(next.name); setDraft(next.input); setRecords(next.records); setPanel(null); setPreviewStage(null); setError('');
    window.history.replaceState(null, '', `#stage/${next.currentStage}`);
  }
  const reload = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await authRequest<{ journeys: Journey[] }>('/api/pet/journeys', { signal: AbortSignal.timeout(15000) });
      if (!mounted.current) return;
      const items = response.journeys.map(item => JourneySchema.parse(item)); setJourneys(items);
      const activeId = workspaceLocalStorage.getItem('bb.active.journey.v2');
      const active = items.find(item => item.id === activeId) ?? items[0];
      if (active) { enter(active); setTourOpen(!workspaceLocalStorage.getItem('bb.journey.tour.v1')); }
      else { setJourney(null); setPanel(null); }
    } catch (reason) { if (mounted.current) setError(errorText(reason)); }
    finally { if (mounted.current) setLoading(false); }
  }, []);
  useEffect(() => { mounted.current = true; void reload(); return () => { mounted.current = false; }; }, [reload]);
  useEffect(() => {
    document.documentElement.classList.add('journey-theme'); document.documentElement.classList.toggle('senior-mode', senior); document.documentElement.dataset.theme = theme;
    workspaceLocalStorage.setItem('bb.theme', theme);
    return () => { document.documentElement.classList.remove('journey-theme', 'senior-mode'); };
  }, [senior, theme]);
  useEffect(() => {
    const navigate = () => {
      if (window.location.hash.startsWith('#setup/')) return;
      const current = journeyRef.current; if (!current) return;
      const candidate = window.location.hash.replace(/^#stage\//, '') as JourneyStage;
      if (JOURNEY_STAGES.includes(candidate) && (candidate === current.currentStage || current.completedStages.includes(candidate))) setViewStage(candidate);
      else { setViewStage(current.currentStage); window.history.replaceState(null, '', `#stage/${current.currentStage}`); }
      setPanel(null); setSelectedMaterial(null);
    };
    const back = () => {
      if (tourRef.current) { closeTour(false); return true; }
      if (backFirstJourneySetup()) return true;
      if (closeTopTravelDialog()) return true;
      if (cancelGalleryWindowOpening()) return true;
      if (closeTopDrawer()) return true;
      if (materialRef.current) { setSelectedMaterial(null); return true; }
      if (panelRef.current === 'cabinet' && cabinetBack.current()) return true;
      if (panelRef.current) { setPanel(null); return true; } return false;
    };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role="dialog"]')) back(); };
    let cleanup: (() => void) | undefined; let disposed = false;
    void initNativeShell(back).then(fn => { if (disposed) fn(); else cleanup = fn; });
    window.addEventListener('hashchange', navigate); window.addEventListener('popstate', navigate); window.addEventListener('keydown', key);
    return () => { disposed = true; cleanup?.(); window.removeEventListener('hashchange', navigate); window.removeEventListener('popstate', navigate); window.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => {
    if (!journey) { setExtra(null); return; }
    const controller = new AbortController(); setExtra(null); setCalculating(true);
    void api.calculate('pet', journey.input, controller.signal).then(result => { if (!controller.signal.aborted) setExtra(PetExtraSchema.parse(result.extra?.pet)); })
      .catch(reason => { if (!controller.signal.aborted) setError(errorText(reason)); }).finally(() => { if (!controller.signal.aborted) setCalculating(false); });
    return () => controller.abort();
  }, [journey?.id, JSON.stringify(journey?.input)]);
  useEffect(() => {
    if ((panel === 'profile' || panel === 'task') && journey) { setDraft(journey.input); setName(journey.name); setRecords(journey.records); }
  }, [panel, journey?.id, journey?.revision]);
  function open(action: SceneAction | 'settings') {
    setPreviewStage(null); setSelectedMaterial(null); setError('');
    if (action === 'next') {
      if (!journey) { setPanel('profile'); return; }
      if (readOnly) { setViewStage(journey.currentStage); window.history.replaceState(null, '', `#stage/${journey.currentStage}`); return; }
      setPanel('task');
    } else if (!journey && !['profile', 'map', 'chat'].includes(action)) { setNotice('先建立本次行程，再收好日程、材料与照片。'); setPanel('profile'); }
    else if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPanel(action);
    else {
      pendingPanel.current = action; setTransitionTarget(action); openingPanel.current = true;
      setTransitionActive(true); setTransitionSequence(value => value + 1);
    }
  }
  async function persist(update: { name?: string; input?: PetInput; records?: JourneyRecords }) {
    if (!journey || saving) return null; setSaving(true); setError('');
    try {
      const response = await authRequest<{ journey: Journey }>(`/api/pet/journeys/${journey.id}`, { method: 'PATCH', body: JSON.stringify({ ...update, revision: journey.revision }), signal: AbortSignal.timeout(20000) });
      if (!mounted.current || journeyRef.current?.id !== journey.id) return null;
      const next = JourneySchema.parse(response.journey); receive(next); setRecords(next.records);
      if (!next.completedStages.includes(viewStage) && next.currentStage !== viewStage) setViewStage(next.currentStage);
      setNotice('记录已保存到当前游客空间。'); return next;
    } catch (reason) { if (mounted.current) setError(errorText(reason)); return null; }
    finally { if (mounted.current) setSaving(false); }
  }
  async function saveProfile(event: React.FormEvent) {
    event.preventDefault(); const parsed = PetInputSchema.safeParse(draft);
    if (!parsed.success || !name.trim()) { setError('请核对宠物名字、路线和资料格式。'); return; }
    if (journey) { const next = await persist({ name: name.trim(), input: parsed.data }); if (next) setPanel('task'); return; }
    setSaving(true); setError('');
    try {
      const data = await authRequest<{ journey: Journey }>('/api/pet/journeys', { method: 'POST', body: JSON.stringify({ name: name.trim(), input: parsed.data }), signal: AbortSignal.timeout(20000) });
      if (mounted.current) { enter(JourneySchema.parse(data.journey)); setPanel('task'); }
    } catch (reason) { if (mounted.current) setError(errorText(reason)); }
    finally { if (mounted.current) setSaving(false); }
  }
  async function createFromSetup(data: { name: string; input: PetInput }, commitAppearance: () => void) {
    if (creating.current) return;
    creating.current = true;
    try {
      const response = await authRequest<{ journey: Journey }>('/api/pet/journeys', {
        method: 'POST', body: JSON.stringify(data), signal: AbortSignal.timeout(20000),
      });
      if (!mounted.current) throw new Error('空间已关闭，本次结果不会带入其他身份。');
      const next = JourneySchema.parse(response.journey);
      try { commitAppearance(); } catch { setNotice('旅程已保存，浏览器暂时无法保存外观偏好。'); }
      enter(next); setSetupNew(false); setTourOpen(!workspaceLocalStorage.getItem('bb.journey.tour.v1'));
    } finally { creating.current = false; }
  }
  async function advance() {
    if (!journey || saving || !journey.gate.allowed || readOnly) return; setSaving(true); setError('');
    try {
      const data = await authRequest<{ journey: Journey }>(`/api/pet/journeys/${journey.id}/advance`, { method: 'POST', body: JSON.stringify({ stage: journey.currentStage, confirmed: true, revision: journey.revision }), signal: AbortSignal.timeout(20000) });
      if (mounted.current && journeyRef.current?.id === journey.id) { enter(JourneySchema.parse(data.journey)); setTransitionTarget(null); setTransitionActive(true); setTransitionSequence(value => value + 1); setNotice(data.journey.finishedAt ? '旅途愉快，我们到啦！沿途的照片已经收进画册。' : '这一阶段完成了，和小旅伴一起进入下一站。'); }
    } catch (reason) { if (mounted.current) setError(errorText(reason)); }
    finally { if (mounted.current) setSaving(false); }
  }
  async function toggleTC() {
    if (tc) { setTc(false); return; } setTcBusy(true);
    try { await loadTC(); setTc(true); } catch { setNotice('繁体资源暂时不可用，请联网重试。'); } finally { setTcBusy(false); }
  }
  const shown = previewStage ?? viewStage;
  const titles: Record<string, string> = { profile: journey ? '行程与宠物档案' : '建立我们的旅程', calendar: '旅程日程', materials: '材料行李箱', pending: '待核信箱', map: '这一程怎么走', album: finished ? '旅途愉快 · 沿途画册' : '旅途画册', settings: '旅程与设置', sources: '适用政策依据' };
  if (loading || (!journey && error)) return <WelcomeCover busy={loading} error={error} onEnter={() => void reload()} />;
  if (!journey || setupNew) return <TCContext.Provider value={{ enabled: tc, toggle: () => void toggleTC(), t }}><FirstJourneySetup onCreate={createFromSetup} onCancel={journey ? () => { setSetupNew(false); window.history.replaceState(null, '', `#stage/${journey.currentStage}`); } : undefined} /></TCContext.Provider>;
  return <TCContext.Provider value={{ enabled: tc, toggle: () => void toggleTC(), t }}><div className="journey-app journey-workspace" data-panel={panel ?? undefined}>
    <div ref={sceneRef} inert={transitionActive || tourOpen}>
    <FullscreenScene key={journey.id} galleryCity={unlockedGalleryCity(journey)} journeyId={journey.id} journeyStage={journey.currentStage} completedStages={journey.completedStages} interactive={!panel && !selectedMaterial && !transitionActive && !tourOpen} stage={viewStage} routeId={input.route} name={journey?.name ?? name} species={input.species} bubble={loading ? '正在打开你的专属旅程…' : !journey ? '先认识这位小旅伴，一起选好下一站吧。' : STAGE_HINTS[viewStage]} completed={finished} busy={loading || saving}
      routeBadge={routeTitle(input.route)} headerActions={<><button aria-label={t('查看旅程与设置')} onClick={() => open('settings')}><JourneyIcon name="edit" size={17} /></button><button aria-label={t('适老大字')} aria-pressed={senior} onClick={() => setSenior(value => !value)}>Aa</button></>}
      onAction={open} nextLabel={!journey ? '建立我们的旅程' : readOnly ? '回到当前阶段' : journey.gate.allowed ? '确认本阶段，准备下一站' : '看看本阶段还差什么'} nextDisabled={false}>
      {(error || notice) && <div className="journey-status" role={error ? 'alert' : 'status'}><span>{t(error || notice)}</span><button aria-label={t('关闭提示')} onClick={() => { setNotice(''); setError(''); }}>×</button>{error && !journey && <button onClick={() => void reload()}>{t('重试')}</button>}</div>}
    </FullscreenScene>
    </div>
    <PawPageTransition pageKey={String(transitionSequence)} content={sceneRef} variant={transitionTarget === 'album' ? 'album' : 'paw'} durationMs={transitionTarget ? 1200 : 800} destinationPanel={Boolean(transitionTarget)} onCovered={coverTransition} onComplete={finishTransition} />
    {tourOpen && <JourneyTour onClose={closeTour} />}
    {panel && !['chat', 'cabinet'].includes(panel) && <Drawer open title={panel === 'task' ? `${previewStage ? '预览 · ' : ''}${STAGE_TITLES[shown]}` : titles[panel] ?? '旅程'} onClose={() => { setPanel(null); setPreviewStage(null); }}>
      {error && <p className="j-notice danger" role="alert">{t(error)}</p>}
      {panel === 'task' && <StageTasks stage={shown} journey={journey} extra={extra} input={input} records={records} onRecords={setRecords} preview={Boolean(previewStage)} readOnly={readOnly} finished={finished} saving={saving} onSave={() => records && void persist({ records })} onAdvance={() => void advance()} onProfile={() => setPanel('profile')} onMaterials={() => setPanel('materials')} onSources={() => setPanel('sources')} />}
      {panel === 'profile' && <form className="journey-stack" onSubmit={event => void saveProfile(event)}>
        <p className="journey-caption">{t('先填写行程；健康与手续可逐步补齐。自由对话入口也可随时补充准备情况。')}</p>
        <label className="journey-field">{t('宠物名字')}<input className="input" maxLength={30} value={name} onChange={event => setName(event.target.value)} /></label>
        <InputForm fields={petFields.filter(field => PROFILE_FIELDS.has(field.key))} values={draft as unknown as Record<string, unknown>} onChange={(key, value) => setDraft(current => setFieldValue(current as unknown as Record<string, unknown>, key, value) as PetInput)} />
        <details className="j-card"><summary>{t('补充或纠正已有健康资料')}</summary><InputForm fields={petFields.filter(field => !PROFILE_FIELDS.has(field.key))} values={draft as unknown as Record<string, unknown>} onChange={(key, value) => setDraft(current => setFieldValue(current as unknown as Record<string, unknown>, key, value) as PetInput)} /></details>
        <p className="j-notice amber">{t('修改路线、日期或关键资料后，会重新核对相关阶段；照片保留在原旅程记录中。')}</p>
        <button className="j-button primary" disabled={saving || loading} type="submit">{t(saving ? '正在收好…' : journey ? '保存并重新核对' : '收好行程，开始准备')}</button>
      </form>}
      {panel === 'map' && <div className="journey-stack"><p>{t('完成当前阶段，才正式进入下一场景；未来任务可提前查看。')}</p>{JOURNEY_STAGES.map((stage, index) => <button className="journey-route-card" key={stage} onClick={() => { if (journey && (stage === journey.currentStage || journey.completedStages.includes(stage))) { setViewStage(stage); setPanel(null); window.history.pushState(null, '', `#stage/${stage}`); } else { setPreviewStage(stage); setPanel('task'); } }}><span>{index + 1}</span><div><strong>{t(STAGE_TITLES[stage])}</strong><p>{t(STAGE_HINTS[stage])}</p><small>{t(stage === 'quarantine' ? '按需启用；不适用时在入境阶段结束' : journey?.completedStages.includes(stage) ? '已完成' : stage === journey?.currentStage ? '当前阶段' : '可预览，尚未解锁')}</small></div><JourneyIcon name="arrow" size={18} /></button>)}</div>}
      {panel === 'calendar' && <div className="journey-stack"><p className="j-notice">{t('计划出发')}：{input.travelDate || t('尚未确定')}<br />{t('按当前单程展示，不混入回程手续。')}</p>{extra?.touchpoints.slice(0, 2).map(item => <article className="j-card" key={item.seq}><h3>{t(item.title)}</h3><p>{t(item.place)}</p><p>{item.window ? `${item.window.from} — ${item.window.to}` : t('具体办理时间请向机构确认')}</p></article>)}<button className="j-button" onClick={() => setPanel('task')}>{t('查看本阶段任务')}</button><button className="j-button" onClick={() => setPanel('profile')}>{t('修改出发日期')}</button></div>}
      {panel === 'materials' && (extra ? <><MaterialsSuitcase extra={{ ...extra, materials: extra.materials.filter(item => item.id !== 'return-cert') }} onMaterial={id => { setPanel(null); setSelectedMaterial(id); }} /><button className="j-button" onClick={() => setPanel('task')}>{t('记录本阶段手续办理结果')}</button><button className="j-button" onClick={() => downloadOfflineGuide({ ...extra, touchpoints: extra.touchpoints.slice(0, 2), materials: extra.materials.filter(item => item.id !== 'return-cert') }, input, journey?.name ?? name, routeTitle(input.route))}>{t('保存离线行动卡')}</button></> : <p>{t(calculating ? '正在整理适用材料…' : '材料核对暂不可用，请联网后重新加载。')}</p>)}
      {panel === 'pending' && <div className="journey-stack"><p className="j-notice">{t('当前依据日期')}：{extra?.asOf ?? t('尚未取得')}。{t('这里不是实时政策通知。')}</p>{pending.map(item => <article className="j-card" key={item.topic}><h3>{t(item.topic)}</h3><a className="j-source-link" href={`tel:${item.hotline.replace(/[^\d+]/g, '')}`}>{item.hotline}</a></article>)}{!pending.length && <p>{t('当前没有单列的待核项目，出发前仍需核对最新要求。')}</p>}<button className="j-button" onClick={() => setPanel('sources')}>{t('查看依据')}</button></div>}
      {panel === 'sources' && <div className="journey-stack"><p className="j-notice">{t('规则包不是实时全量政策核准，以下保留实际收录来源。')}</p>{extra?.policyRefs.map(ref => <article className="j-card" key={ref.id}><span className="j-tag">{t(ref.status === 'pending' ? '待核' : '已收录')} · {ref.authorityLevel ?? '—'}</span><h3>{t(ref.title)}</h3><p>{t('生效日期')}：{ref.effectiveFrom ?? t('未注明')}</p>{ref.sources.map(source => <a className="j-source-link" key={source.url} href={source.url} target="_blank" rel="noreferrer">{t(source.name)} ↗</a>)}</article>)}</div>}
      {panel === 'album' && journey && <ServerAlbum key={journey.id} journeyId={journey.id} stage={journey.currentStage} completedStages={journey.completedStages} finished={finished} />}
      {panel === 'settings' && <div className="journey-stack"><button className="j-button" onClick={() => { setPanel(null); setTourOpen(true); }}>{t('重看新手引导')}</button><button className="j-button" onClick={() => setTheme(current => current === 'light' ? 'night' : 'light')}>{t(theme === 'light' ? '切换夜间模式' : '切换日间模式')}</button><button className="j-button" disabled={tcBusy} onClick={() => void toggleTC()}>{tc ? '切换简体' : '切换繁體'}</button><button className="j-button" onClick={() => setPanel('cabinet')}>{t('打开日常宠物档案柜')}</button><h3>{t('我的旅程')}</h3>{journeys.map(item => <button className="journey-route-card" key={item.id} disabled={saving} onClick={() => enter(item)}><div><strong>{item.name} · {routeTitle(item.input.route)}</strong><p>{item.finishedAt ? t('已结束') : t(STAGE_TITLES[item.currentStage])}</p></div></button>)}<button className="j-button" disabled={saving} onClick={() => { setPanel(null); setSetupNew(true); }}>{t('另建一段新旅程')}</button><button className="j-button" onClick={() => void reload()}>{t('重新从服务端载入')}</button></div>}
    </Drawer>}
    {panel === 'chat' && <TravelReadiness input={input} onClose={() => setPanel(null)} onApply={async next => {
      if (journey) { const saved = await persist({ input: next }); if (!saved) throw new Error('资料尚未保存，请重试。'); setPanel(null); }
      else { setDraft(next); setPanel('profile'); setNotice('已带入你在对话中确认的资料，请确认名字并收好行程。'); }
    }} />}
    {panel === 'cabinet' && <Suspense fallback={<p role="status">{t('正在打开档案…')}</p>}><Cabinet onClose={() => setPanel(null)} registerBack={handler => { cabinetBack.current = handler; }} /></Suspense>}
    {selectedMaterial && extra && extra.materials.some(item => item.id === selectedMaterial) && <MaterialDetail item={extra.materials.find(item => item.id === selectedMaterial)!} extra={extra} input={input} book={book} onClose={() => setSelectedMaterial(null)} onEdit={() => { setSelectedMaterial(null); setPanel('profile'); }} onEvidence={() => { setSelectedMaterial(null); setPanel('sources'); }} />}
  </div></TCContext.Provider>;
}
