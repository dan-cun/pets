import { useEffect, useRef, useState } from 'react';
import { JourneyPhotoSchema, JOURNEY_PHOTO_LIMITS, type JourneyPhoto, type JourneyStage } from '@baybridge/shared';
import { authFetch, authRequest } from '../lib/api';
import { useTC } from '../lib/tc';

export const STAGE_TITLES: Record<JourneyStage, string> = {
  profile: '建立行程', health: '健康准备', documents: '办理手续', departure: '出发准备',
  exit: '出境办理', entry: '入境办理', quarantine: '检疫／隔离观察',
};

function PrivatePhoto({ journeyId, photo }: { journeyId: string; photo: JourneyPhoto }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let localUrl = '';
    setUrl(''); setFailed(false);
    void authFetch(`/api/pet/journeys/${journeyId}/photos/${photo.id}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('照片暂时无法读取');
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        localUrl = URL.createObjectURL(blob); setUrl(localUrl);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (localUrl) URL.revokeObjectURL(localUrl); };
  }, [journeyId, photo.id]);
  return url ? <img src={url} alt={photo.caption || `${STAGE_TITLES[photo.stage]}的旅途照片`} loading="lazy" />
    : <span className="cloud-photo-loading" role="status">{failed ? '照片加载失败，请重新打开画册' : '正在取回照片…'}</span>;
}

export function ServerAlbum({ journeyId, stage, completedStages, finished, onError }: {
  journeyId: string; stage: JourneyStage; completedStages: JourneyStage[]; finished: boolean; onError?: (message: string) => void;
}) {
  const { t } = useTC();
  const [photos, setPhotos] = useState<JourneyPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [caption, setCaption] = useState('');
  const [selectedStage, setSelectedStage] = useState<JourneyStage>(stage);
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState<JourneyStage | 'all'>('all');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true);
    void authRequest<{ photos: JourneyPhoto[] }>(`/api/pet/journeys/${journeyId}/photos`, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setPhotos(data.photos.map(item => JourneyPhotoSchema.parse(item))); })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : '画册暂时无法打开'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [journeyId, refresh]);
  const available = Array.from(new Set([...completedStages, stage]));
  const visible = photos.filter(photo => filter === 'all' || photo.stage === filter);
  async function upload(event: React.FormEvent) {
    event.preventDefault(); if (!file || busy) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > JOURNEY_PHOTO_LIMITS.maxBytes) {
      setError('请选择不超过 8 MB 的 JPEG、PNG 或 WebP 照片。'); return;
    }
    setBusy(true); setError('');
    try {
      const body = new FormData(); body.set('file', file); body.set('stage', selectedStage); body.set('caption', caption);
      await authRequest(`/api/pet/journeys/${journeyId}/photos`, { method: 'POST', body });
      if (!mounted.current) return;
      setFile(null); setCaption(''); if (fileRef.current) fileRef.current.value = '';
      setRefresh(value => value + 1);
    } catch (reason) {
      if (!mounted.current) return;
      const message = reason instanceof Error ? reason.message : '上传失败，请重试'; setError(message); onError?.(message);
    } finally { if (mounted.current) setBusy(false); }
  }
  async function remove(id: string) {
    if (busy) return; setBusy(true); setError('');
    try {
      await authRequest(`/api/pet/journeys/${journeyId}/photos/${id}`, { method: 'DELETE' });
      if (mounted.current) { setConfirmDelete(null); setRefresh(value => value + 1); }
    } catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : '删除失败'); }
    finally { if (mounted.current) setBusy(false); }
  }
  return <section className="cloud-album">
    {finished && <div className="journey-finish-banner"><span aria-hidden="true">✓</span><h2>{t('旅途愉快，我们到啦！')}</h2><p>{t('把一路认真准备、一起走过的瞬间，装订成我们的旅途画册。')}</p></div>}
    <p className="j-notice">{t('照片保存在服务端的当前游客空间，仅当前身份可查看。请保留此浏览器的游客身份；退出或清除凭据后，暂不支持找回。')}</p>
    <form className="cloud-upload" onSubmit={event => void upload(event)}>
      <h3>{t('收进一张自己拍摄的照片')}</h3>
      <label className="journey-field">{t('照片所属阶段')}<select className="input" value={selectedStage} onChange={event => setSelectedStage(event.target.value as JourneyStage)}>{available.map(id => <option key={id} value={id}>{t(STAGE_TITLES[id])}</option>)}</select></label>
      <label className="journey-field">{t('选择照片')}<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => { setFile(event.target.files?.[0] ?? null); setError(''); }} /></label>
      <label className="journey-field">{t('给这张照片写句话（可选）')}<input className="input" maxLength={200} value={caption} onChange={event => setCaption(event.target.value)} /></label>
      <small>{t('JPEG / PNG / WebP，每张不超过 8 MB；只上传你愿意保存在当前旅程中的照片。')}</small>
      <button className="j-button primary" type="submit" disabled={!file || busy}>{t(busy ? '正在保存…' : '上传到旅途画册')}</button>
    </form>
    {error && <p className="j-notice danger" role="alert">{t(error)}<button className="j-text-button" onClick={() => { setError(''); setRefresh(value => value + 1); }}>{t('重新加载画册')}</button></p>}
    <label className="journey-field">{t('翻看阶段')}<select className="input" value={filter} onChange={event => setFilter(event.target.value as JourneyStage | 'all')}><option value="all">{t('整段旅程')}</option>{available.map(id => <option key={id} value={id}>{t(STAGE_TITLES[id])}</option>)}</select></label>
    {loading ? <p role="status">{t('正在翻开画册…')}</p> : visible.length ? <div className="cloud-album-grid">{visible.map(photo => <figure className="cloud-photo" key={photo.id}>
      <PrivatePhoto journeyId={journeyId} photo={photo} /><figcaption><strong>{photo.caption || t(STAGE_TITLES[photo.stage])}</strong><small>{t(STAGE_TITLES[photo.stage])} · {new Date(photo.createdAt).toLocaleDateString()}</small></figcaption>
      {confirmDelete === photo.id ? <div className="cloud-photo-delete"><span>{t('确定删除这张照片？')}</span><button className="j-button" disabled={busy} onClick={() => void remove(photo.id)}>{t('确定删除')}</button><button className="j-text-button" disabled={busy} onClick={() => setConfirmDelete(null)}>{t('保留')}</button></div> : <button className="j-text-button" onClick={() => setConfirmDelete(photo.id)}>{t('删除照片')}</button>}
    </figure>)}</div> : <p className="cloud-album-empty">{t('这一页还空着，上传一张真实照片，留住这个阶段的回忆。')}</p>}
    <p className="journey-caption">{t('画册记录旅途，不参与材料评分，也不作为证件核验或通关凭证。')}</p>
  </section>;
}
