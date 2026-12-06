import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTC } from '../../lib/tc';
import './Drawer.css';

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  width?: string;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const ENTER_MS = 240;
const EXIT_MS = 180;
type Phase = 'entering' | 'open' | 'closing';
interface DrawerLayer { id: symbol; panel: HTMLElement; close: () => void }
const layers: DrawerLayer[] = [];
let previousBodyOverflow = '';

/** Native/browser return handlers use exactly the same exit path as the close button. */
export function closeTopDrawer(): boolean {
  const top = layers.at(-1);
  if (!top) return false;
  top.close();
  return true;
}

export function Drawer({ open, title, subtitle, onClose, children, width = 'max-w-3xl' }: Props) {
  const { t } = useTC();
  const [present, setPresent] = useState(open);
  const [phase, setPhase] = useState<Phase>('entering');
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const notifyParent = useRef(false);
  const layerId = useRef(Symbol('drawer'));
  const mounted = useRef(false);

  const finishExit = useCallback(() => {
    if (!mounted.current) return;
    const notify = notifyParent.current;
    notifyParent.current = false;
    setPresent(false);
    if (notify) onCloseRef.current();
  }, []);

  const requestExit = useCallback((notify: boolean) => {
    if (phaseRef.current === 'closing') return;
    notifyParent.current = notify;
    phaseRef.current = 'closing';
    setPhase('closing');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finishExit();
  }, [finishExit]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; notifyParent.current = false; };
  }, []);

  useEffect(() => {
    if (open) {
      notifyParent.current = false;
      phaseRef.current = 'entering';
      setPhase('entering'); setPresent(true);
    } else requestExit(false);
  }, [open, requestExit]);

  useEffect(() => {
    if (!present || phase === 'open') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const settle = () => {
      if (phase === 'closing') finishExit();
      else { phaseRef.current = 'open'; setPhase('open'); }
    };
    if (reduced.matches) { settle(); return; }
    const timer = window.setTimeout(settle, phase === 'closing' ? EXIT_MS : ENTER_MS);
    const onPreference = () => { if (reduced.matches) settle(); };
    reduced.addEventListener('change', onPreference);
    return () => { window.clearTimeout(timer); reduced.removeEventListener('change', onPreference); };
  }, [present, phase, finishExit]);

  useEffect(() => {
    if (!present || !panelRef.current) return;
    const previous = document.activeElement as HTMLElement | null;
    const entry: DrawerLayer = { id: layerId.current, panel: panelRef.current, close: () => requestExit(true) };
    if (!layers.length) previousBodyOverflow = document.body.style.overflow;
    layers.push(entry);
    document.body.style.overflow = 'hidden';
    // A destination may mount behind the page interlude. Its skip control keeps focus until reveal.
    const coveredByTransition = () => Boolean(document.querySelector('.paw-page-transition[data-active]'));
    if (!coveredByTransition()) closeRef.current?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (layers.at(-1)?.id !== entry.id) return;
      if (coveredByTransition()) return;
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation();
        requestExit(true);
        return;
      }
      if (phaseRef.current === 'closing') { event.preventDefault(); event.stopImmediatePropagation(); return; }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (node) => node.offsetParent !== null
      );
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const keepFocus = (event: FocusEvent) => {
      if (coveredByTransition()) return;
      if (layers.at(-1)?.id === entry.id && event.target instanceof Node && !panelRef.current?.contains(event.target)) closeRef.current?.focus();
    };

    document.addEventListener('keydown', handleKey, true);
    document.addEventListener('focusin', keepFocus, true);
    return () => {
      document.removeEventListener('keydown', handleKey, true);
      document.removeEventListener('focusin', keepFocus, true);
      const wasTop = layers.at(-1)?.id === entry.id;
      const index = layers.findIndex(item => item.id === entry.id);
      if (index >= 0) layers.splice(index, 1);
      if (!layers.length) document.body.style.overflow = previousBodyOverflow;
      const top = layers.at(-1);
      if (wasTop && previous?.isConnected && (!top || top.panel.contains(previous))) previous.focus();
      else if (wasTop && top) top.panel.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    };
  }, [present, requestExit]);

  if (!present) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bb-drawer-root" data-state={phase}>
      <button
        type="button"
        aria-label={t('关闭')}
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-slate-900/40 backdrop-blur-[2px] bb-drawer-backdrop"
        onClick={() => requestExit(true)}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t(title)}
        className={`relative z-10 h-full w-full ${width} overflow-y-auto bg-[var(--bb-bg)] p-4 shadow-2xl scroll-thin sm:p-5 bb-drawer-panel`}
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        onClickCapture={event => { if (phase === 'closing') { event.preventDefault(); event.stopPropagation(); } }}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold">{t(title)}</h3>
            {subtitle ? <p className="mt-1 text-sm muted">{t(subtitle)}</p> : null}
          </div>
          <button type="button" ref={closeRef} className="btn btn-ghost min-h-11 min-w-11" onClick={() => requestExit(true)}>
            {t('关闭')}
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}
