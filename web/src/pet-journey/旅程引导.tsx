import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTC } from '../lib/tc';
import './旅程引导.css';

const STEPS = [
  { title: '带上小旅伴，安心去下一站。', body: '从准备、办手续，到抵达目的地和适用隔离解除，我会陪你一站站走。先认识一下这里，也可以随时跳过。', target: null, detail: '这是一段可分阶段完成的旅程，不用一次记住所有要求。' },
  { title: '下一站，去这里看。', body: '右上角的“路线”收好整段旅程。完成当前阶段，再进入下一站；后面的要求也能提前查看。', target: '.fsj-map-button', detail: '准备 → 办理手续 → 出入境 → 按实际安排检疫观察。' },
  { title: '不用一次填完，先和我聊聊。', body: '告诉我去哪儿、带谁、何时出发。我会补问缺少的必需信息；你确认后，再把资料带入行程。', target: '.fsj-object-chat', detail: '例如：我想从香港带一只猫回内地，下个月出发……（这只是输入提示，不会自动发送。）' },
  { title: '要办的事，分开放好。', body: '材料收证书和办理记录，日程看安排，待核收需要向官方确认的事。缺哪一项，当前任务会告诉你。', target: '.fsj-object-materials', detail: '资料完整不等于已经办妥；个人记录不替代官方核验。' },
  { title: '认真走过，也值得记下来。', body: '创建旅程后，每一站都能上传自己拍的照片。成功抵达、完成适用隔离后，一起翻开沿途画册。', target: '.fsj-object-album', detail: '照片和对话保存在当前游客空间，请保留游客身份。结束导览后，由你决定第一步。' },
] as const;

