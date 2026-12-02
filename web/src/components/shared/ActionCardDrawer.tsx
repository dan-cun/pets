import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ActionCardResponse, CardStyle, ScenarioId, StandardCalcResult } from '@baybridge/shared';
import { api } from '../../lib/api';
import { useTC } from '../../lib/tc';
import {
  buildCardText,
  canShareFile,
  copyText,
  downloadBlob,
  renderCardImage,
  shareCardFile,
} from '../../lib/shareCard';
import { Drawer } from './Drawer';

interface Props {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioId;
  input: Record<string, unknown>;
  calcResult: StandardCalcResult | null;
  onGenerated?: (card: ActionCardResponse) => void;
}

const STYLES: { value: CardStyle; label: string }[] = [
  { value: 'sc_standard', label: '简体普通话' },
  { value: 'tc_formal', label: '繁体书面语' },
  { value: 'tc_cantonese_friendly', label: '繁体香港粤语亲切版' },
];

export function ActionCardDrawer({ open, onClose, scenario, input, calcResult, onGenerated }: Props) {
  const { t } = useTC();
  const [style, setStyle] = useState<CardStyle>('tc_cantonese_friendly');
  const [seniorFriendly, setSeniorFriendly] = useState(true);
  const [card, setCard] = useState<ActionCardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'save' | 'share' | 'copy' | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  async function generate() {
    setLoading(true);
    setError('');
    setNotice(null);
    try {
      const res = await api.actionCard({ scenario, input, calcResult: calcResult ?? undefined, style, seniorFriendly });
      setCard(res);
      onGenerated?.(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成失败');
    } finally {
      setLoading(false);
    }
  }

  async function makeImage() {
    if (!cardRef.current || !card) throw new Error('请先生成行动卡');
    return renderCardImage(cardRef.current, scenario);
  }

  async function saveImage() {
    setBusy('save');
    setNotice(null);
    try {
      const { blob, file } = await makeImage();
      downloadBlob(blob, file.name);
      setNotice({ tone: 'ok', text: '长图已保存，可在系统相册或下载目录中查看。' });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : '保存失败，请重试' });
    } finally {
      setBusy(null);
    }
  }

  async function shareImage() {
    if (!card) return;
    setBusy('share');
    setNotice(null);
    const text = buildCardText(card);
    try {
      const { file } = await makeImage();
      if (canShareFile(file)) {
        setNotice({ tone: 'ok', text: '正在打开系统分享面板…' });
        await shareCardFile(file, card.title, text);
        setNotice({ tone: 'ok', text: '已调起系统分享，可直接发送给家人。' });
      } else {
        await copyText(text);
        setNotice({ tone: 'ok', text: '当前浏览器不支持图片分享，已改为复制文案。' });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setNotice(null);
      } else {
        try {
          await copyText(text);
          setNotice({ tone: 'ok', text: '系统分享未能打开，已改为复制文案。' });
        } catch {
          setNotice({ tone: 'error', text: '分享失败，请重试，或先保存长图再手动发送。' });
        }
      }
    } finally {
      setBusy(null);
    }
  }

  async function copyCard() {
    if (!card) return;
    setBusy('copy');
    setNotice(null);
    try {
      await copyText(buildCardText(card));
      setNotice({ tone: 'ok', text: '文案已复制，可粘贴到微信或短信。' });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : '复制失败，请重试' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Drawer open={open} title="跨文化行动卡" subtitle="粤普 / 繁简 / 适老大字，保存长图、系统分享或复制文案" onClose={onClose}>
      <div className="card mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label">{t('语言与风格')}</label>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((item) => (
                <button
                  key={item.value}
                  className={`btn ${style === item.value ? 'btn-primary' : ''}`}
                  onClick={() => setStyle(item.value)}
                >
                  {t(item.label)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">{t('适老大字模式')}</label>
            <button
              className={`btn w-full ${seniorFriendly ? 'btn-primary' : ''}`}
              onClick={() => setSeniorFriendly((v) => !v)}
            >
              {seniorFriendly ? t('已开启（大字高对比）') : t('已关闭')}
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={generate} disabled={loading}>
            {loading ? t('生成中…') : card ? t('重新生成') : t('生成行动卡')}
          </button>
          {card ? (
            <>
              <button className="btn" onClick={() => void saveImage()} disabled={busy !== null}>
                {busy === 'save' ? t('保存中…') : t('保存到相册')}
              </button>
              <button className="btn" onClick={() => void shareImage()} disabled={busy !== null}>
                {busy === 'share' ? t('准备分享…') : t('系统分享')}
              </button>
              <button className="btn" onClick={() => void copyCard()} disabled={busy !== null}>
                {busy === 'copy' ? t('复制中…') : t('复制文案')}
              </button>
            </>
          ) : null}
          {card ? <span className="chip self-center">{card.generatedBy}</span> : null}
        </div>
        {card ? (
          <p className="mt-2 text-[11px] muted">{t('保存得到 PNG 长图；系统分享会带上图片与可读文案。')}</p>
        ) : null}
        {notice ? (
          <p
            role="status"
            className={`mt-3 rounded-xl p-3 text-sm ${
              notice.tone === 'ok'
                ? 'bg-[var(--bb-accent-soft)] text-[var(--bb-accent-ink)]'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {t(notice.text)}
          </p>
        ) : null}
        {error ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}
      </div>

      {card ? (
        <div
          ref={cardRef}
          className={`mx-auto max-w-2xl rounded-3xl border bg-white p-6 ${card.seniorFriendly ? 'text-[18px] leading-relaxed' : 'text-[15px]'}`}
          style={
            {
              borderColor: 'rgba(15,61,92,0.15)',
              backgroundColor: '#ffffff',
              color: '#0b1220',
              '--bb-ink': '#0b1220',
              '--bb-muted': '#5b6b7f',
            } as CSSProperties
          }
        >
          <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: 'rgba(15,61,92,0.12)' }}>
            <div>
              <p className="text-xs font-semibold tracking-wide text-teal-700">{card.badge}</p>
              <h2 className="mt-1 text-2xl font-bold">{card.title}</h2>
              <p className="mt-1 text-sm muted">{card.subtitle}</p>
            </div>
            <div className="rounded-2xl bg-teal-600 px-3 py-2 text-center text-white">
              <div className="text-[10px] opacity-80">BAYBRIDGE</div>
              <div className="text-sm font-bold">湾区双城账</div>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {card.sections.map((section) => (
              <section key={section.heading}>
                <h3 className="mb-1.5 text-base font-bold text-teal-800">{section.heading}</h3>
                <ul className="space-y-1">
                  {section.bullets.map((bullet, idx) => (
                    <li key={`${section.heading}-${idx}`} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <section className="rounded-2xl bg-teal-50 p-4">
              <h3 className="mb-2 text-base font-bold text-teal-900">{t('行动清单')}</h3>
              <ul className="space-y-1.5">
                {card.checklist.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="font-bold text-teal-700">□</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="mb-1.5 text-base font-bold text-amber-700">{t('紧急情况备注')}</h3>
              <ul className="space-y-1 text-sm">
                {card.emergencyNotes.map((note, idx) => (
                  <li key={idx}>· {note}</li>
                ))}
              </ul>
            </section>

            <p className="border-t pt-3 text-[11px] leading-relaxed muted" style={{ borderColor: 'rgba(15,61,92,0.12)' }}>
              {card.disclaimer}
            </p>
          </div>
        </div>
      ) : (
        <div className="card flex h-64 items-center justify-center text-sm muted">
          {t('选择风格后点击「生成行动卡」')}
        </div>
      )}
    </Drawer>
  );
}
