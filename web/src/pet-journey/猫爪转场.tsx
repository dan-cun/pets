import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { useTC } from "../lib/tc";
import "./猫爪转场.css";

const TRANSITION_MS = 1600;

function FloatingPaw() {
  return <svg viewBox="0 0 100 105" aria-hidden="true" fill="none">
    <g stroke="#aa8175" strokeWidth="1.8">
      <path d="M23 62c-3-13-15-18-16-31C6 20 16 17 22 25c-2-18 11-24 19-9 4-17 18-16 22 1 9-12 22-4 17 12 11-9 23 1 16 14-5 10-11 15-11 24 0 22-15 33-35 33-19 0-34-14-27-38Z" fill="#fff8ee" />
      <ellipse cx="21" cy="38" rx="7" ry="11" transform="rotate(-28 21 38)" fill="#edb2ad" />
      <ellipse cx="38" cy="26" rx="8" ry="12" transform="rotate(-10 38 26)" fill="#edb2ad" />
      <ellipse cx="59" cy="27" rx="8" ry="12" transform="rotate(12 59 27)" fill="#edb2ad" />
      <ellipse cx="79" cy="42" rx="7" ry="11" transform="rotate(30 79 42)" fill="#edb2ad" />
      <path d="M35 65c4-5 6-16 15-16 10 0 13 11 17 16 9 13 0 22-9 19-5-2-8-2-13 0-12 4-20-7-10-19Z" fill="#eaa4a3" />
    </g>
    <path d="m41 59 3-3M33 70l1-3" stroke="#ffe4dc" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}

function TravelAlbumArt() {
  return <svg className="album-transition-art" viewBox="0 0 160 150" aria-hidden="true" fill="none">
    <path d="m19 32 95-10 20 13v99L29 143l-14-12V43Z" fill="#ab765d" stroke="#775442" strokeWidth="3" />
    <path d="m28 37 101-9v99l-101 9Z" fill="#e9a99e" stroke="#916451" strokeWidth="2.5" />
    <path d="m28 37 10-1v99l-10 1Z" fill="#c48c74" />
    <path d="m136 44 9 3v72l-9 4Z" fill="#f9e8c9" stroke="#a58162" strokeWidth="2" />
    <g transform="rotate(-7 81 78)">
      <rect x="48" y="45" width="64" height="67" rx="3" fill="#fff9e8" stroke="#b99c78" strokeWidth="2" />
      <path d="M54 51h52v43H54Z" fill="#c4d6af" />
      <circle cx="95" cy="61" r="5" fill="#ffe3a0" />
      <path d="m54 88 15-14 13 10 12-10 12 14v6H54Z" fill="#95b5a2" />
      <path d="m67 66 1-11 9 7 8-7 2 11c9 13 1 23-10 23-12 0-19-12-10-23Z" fill="#fff7eb" stroke="#967b66" strokeWidth="1.8" />
      <path d="m72 73 1 1m9-1-1 1m-6 5 3 2 3-2" stroke="#775c49" strokeWidth="2" strokeLinecap="round" />
      <path d="M67 103h26" stroke="#b9a58b" strokeWidth="2" strokeLinecap="round" />
    </g>
    <path d="m111 107 9-1v19l-5-4-4 5Z" fill="#8caa87" stroke="#718c69" strokeWidth="1.4" />
    <path d="M19 53h12m-12 24h12m-12 24h12m-12 23h12" stroke="#f6dcad" strokeWidth="4" strokeLinecap="round" />
    <path d="m122 13 2-7 2 7 7 2-7 2-2 7-2-7-7-2Zm-111 7 1-5 2 5 5 2-5 1-2 5-1-5-5-1Z" fill="#d2a15e" />
  </svg>;
}

