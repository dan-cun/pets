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

/** 独立手账过渡幕：在猫爪画面后露出下一页，不重建表单或延迟业务请求。 */
export function PawPageTransition({ pageKey, content, durationMs = TRANSITION_MS, onComplete }: {
  pageKey: string; content: RefObject<HTMLElement | null>; durationMs?: number; onComplete?: () => void;
}) {
  const { t } = useTC();
  const layer = useRef<HTMLDivElement>(null);
  const previous = useRef(pageKey);
  const completeRef = useRef(onComplete); completeRef.current = onComplete;
  const skipRef = useRef<HTMLButtonElement>(null);
  const stopRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    if (previous.current === pageKey) return;
    previous.current = pageKey;
    const host = layer.current;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!host || media.matches || document.hidden) { completeRef.current?.(); return; }
    const duration = Math.max(100, durationMs);
    const animations: Animation[] = [];
    let ended = false;
    const focused = document.activeElement;
    const stop = () => {
      for (const animation of animations) animation.cancel();
      delete host.dataset.active;
    };
    const finish = () => {
      if (ended) return; ended = true;
      const restoreFocus = document.activeElement === skipRef.current;
      stop(); completeRef.current?.();
      if (restoreFocus) requestAnimationFrame(() => {
        // 新面板打开后由它自己的焦点管理接管，避免把焦点拉回后方小屋。
        if (document.querySelector('[role="dialog"]')) return;
        if (host.isConnected && focused instanceof HTMLElement && focused.isConnected && !focused.closest('[inert]')) focused.focus();
        else if (host.isConnected) content.current?.querySelector<HTMLButtonElement>('.fsj-next')?.focus();
      });
    };
    stopRef.current = finish;
    host.dataset.active = "true";
    skipRef.current?.focus();
    const veil = host.animate([
      { opacity: 1, offset: 0 }, { opacity: 1, offset: .67 }, { opacity: 0, offset: 1 },
    ], { duration, easing: "ease-in-out" });
    animations.push(veil);
    veil.onfinish = finish;
    const card = host.querySelector(".paw-interlude-card");
    if (card) animations.push(card.animate([
      { opacity: 0, transform: "translateY(12px) scale(.94)", offset: 0 },
      { opacity: 1, transform: "translateY(0) scale(1)", offset: .23 },
      { opacity: 1, transform: "translateY(-4px) scale(1)", offset: .78 },
      { opacity: 0, transform: "translateY(-12px) scale(.98)", offset: 1 },
    ], { duration: duration * .92, easing: "cubic-bezier(.2,.65,.35,1)" }));
    const mascot = host.querySelector(".paw-interlude-mascot");
    if (mascot) animations.push(mascot.animate([
      { transform: "rotate(-9deg) translateY(3px)" },
      { transform: "rotate(7deg) translateY(-5px)" },
      { transform: "rotate(-3deg) translateY(0)" },
    ], { duration: duration * .87, easing: "ease-in-out" }));
    host.querySelectorAll<HTMLElement>(".floating-cat-paw").forEach((paw, index) => {
      const tilt = index % 2 ? 16 : -18;
      animations.push(paw.animate([
        { opacity: 0, transform: `translate(-28px, 38px) rotate(${tilt - 14}deg) scale(.6)`, offset: 0 },
        { opacity: .9, transform: `translate(-7px, 5px) rotate(${tilt}deg) scale(1)`, offset: .3 },
        { opacity: .85, transform: `translate(9px, -12px) rotate(${tilt + 5}deg) scale(.97)`, offset: .58 },
        { opacity: 0, transform: `translate(36px, -58px) rotate(${tilt + 18}deg) scale(.75)`, offset: 1 },
      ], { duration: duration * .73, delay: index * duration * .035, easing: "cubic-bezier(.2,.65,.35,1)" }));
    });
    if (content.current) animations.push(content.current.animate([
      { opacity: 0, transform: "translateY(6px)", offset: 0 },
      { opacity: 0, transform: "translateY(6px)", offset: .62 },
      { opacity: 1, transform: "translateY(0)", offset: 1 },
    ], { duration, easing: "ease-out" }));
    const onPreference = () => { if (media.matches) finish(); };
    const onVisibility = () => { if (document.hidden) finish(); };
    const timer = window.setTimeout(finish, duration + 100);
    media.addEventListener("change", onPreference);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { ended = true; stopRef.current = () => {}; stop(); window.clearTimeout(timer); media.removeEventListener("change", onPreference); document.removeEventListener('visibilitychange', onVisibility); };
  }, [pageKey, content, durationMs]);
  return <div className="paw-page-transition" ref={layer}>
    <div className="paw-transition-glow" aria-hidden="true" />
    <div className="paw-interlude-card" aria-hidden="true">
      <span className="paw-interlude-tape" />
      <span className="paw-interlude-eyebrow">PET SUITCASE</span>
      <div className="paw-interlude-seal"><span className="paw-interlude-mascot"><FloatingPaw /></span><i>♡</i><b>✧</b></div>
      <strong>{t("小爪子带你去下一页")}</strong>
      <p>{t("下一站，也要一起呀。")}</p>
      <span className="paw-interlude-trail"><i /><i /><i /></span>
      <small>ONE LITTLE STEP AT A TIME</small>
    </div>
    {[0, 1, 2, 3, 4].map(index => <span aria-hidden="true" className={"floating-cat-paw paw-number-" + index} key={index}><FloatingPaw /></span>)}
    <button ref={skipRef} className="paw-transition-skip" type="button" onClick={() => stopRef.current()} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); stopRef.current(); } }}>{t('跳过转场')}</button>
  </div>;
}
