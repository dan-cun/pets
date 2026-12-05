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
export function GalleryWindow({ room, city, disabled, onOpen, onOpeningChange }: {
  room: HouseWindow; city: 'hk' | 'macau'; disabled: boolean; onOpen: () => void; onOpeningChange: (opening: boolean) => void;
}) {
  const { t } = useTC();
  const ref = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<CSSProperties>({ visibility: 'hidden' });
  const [phase, setPhase] = useState<'idle' | 'closing' | 'opening'>('idle');
  const locked = useRef(false);
  const callbacks = useRef({ onOpen, onOpeningChange }); callbacks.current = { onOpen, onOpeningChange };
  useEffect(() => {
    if (phase === 'idle') return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setTimeout(() => {
      if (phase === 'closing') setPhase('opening');
      else { locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false); callbacks.current.onOpen(); }
    }, media.matches ? 0 : phase === 'closing' ? 180 : 1050);
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false);
    };
    window.addEventListener('keydown', cancel, true);
    return () => { clearTimeout(timer); window.removeEventListener('keydown', cancel, true); };
  }, [phase]);
  useEffect(() => {
    if (disabled) { locked.current = false; setPhase('idle'); callbacks.current.onOpeningChange(false); }
  }, [disabled]);
  const pane = PANES[room];
  useLayoutEffect(() => {
    const scene = ref.current?.closest<HTMLElement>('.fsj-scene');
    const backdrop = scene?.querySelector<HTMLElement>('.fsj-backdrop');
    const image = scene?.querySelector<HTMLImageElement>('.fsj-background');
    if (!scene || !backdrop || !image) return;
    const update = () => {
      const width = backdrop.clientWidth, height = backdrop.clientHeight;
      const scale = Math.max(width / 1120, height / 970);
      const [px = .5, py = 0] = getComputedStyle(image).objectPosition.split(' ').map(value => parseFloat(value) / 100);
      setPosition({ left: (width - 1120 * scale) * px + pane.x * scale,
        top: (height - 970 * scale) * py + pane.y * scale,
        width: pane.width * scale, height: pane.height * scale });
    };
    const observer = new ResizeObserver(update); observer.observe(backdrop); update();
    return () => observer.disconnect();
  }, [room]);
  return <button ref={ref} type="button" className="fsj-gallery-window" style={position} data-phase={phase} aria-busy={phase !== 'idle'}
    disabled={disabled} onClick={() => {
      if (locked.current) return;
      locked.current = true; callbacks.current.onOpeningChange(true); setPhase('closing');
    }} aria-haspopup="dialog" aria-label={t('打开窗户，进入2D城市画廊')}>
    <HouseWindowArt room={room} city={city} />
    <span className="fsj-window-invitation">{t(phase === 'idle' ? '窗外画廊' : '正在推开窗…')} <span aria-hidden="true">↗</span></span>
  </button>;
}