/** 独立手账过渡幕：在猫爪画面后露出下一页，不重建表单或延迟业务请求。 */
export function PawPageTransition({ pageKey, content, durationMs = TRANSITION_MS, onComplete, onCovered, destinationPanel = false, variant = "paw" }: {
  pageKey: string; content: RefObject<HTMLElement | null>; durationMs?: number; onComplete?: () => void; variant?: "paw" | "album"; destinationPanel?: boolean; onCovered?: () => void;
}) {
  const { t } = useTC();
  const layer = useRef<HTMLDivElement>(null);
  const previous = useRef(pageKey);
  const completeRef = useRef(onComplete); completeRef.current = onComplete;
  const coveredRef = useRef(onCovered); coveredRef.current = onCovered;
  const skipRef = useRef<HTMLButtonElement>(null);
  const stopRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    if (previous.current === pageKey) return;
    previous.current = pageKey;
    const host = layer.current;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!host || media.matches || document.hidden) { coveredRef.current?.(); completeRef.current?.(); return; }
    const duration = Math.max(100, durationMs);
    const animations: Animation[] = [];
    let ended = false, covered = false, skipped = false, readyFrame = 0;
    let coverTimer = 0;
    const focused = document.activeElement;
    const stop = () => {
      for (const animation of animations) animation.cancel();
      delete host.dataset.active;
      delete host.dataset.phase;
      cancelAnimationFrame(readyFrame); window.clearTimeout(coverTimer);
    };
    const finish = () => {
      if (ended) return; ended = true;
      const restoreFocus = document.activeElement === skipRef.current;
      stop(); completeRef.current?.();
      if (restoreFocus) requestAnimationFrame(() => {
        // 转场期间保留跳过按钮的焦点，揭幕后交给目标面板，避免回到后方小屋。
        const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
        if (dialog) { dialog.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus(); return; }
        if (host.isConnected && focused instanceof HTMLElement && focused.isConnected && !focused.closest('[inert]')) focused.focus();
        else if (host.isConnected) content.current?.querySelector<HTMLButtonElement>('.fsj-next')?.focus();
      });
    };
    const reveal = () => {
      if (ended) return;
      // The destination is already mounted and its entrance has settled behind this opaque curtain.
      host.dataset.phase = "revealing";
      if (skipped || media.matches || document.hidden) { finish(); return; }
      const veil = host.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: duration * .33, easing: "ease-in-out", fill: "forwards",
      });
      animations.push(veil); veil.onfinish = finish;
    };
    const prepare = () => {
      if (ended) return;
      window.clearTimeout(coverTimer); cancelAnimationFrame(readyFrame);
      if (!covered) { covered = true; host.dataset.phase = "preparing"; coveredRef.current?.(); }
      const waitForDestination = () => {
        if (ended) return;
        if (destinationPanel) {
          const dialog = document.querySelector<HTMLElement>('.journey-workspace [role="dialog"]');
          const drawer = dialog?.closest<HTMLElement>('.bb-drawer-root');
          if (!dialog || (drawer && drawer.dataset.state !== 'open')) {
            readyFrame = requestAnimationFrame(waitForDestination); return;
          }
        }
        // One painted frame of the target before any part of the curtain becomes transparent.
        readyFrame = requestAnimationFrame(reveal);
      };
      readyFrame = requestAnimationFrame(waitForDestination);
    };
    stopRef.current = () => { skipped = true; if (host.dataset.phase === 'revealing') finish(); else prepare(); };
    host.dataset.active = "true";
    host.dataset.phase = "covered";
    skipRef.current?.focus();
    // Cover first; mount the target while opaque; reveal only after its shell is ready.
    coverTimer = window.setTimeout(prepare, duration * .46);
    const card = host.querySelector(".paw-interlude-card");
    if (card) animations.push(card.animate([
      { opacity: 0, transform: "translateY(12px) scale(.94)", offset: 0 },
      { opacity: 1, transform: "translateY(0) scale(1)", offset: .23 },
      { opacity: 1, transform: "translateY(-4px) scale(1)", offset: .78 },
      { opacity: 0, transform: "translateY(-12px) scale(.98)", offset: 1 },
    ], { duration: duration * .92, easing: "cubic-bezier(.2,.65,.35,1)", fill: "forwards" }));
    const mascot = host.querySelector(".paw-interlude-mascot");
    if (mascot) animations.push(mascot.animate([
      { transform: "rotate(-9deg) translateY(3px)" },
      { transform: "rotate(7deg) translateY(-5px)" },
      { transform: "rotate(-3deg) translateY(0)" },
    ], { duration: duration * .87, easing: "ease-in-out", fill: "forwards" }));
    host.querySelectorAll<HTMLElement>(".floating-cat-paw").forEach((paw, index) => {
      const tilt = index % 2 ? 16 : -18;
      animations.push(paw.animate([
        { opacity: 0, transform: `translate(-28px, 38px) rotate(${tilt - 14}deg) scale(.6)`, offset: 0 },
        { opacity: .9, transform: `translate(-7px, 5px) rotate(${tilt}deg) scale(1)`, offset: .3 },
        { opacity: .85, transform: `translate(9px, -12px) rotate(${tilt + 5}deg) scale(.97)`, offset: .58 },
        { opacity: 0, transform: `translate(36px, -58px) rotate(${tilt + 18}deg) scale(.75)`, offset: 1 },
      ], { duration: duration * .73, delay: index * duration * .035, easing: "cubic-bezier(.2,.65,.35,1)", fill: "forwards" }));
    });
    const onPreference = () => { if (media.matches) { skipped = true; prepare(); } };
    const onVisibility = () => { if (document.hidden) { coveredRef.current?.(); finish(); } };
    media.addEventListener("change", onPreference);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { ended = true; stopRef.current = () => {}; stop(); window.clearTimeout(coverTimer); media.removeEventListener("change", onPreference); document.removeEventListener('visibilitychange', onVisibility); };
  }, [pageKey, content, durationMs, destinationPanel]);
  return <div className="paw-page-transition" data-variant={variant} ref={layer}>
    <div className="paw-transition-glow" aria-hidden="true" />
    <div className="paw-interlude-card" aria-hidden="true">
      <span className="paw-interlude-tape" />
      <span className="paw-interlude-eyebrow">PET SUITCASE</span>
      <div className="paw-interlude-seal"><span className="paw-interlude-mascot">{variant === "album" ? <TravelAlbumArt /> : <FloatingPaw />}</span><i>♡</i><b>✧</b></div>
      <strong>{t(variant === "album" ? "翻开我们的旅行相册" : "小爪子带你去下一页")}</strong>
      <p>{t(variant === "album" ? "把一起走过的风景，慢慢收藏。" : "下一站，也要一起呀。")}</p>
      <span className="paw-interlude-trail"><i /><i /><i /></span>
      <small>{variant === "album" ? "OUR LITTLE MOMENTS TOGETHER" : "ONE LITTLE STEP AT A TIME"}</small>
    </div>
    {[0, 1, 2, 3, 4].map(index => <span aria-hidden="true" className={"floating-cat-paw paw-number-" + index} key={index}><FloatingPaw /></span>)}
    <button ref={skipRef} className="paw-transition-skip" type="button" onClick={() => stopRef.current()} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); stopRef.current(); } }}>{t('跳过转场')}</button>
  </div>;
}
