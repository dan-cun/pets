import { workspaceDatabaseName } from "../lib/游客空间";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTC } from "../lib/tc";
import { JourneyIcon } from "./场景插画";
import { downloadLocalFile } from "./准备模型";

export interface TravelMoment { id: string; place: string; caption: string; createdAt: string; photo: Blob }
const ALBUM_EVENT = "pet-travel-album-change";
const dialogBackStack: Array<{ key: symbol; close: () => void }> = [];
let originalBodyOverflow = '';
/** 与Web关闭动作共用，Android返回键优先关闭最顶层模态。 */
export function closeTopTravelDialog(): boolean {
  const top = dialogBackStack.at(-1);
  if (!top) return false;
  top.close();
  return true;
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(workspaceDatabaseName("pet-travel-album"), 1);
    request.onupgradeneeded = () => request.result.createObjectStore("moments", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("相册暂时无法打开，请检查浏览器存储权限。"));
    request.onblocked = () => reject(new Error("相册正在更新，请关闭其他旧页面后重试。"));
  });
}
async function albumRequest<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("moments", mode);
    const request = action(transaction.objectStore("moments"));
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(new Error("照片没有保存成功，浏览器空间可能不足，请下载照片后重试。")); };
  });
}
export async function saveTravelMoment(photo: Blob, place: string, caption: string) {
  const moment: TravelMoment = { id: crypto.randomUUID(), place, caption, createdAt: new Date().toISOString(), photo };
  await albumRequest("readwrite", store => store.add(moment));
  window.dispatchEvent(new Event(ALBUM_EVENT));
  return moment;
}
export function useTravelAlbumCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const update = () => { void albumRequest("readonly", store => store.count()).then(setCount).catch(() => undefined); };
    update(); window.addEventListener(ALBUM_EVENT, update);
    return () => window.removeEventListener(ALBUM_EVENT, update);
  }, []);
  return count;
}

/** 原生模态层提供焦点约束；退出后归还焦点，不让 Escape 触发后方页面。 */
export function TravelDialog({ label, className = "", children, onClose }: { label: string; className?: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialogBackStack.length) originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    const entry = { key: Symbol(label), close: () => closeRef.current() };
    dialogBackStack.push(entry);
    return () => {
      const index = dialogBackStack.findIndex(layer => layer.key === entry.key);
      const wasTop = index === dialogBackStack.length - 1;
      if (index >= 0) dialogBackStack.splice(index, 1);
      dialog.close();
      if (!dialogBackStack.length) document.body.style.overflow = originalBodyOverflow;
      if (wasTop && previous?.isConnected) previous.focus();
    };
  }, []);
  return <dialog ref={ref} className={"pet-travel-dialog " + className} aria-label={label} onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>{children}</dialog>;
}

function MomentPhoto({ moment }: { moment: TravelMoment }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const source = URL.createObjectURL(moment.photo); setUrl(source); return () => URL.revokeObjectURL(source); }, [moment.photo]);
  return url ? <img src={url} alt={moment.caption + " · " + moment.place} /> : null;
}
export function TravelAlbum({ onClose }: { onClose: () => void }) {
  const { t } = useTC();
  const [moments, setMoments] = useState<TravelMoment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<TravelMoment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    let disposed = false;
    void albumRequest("readonly", store => store.getAll()).then(items => {
      if (!disposed) setMoments(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }).catch(reason => { if (!disposed) setError(String(reason.message)); }).finally(() => { if (!disposed) setLoading(false); });
    return () => { disposed = true; };
  }, []);
  async function remove(moment: TravelMoment) {
    setDeleting(true);
    try {
      await albumRequest("readwrite", store => store.delete(moment.id));
      setMoments(old => old.filter(item => item.id !== moment.id)); setSelected(null); setConfirmDelete(false);
      window.dispatchEvent(new Event(ALBUM_EVENT));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "删除失败，请重试。"); }
    finally { setDeleting(false); }
  }
  return <TravelDialog label={t("旅行相册")} className="travel-album" onClose={onClose}>
    <header className="walk-heading"><div><span className="walk-eyebrow">LITTLE MOMENTS</span><h2>{t("把一起走过的路，收进相册")}</h2><p>{t("旅行相册")} · {moments.length} {t("张回忆")}</p></div><button className="walk-icon-button" onClick={onClose} aria-label={t("关闭旅行相册")}><JourneyIcon name="close" /></button></header>
    {error && <p className="walk-notice" role="alert">{t(error)}</p>}
    {loading ? <p role="status">{t("正在翻开相册…")}</p> : selected ? <section className="album-detail">
      <button className="walk-text-button" onClick={() => { setSelected(null); setConfirmDelete(false); }}>{t("← 回到相册")}</button>
      <figure><MomentPhoto moment={selected} /><figcaption><strong>{selected.caption}</strong><span>{selected.place} · {new Date(selected.createdAt).toLocaleString()}</span></figcaption></figure>
      <div className="album-actions"><button onClick={() => downloadLocalFile(selected.photo, `宠物旅行-${selected.createdAt.slice(0, 10)}.png`)}>{t("下载原图")}</button><button onClick={() => setConfirmDelete(true)}>{t("删除这张")}</button></div>
      {confirmDelete && <div className="walk-notice"><p>{t("确定从本机相册删除这张照片？已下载的副本会保留。")}</p><button disabled={deleting} onClick={() => void remove(selected)}>{t(deleting ? "正在删除…" : "确定删除")}</button><button disabled={deleting} onClick={() => setConfirmDelete(false)}>{t("保留照片")}</button></div>}
    </section> : moments.length ? <div className="album-grid">{moments.map((moment, index) => <button className="album-polaroid" key={moment.id} onClick={() => { setSelected(moment); setConfirmDelete(false); }} aria-label={t("查看照片") + " " + (index + 1)}><MomentPhoto moment={moment} /><strong>{moment.caption}</strong><span>{moment.place} · {new Date(moment.createdAt).toLocaleDateString()}</span></button>)}</div>
      : <div className="album-empty"><span aria-hidden="true">✿</span><h3>{t("第一张回忆，等你来拍")}</h3><p>{t("打开小屋的窗，和毛孩子出去走走。街上和小屋拍下的照片，都会留在这里。")}</p><button onClick={onClose}>{t("去留个影")}</button></div>}
    <p className="album-footnote">{t("照片保存在当前浏览器的本机相册，清除网站数据会移除照片。喜欢的瞬间记得下载珍藏。")}</p>
  </TravelDialog>;
}
