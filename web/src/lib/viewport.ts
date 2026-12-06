/** 手机浏览器软键盘只缩小visualViewport时，让对话面板仍保持在可见范围。 */
export function initVisualViewport() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const update = () => {
    const input = document.activeElement;
    const editing = input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement;
    const keyboard = editing && viewport.scale === 1 && window.innerHeight - viewport.height > 120;
    document.documentElement.toggleAttribute('data-keyboard-open', keyboard);
    document.documentElement.style.setProperty('--bb-visual-height', `${viewport.height}px`);
    document.documentElement.style.setProperty('--bb-keyboard-gap', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
  };
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', () => requestAnimationFrame(update));
  update();
}