type Rect = { left: number; top: number; width: number; height: number };
type Layout = { target: Rect | null; card: CSSProperties; ready: boolean };
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/** 仅介绍真实场景入口，不点击入口、不写入业务资料，也不调用模型。 */
export function JourneyTour({ onClose }: { onClose: (completed: boolean) => void }) {
  const { t } = useTC();
  const [step, setStep] = useState(0);
  const [layout, setLayout] = useState<Layout>({ target: null, card: {}, ready: false });
  const cardRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const closing = useRef(false);
  const initialFocus = useRef<HTMLElement | null>(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const titleId = useId();
  const descriptionId = useId();
  const current = STEPS[step]!;
  closeRef.current = onClose;
  function close(completed: boolean) {
    if (closing.current) return;
    closing.current = true;
    closeRef.current(completed);
  }

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cardRef.current?.focus({ preventScroll: true });
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(false); return; }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(cardRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]') ?? [])
        .filter(node => node.getClientRects().length > 0);
      const first = nodes[0]; const last = nodes[nodes.length - 1];
      if (!first || !last) { event.preventDefault(); cardRef.current?.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || !nodes.includes(document.activeElement as HTMLElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !nodes.includes(document.activeElement as HTMLElement))) {
        event.preventDefault(); first.focus();
      }
    };
    const keepFocus = (event: FocusEvent) => {
      if (!cardRef.current?.contains(event.target as Node)) cardRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', keys, true);
    document.addEventListener('focusin', keepFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', keys, true);
      document.removeEventListener('focusin', keepFocus);
      const target = initialFocus.current;
      // 等父层移除场景 inert 后再归还焦点。
      requestAnimationFrame(() => {
        const restore = target?.isConnected && target !== document.body && !target.closest('[inert]')
          ? target : document.querySelector<HTMLElement>('.fsj-map-button');
        if (restore && !restore.closest('[inert]')) restore.focus({ preventScroll: true });
      });
    };
  }, []);

  useLayoutEffect(() => {
    let frame = 0;
    const target = current.target ? document.querySelector<HTMLElement>(current.target) : null;
    const update = () => {
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0; const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth; const height = viewport?.height ?? window.innerHeight;
      const margin = 12; const gap = 12;
      const raw = target?.getBoundingClientRect();
      const visible = raw && raw.width > 0 && raw.height > 0 && raw.bottom > top && raw.top < top + height && raw.right > left && raw.left < left + width;
      let highlight: Rect | null = visible ? {
        left: Math.max(left + 4, raw.left - 7), top: Math.max(top + 4, raw.top - 7),
        width: Math.min(left + width - 4, raw.right + 7) - Math.max(left + 4, raw.left - 7),
        height: Math.min(top + height - 4, raw.bottom + 7) - Math.max(top + 4, raw.top - 7),
      } : null;
      const cardWidth = Math.min(width - margin * 2, width < 768 ? 400 : 380);
      const naturalHeight = cardRef.current?.scrollHeight ?? 340;
      // 极矮窗口无法同时容纳目标与可操作卡片时，优先保留完整导览。
      if (highlight) {
        const verticalSpace = Math.max(highlight.top - top - margin - gap, top + height - margin - highlight.top - highlight.height - gap);
        const sideSpace = Math.max(highlight.left - left - margin - gap, left + width - margin - highlight.left - highlight.width - gap);
        if (verticalSpace < 190 && (width < 768 || sideSpace < cardWidth)) highlight = null;
      }
      let maxHeight = height - margin * 2;
      let x = left + (width - cardWidth) / 2;
      let y = top + (height - Math.min(naturalHeight, maxHeight)) / 2;
      if (highlight) {
        const above = highlight.top - top - margin - gap;
        const below = top + height - margin - (highlight.top + highlight.height) - gap;
        const roomRight = left + width - margin - (highlight.left + highlight.width) - gap;
        const roomLeft = highlight.left - left - margin - gap;
        if (width >= 768 && (roomRight >= cardWidth || roomLeft >= cardWidth)) {
          x = roomRight >= cardWidth ? highlight.left + highlight.width + gap : highlight.left - gap - cardWidth;
          y = clamp(highlight.top + highlight.height / 2 - Math.min(naturalHeight, maxHeight) / 2, top + margin, top + height - margin - Math.min(naturalHeight, maxHeight));
        } else {
          const useBelow = below >= Math.min(naturalHeight, maxHeight) || below >= above;
          maxHeight = Math.max(72, useBelow ? below : above);
          y = useBelow ? highlight.top + highlight.height + gap : highlight.top - gap - Math.min(naturalHeight, maxHeight);
          x = clamp(highlight.left + highlight.width / 2 - cardWidth / 2, left + margin, left + width - margin - cardWidth);
        }
      }
      const card: CSSProperties = { left: x, top: y, width: cardWidth, maxHeight };
      setLayout(previous => JSON.stringify(previous.target) === JSON.stringify(highlight) && JSON.stringify(previous.card) === JSON.stringify(card) && previous.ready
        ? previous : { target: highlight, card, ready: true });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    if (target) observer.observe(target);
    if (cardRef.current) observer.observe(cardRef.current);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    update();
    if (contentRef.current) contentRef.current.scrollTop = 0;
    cardRef.current?.focus({ preventScroll: true });
    return () => {
      cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule); window.visualViewport?.removeEventListener('scroll', schedule);
    };
  }, [step, current.target]);

  return createPortal(<div className="journey-tour" data-step={step + 1}>
    {layout.target ? <div className="journey-tour-spotlight" aria-hidden="true" style={layout.target} /> : <div className="journey-tour-shade" aria-hidden="true" />}
    <section className="journey-tour-card" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}
      tabIndex={-1} ref={cardRef} style={{ ...layout.card, visibility: layout.ready ? 'visible' : 'hidden' }}>
      <header className="journey-tour-header"><span>{t('认识旅途小屋')} · {step + 1} / {STEPS.length}</span>
        <button type="button" className="journey-tour-skip" onClick={() => close(false)}>{t('跳过引导')}</button></header>
      <div className="journey-tour-content" ref={contentRef} key={step}>
        <h2 id={titleId}>{t(current.title)}</h2><p id={descriptionId}>{t(current.body)}</p>
        <p className="journey-tour-detail">{t(current.detail)}</p>
        {current.target && !layout.target && <small>{t('当前窗口先用说明卡介绍；退出引导后，可在场景中查找这个入口。')}</small>}
      </div>
      <footer className="journey-tour-footer"><button type="button" className="journey-tour-back" disabled={step === 0} onClick={() => setStep(value => value - 1)}>{t('上一步')}</button>
        <button type="button" className="journey-tour-next" onClick={() => step === STEPS.length - 1 ? close(true) : setStep(value => value + 1)}>{t(step === STEPS.length - 1 ? '开始我们的旅程' : step === 0 ? '带我认识一下' : '下一步')}</button></footer>
    </section>
  </div>, document.body);
}
