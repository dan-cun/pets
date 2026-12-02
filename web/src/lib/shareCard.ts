import { toPng } from 'html-to-image';
import type { ActionCardResponse } from '@baybridge/shared';

export interface CardImage {
  blob: Blob;
  file: File;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, base64] = dataUrl.split(',');
  const mime = meta?.match(/data:([^;]+)/)?.[1] ?? 'image/png';
  const binary = atob(base64 ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function renderCardImage(node: HTMLElement, scenario: string): Promise<CardImage> {
  const dataUrl = await toPng(node, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
  });
  const blob = dataUrlToBlob(dataUrl);
  const file = new File([blob], `baybridge-${scenario}-card.png`, { type: 'image/png' });
  return { blob, file };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

type ShareNavigator = Navigator & {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
};

export function canShareFile(file: File): boolean {
  const nav = navigator as ShareNavigator;
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false;
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareCardFile(file: File, title: string, text: string): Promise<void> {
  const nav = navigator as ShareNavigator;
  if (typeof nav.share !== 'function') throw new Error('当前环境不支持系统分享');
  await nav.share({ files: [file], title, text });
}

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // 无权限时退回 execCommand
    }
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, area.value.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  if (!ok) throw new Error('复制失败，请手动选择文案');
}

export function buildCardText(card: ActionCardResponse): string {
  const lines: string[] = [card.title, card.subtitle, ''];
  for (const section of card.sections) {
    lines.push(`【${section.heading}】`);
    for (const bullet of section.bullets) lines.push(`· ${bullet}`);
    lines.push('');
  }
  lines.push('【行动清单】');
  for (const item of card.checklist) lines.push(`□ ${item}`);
  if (card.emergencyNotes.length > 0) {
    lines.push('', '【紧急情况备注】');
    for (const note of card.emergencyNotes) lines.push(`· ${note}`);
  }
  lines.push('', card.disclaimer, '', '—— 湾区双城账 · BayBridge AI');
  return lines.join('\n');
}
