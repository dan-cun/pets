import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTC } from '../lib/tc';

export type HouseWindow = 'warm' | 'spring';
const PANES = {
  warm: { x: 199, y: 175, width: 172, height: 136 },
  spring: { x: 221, y: 159, width: 147, height: 124 },
};
const FRAMES = {
  warm: { x: 144, y: 145, width: 280, height: 240 },
  spring: { x: 190, y: 104, width: 212, height: 208 },
};
let cancelOpening: (() => void) | null = null;
export function cancelGalleryWindowOpening(): boolean {
  if (!cancelOpening) return false;
  cancelOpening(); return true;
}

/** 小屋与转场复用同一套窗玻璃、窗框和窗帘。 */
export function HouseWindowArt({ room, city, frame = false, opening = false }: {
  room: HouseWindow; city: 'hk' | 'macau'; frame?: boolean; opening?: boolean;
}) {
  const pane = PANES[room], crop = frame ? FRAMES[room] : pane;
  const image = `${import.meta.env.BASE_URL}assets/rooms/room-${room}.webp`;
  const glass = <svg viewBox={`${pane.x} ${pane.y} ${pane.width} ${pane.height}`} preserveAspectRatio="none"><image href={image} width="1120" height="970" /></svg>;
  return <span className="house-window-art" data-room={room} data-opening={opening} aria-hidden="true" style={{ aspectRatio: `${crop.width} / ${crop.height}` }}>
    {frame && <svg className="house-window-frame" viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`}><image href={image} width="1120" height="970" /></svg>}
    <span className="fsj-window-glass" style={{ left: `${(pane.x-crop.x)/crop.width*100}%`, top: `${(pane.y-crop.y)/crop.height*100}%`, width: `${pane.width/crop.width*100}%`, height: `${pane.height/crop.height*100}%` }}>
      <span className="fsj-window-street" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/walk/street-${city}-loop.webp)` }} />
      <span className="walk-window-shutter shutter-left">{glass}</span>
      <span className="walk-window-shutter shutter-right">{glass}</span>
    </span>
  </span>;
}

/** 热点随原图 cover 裁切定位，开合的两片窗玻璃取自同一张房间图。 */
export function GalleryWindow({ room, city, unlocked, disabled, onOpen, onOpeningChange }: {
  room?: HouseWindow; city: 'hk' | 'macau'; unlocked: boolean; disabled: boolean; onOpen: () => void; onOpeningChange: (opening: boolean) => void;
}) {
  const { t } = useTC();
  const ref = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<CSSProperties>({ visibility: 'hidden' });
  const [phase, setPhase] = useState<'idle' | 'closing' | 'opening'>('idle');
  const [fallback, setFallback] = useState(false);
  const locked = useRef(false);
  const callbacks = useRef({ onOpen, onOpeningChange }); callbacks.current = { onOpen, onOpeningChange };
  useEffect(() => {
    if (phase === 'idle') return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) { locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false); callbacks.current.onOpen(); return; }
    const timer = window.setTimeout(() => {
      if (phase === 'closing') setPhase('opening');
      else { locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false); callbacks.current.onOpen(); }
    }, media.matches ? 0 : phase === 'closing' ? 180 : 1050);
    const stop = () => { locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false); };
    cancelOpening = stop;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); stop();
    };
    const visibility = () => { if (document.hidden) stop(); };
    const preference = () => { if (media.matches) stop(); };
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', visibility);
    media.addEventListener('change', preference);
    return () => { clearTimeout(timer); if (cancelOpening === stop) cancelOpening = null; window.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', visibility); media.removeEventListener('change', preference); };
  }, [phase]);
  useEffect(() => () => callbacks.current.onOpeningChange(false), []);
  useEffect(() => {
    if (disabled || !unlocked) { locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false); }
  }, [disabled, unlocked]);
  useLayoutEffect(() => {
    if (!room) return;
    const pane = PANES[room];
    const scene = ref.current?.closest<HTMLElement>('.fsj-scene');
    const backdrop = scene?.querySelector<HTMLElement>('.fsj-backdrop');
    const image = scene?.querySelector<HTMLImageElement>('.fsj-background');
    if (!scene || !backdrop || !image) return;
    const update = () => {
      const width = backdrop.clientWidth, height = backdrop.clientHeight;
      const scale = Math.max(width / 1120, height / 970);
      const [px = .5, py = 0] = getComputedStyle(image).objectPosition.split(' ').map(value => parseFloat(value) / 100);
      const left = (width - 1120 * scale) * px + pane.x * scale;
      const top = (height - 970 * scale) * py + pane.y * scale;
      const paneWidth = pane.width * scale, paneHeight = pane.height * scale;
      const needsFallback = left < 0 || left + paneWidth > width || top < 0 || top + paneHeight > height || paneWidth < 44 || paneHeight < 44;
      setFallback(needsFallback);
      setPosition(needsFallback ? { left: Math.max(8, width / 2 - 64), top: Math.max(160, (scene.querySelector('header')?.offsetHeight ?? 130) + 18), width: 128, height: 44 }
        : { left, top, width: paneWidth, height: paneHeight });
    };
    const observer = new ResizeObserver(update); observer.observe(backdrop); update();
    window.addEventListener('resize', update);
    return () => { observer.disconnect(); window.removeEventListener('resize', update); };
  }, [room]);
  const invitation = unlocked ? phase === 'idle' ? '窗外画廊' : '正在推开窗…' : city === 'hk' ? '抵达香港后解锁' : '抵达澳门后解锁';
  const label = unlocked ? '打开窗户，进入2D城市画廊' : city === 'hk' ? '抵达香港后解锁窗外画廊' : '抵达澳门后解锁窗外画廊';
  return <button ref={ref} type="button" className={room ? 'fsj-gallery-window' : 'fsj-gallery-entry'} style={room ? position : undefined} data-fallback={fallback} data-phase={phase} data-unlocked={unlocked} aria-busy={phase !== 'idle'}
    disabled={disabled || !unlocked} onClick={() => {
      if (locked.current || disabled || !unlocked) return;
      locked.current = true; callbacks.current.onOpeningChange(true); setPhase('closing');
    }} aria-haspopup="dialog" aria-label={t(label)} title={t(label)}>
    {room && !fallback && <HouseWindowArt room={room} city={city} />}
    {(!room || fallback) && <span className="fsj-window-invitation">{t(invitation)} <span aria-hidden="true">{unlocked ? '↗' : '·'}</span></span>}
  </button>;
}

const FAMILY_FRAMES = {
  warm: { x: 441, y: 154, width: 116, height: 82 },
  spring: { x: 431, y: 141, width: 66, height: 78 },
};

/** Match the photograph already painted on the wall, including responsive cover cropping. */
export function FamilyAlbumFrame({ room, disabled, onOpen }: { room: HouseWindow; disabled: boolean; onOpen: () => void }) {
  const { t } = useTC();
  const ref = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    const scene = ref.current?.closest<HTMLElement>('.fsj-scene');
    const backdrop = scene?.querySelector<HTMLElement>('.fsj-backdrop');
    const image = scene?.querySelector<HTMLImageElement>('.fsj-background');
    if (!backdrop || !image) return;
    const frame = FAMILY_FRAMES[room];
    const update = () => {
      const scale = Math.max(backdrop.clientWidth / 1120, backdrop.clientHeight / 970);
      const [px = .5, py = 0] = getComputedStyle(image).objectPosition.split(' ').map(value => parseFloat(value) / 100);
      setPosition({ left: (backdrop.clientWidth - 1120 * scale) * px + frame.x * scale,
        top: (backdrop.clientHeight - 970 * scale) * py + frame.y * scale,
        width: frame.width * scale, height: frame.height * scale });
    };
    const observer = new ResizeObserver(update); observer.observe(backdrop); update();
    return () => observer.disconnect();
  }, [room]);
  const frame = FAMILY_FRAMES[room];
  return <button ref={ref} type="button" className="fsj-family-frame" style={position} disabled={disabled}
    onClick={onOpen} aria-haspopup="dialog" aria-label={t('点击全家福，打开旅途相册')}>
    <svg viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`} preserveAspectRatio="none" aria-hidden="true">
      <image href={`${import.meta.env.BASE_URL}assets/rooms/room-${room}-floor.webp`} width="1120" height="970" />
    </svg>
    <span className="fsj-family-glint" aria-hidden="true" />
    <span className="fsj-family-hint" aria-hidden="true">{t('翻开我们的相册')} <span>♡</span></span>
  </button>;
}
