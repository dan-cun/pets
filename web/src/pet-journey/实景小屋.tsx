import { workspaceLocalStorage } from "../lib/游客空间";
import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import type { ReactNode } from "react";
import type { PetJourney, RouteId } from "@baybridge/shared";
import { unlockedGalleryCity } from "./画廊准入";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";
import { useCatCompanion } from "./猫咪互动";
import { useDogCompanion } from "./狗狗互动";
import { DogAppearancePicker } from "./狗狗外观选择";
import type { DogAppearanceId } from "./狗狗外观";
import { RoomFurniture } from "./小屋家具";
import type { PreparationFeedback } from "./准备手账";
import { TravelSticker } from "./旅行手作";
import { downloadLocalFile } from "./准备模型";
import { CityWalk, WindowFrame } from "./城市散步";
import { TravelAlbum, saveTravelMoment, useTravelAlbumCount } from "./旅行相册";

type RoomId = "auto" | "macau" | "hk";
type Mood = "idle" | "checking" | "pass" | "alert";
const asset = (file: string) => import.meta.env.BASE_URL + "assets/rooms/" + file;
export const ROOM_STORAGE_KEY = "bb.pet.room.v2";
function readRoom(): RoomId {
  try {
    const value = workspaceLocalStorage.getItem(ROOM_STORAGE_KEY);
    return value === "macau" || value === "hk" ? value : "auto";
  } catch { return "auto"; }
}

/** 场景偏好只更换背景，不修改旅行路线、宠物身份或档案。 */
export function RealRoom({
  route, routeId, species, mood, bubble, happy, onPet, dogAppearance, onDogAppearanceChange,
  onCabinet, onTravel, onCustoms, onRoute, onProfile, onMaterials, onPending, progress, feedback, hideHeading, petName = "毛孩子", journey,
}: {
  route: string;
  routeId: RouteId;
  species: "cat" | "dog";
  mood: Mood;
  bubble: ReactNode;
  happy: boolean;
  dogAppearance: DogAppearanceId;
  onDogAppearanceChange: (value: DogAppearanceId) => void;
  onPet: () => void;
  onCabinet: () => void;
  onTravel: () => void;
  onCustoms: () => void;
  onRoute: () => void;
  onProfile: () => void;
  onMaterials: () => void;
  onPending: () => void;
  progress: { count: number; total: number; chip: boolean; pending: number };
  feedback: PreparationFeedback | null;
  hideHeading?: boolean;
  petName?: string;
  journey?: PetJourney;
}) {
  const { t } = useTC();
  const [preference, setPreference] = useState<RoomId>(readRoom);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [saveError, setSaveError] = useState(false);
  const roomPhoto = useRef<HTMLDivElement>(null);
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [photoMessage, setPhotoMessage] = useState("");
  const [walkOpen, setWalkOpen] = useState(false);
  const galleryCity = journey?.input.route === routeId ? unlockedGalleryCity(journey) : null;
  useEffect(() => setWalkOpen(false), [galleryCity, journey?.id, routeId]);
  const [albumOpen, setAlbumOpen] = useState(false);
  const albumCount = useTravelAlbumCount();
  const cat = useCatCompanion(species === "cat" && !walkOpen && !albumOpen);
  const dog = useDogCompanion(species === "dog" && !walkOpen && !albumOpen, dogAppearance);
  const companion = species === "cat" ? cat : dog;
  const room = preference === "auto" ? (routeId.includes("hk") ? "hk" : "macau") : preference;
  const background = asset("room-" + room + ".webp");
  async function takePhoto() {
    if (!roomPhoto.current || takingPhoto) return;
    setTakingPhoto(true); setPhotoMessage("");
    try {
      await Promise.all(Array.from(roomPhoto.current.querySelectorAll("img")).map(image => image.decode().catch(() => undefined)));
      const url = await toPng(roomPhoto.current, { pixelRatio: 2, skipFonts: true });
      const response = await fetch(url);
      const photo = await response.blob();
      downloadLocalFile(photo, "宠物行李箱-小屋合照.png");
      try {
        await saveTravelMoment(photo, (room === "hk" ? "香港" : "澳门") + " · 出发小屋", petName + "的小屋合照");
        setPhotoMessage("小屋合照已收进旅行相册，也已发起下载。");
      } catch (reason) { setPhotoMessage("已发起下载；" + (reason instanceof Error ? reason.message : "本机相册保存失败，请重试。")); }
    } catch { setPhotoMessage("这次没拍好，请稍后再试。"); }
    finally { setTakingPhoto(false); }
  }
  function choose(next: RoomId) {
    setPreference(next);
    try {
      workspaceLocalStorage.setItem(ROOM_STORAGE_KEY, next);
      setSaveError(false);
    } catch { setSaveError(true); }
  }
  return (
    <section className="real-room-section city-room-section" aria-label={t("我的场景小屋")}>
      {!hideHeading && <div className="city-room-heading">
        <button className="real-room-route" onClick={onRoute}>
          <JourneyIcon name="travel" size={18} />
          <span>{route}</span>
          <span className="real-room-route-hint">{t("更换路线")}</span>
        </button>
        <div className="real-room-status" aria-live="polite">
          <span className="real-room-status-mark" />{bubble}
        </div>
      </div>}
      <div className="real-room-toolbar">
        <span><JourneyIcon name="home" size={17} />{t("小屋场景")}</span>
        <div className="real-room-switch" role="group" aria-label={t("小屋场景风格")}>
          {([ ["auto", "随路线"], ["macau", "澳门小屋"], ["hk", "香港小屋"] ] as const).map(([id, label]) => (
            <button key={id} aria-pressed={preference === id} onClick={() => choose(id)}>{t(label)}</button>
          ))}
        </div>
      </div>
      {saveError && <p className="journey-caption" role="status">{t("当前浏览器无法保存场景选择，本次切换仍然有效。")}</p>}
      <div className="real-room city-room" ref={roomPhoto} data-scene={room} data-mood={mood} data-happy={happy}>
        <div className="real-room-panorama">
          <div className="real-room-world">
            {!failed[background] ? (
              <img className="real-room-bg" key={background} src={background}
                alt={t(room === "hk" ? "圆窗外有维港天际线、绿地毯与电车摆件的香港小屋" : "有大三巴壁画、葡式花窗和珊瑚色地毯的澳门小屋")}
                width={1120} height={970} draggable={false} fetchPriority="high"
                onError={() => setFailed(current => ({ ...current, [background]: true }))} />
            ) : <div className="real-room-fallback" role="status">{t("场景图片暂不可用，功能按钮仍可使用。")}</div>}
          </div>
        </div>
        <div className="scrapbook-room-light" aria-hidden="true" /><div className="scrapbook-room-stars" aria-hidden="true"><i /><i /><i /></div>
        {galleryCity && <button className="room-walk-window" onClick={() => setWalkOpen(true)} aria-label={t("打开窗户，出去散步")}>
          <WindowFrame city={galleryCity} /><span className="room-window-label">{t("出去逛逛")} ↗</span>
        </button>}
        <button className={"real-room-pet" + (species === "cat" ? " has-cat-animation" : "")}
          aria-label={t("摸摸宠物")} onClick={() => { onPet(); companion.pat(); }}>
          <span className="real-room-pet-shadow" aria-hidden="true" />
          <span className="real-room-pet-body">
            {companion.actor}
          </span>
        </button>
        <div className="real-room-bubble" aria-live="polite">
          {feedback ? t(feedback.kind === "tag" ? "我的小名牌收好啦，别忘了带我一起！" : feedback.kind === "file" ? "又收好一份啦，离出发更近一点点。" : feedback.kind === "calendar" ? "日子好像撞在一起啦，帮我看看嘛。" : "都认真检查过啦，和我拍张照吧！") : companion.label}
        </div>
        <RoomFurniture onProfile={onProfile} onCalendar={onTravel} onMaterials={onMaterials} onCheck={onCustoms}
          onPending={onPending} records={progress.count} chip={progress.chip} pending={progress.pending} feedback={feedback} />
      </div>
      <div className="scrapbook-room-moments"><div><span className="scrapbook-room-time day">☀</span><span className="scrapbook-room-time night">☾</span><span>{t("准备慢慢来，陪伴一直在")}</span></div>
        {<button className="cat-sound-toggle" aria-label={t(species === "cat" ? "猫咪声音" : "狗狗声音")} aria-pressed={companion.sound} onClick={() => void companion.toggleSound()}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4Z" />{companion.sound ? <path d="M17 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14" /> : <path d="m17 9 5 6m0-6-5 6" />}</svg>
          {t(companion.sound ? "声音开" : "声音关")}</button>}
        <button className="scrapbook-camera-button" disabled={takingPhoto} onClick={takePhoto}><TravelSticker kind="camera" />{t(takingPhoto ? "正在留影…" : "拍张小屋合照")}</button></div>
      {companion.soundError && <p className="cat-life-caption" role="status">{t(companion.soundError)}</p>}
      {photoMessage && <p className="scrapbook-photo-message" role="status">{t(photoMessage)}</p>}
      <details className="prep-companion-details"><summary>{t("陪伴与外观")}<span>{t("换外观，或陪它待一会儿")}</span></summary>
        <button className="room-album-button" onClick={() => setAlbumOpen(true)}><JourneyIcon name="book" />{t("旅行相册")}<span>{albumCount ? `${albumCount} ${t("张一起走过的回忆")}` : t("第一张回忆，等你来拍")} ↗</span></button>
        {<div className="city-room-companion" aria-label={t("宠物互动")}>{companion.controls}</div>}
        {species === "dog" && <DogAppearancePicker value={dogAppearance} onChange={onDogAppearanceChange} />}
        <button className="j-text-button prep-daily-cabinet" onClick={onCabinet}>{t("打开日常档案柜")} ↗</button>
      </details>
      {walkOpen && galleryCity && <CityWalk key={`${journey?.id}-${galleryCity}`} initialCity={galleryCity} journeyId={journey?.id} journeyStage={journey?.currentStage} completedStages={journey?.completedStages} species={species} dogAppearance={dogAppearance} petName={petName} onClose={() => setWalkOpen(false)} />}
      {albumOpen && <TravelAlbum onClose={() => setAlbumOpen(false)} />}
    </section>
  );
}

/** 检疫图片只是材料核对页的插画，不代表实际检疫结果或隔离安排。 */
export function CheckRoom({ species, mood, dogAppearance }: { species: "cat" | "dog"; mood: Mood; dogAppearance: DogAppearanceId }) {
  const { t } = useTC();
  const [failed, setFailed] = useState(false);
  return (
    <div className="check-room" data-mood={mood}>
      {!failed && <img className="check-room-background" src={asset("room-quarantine.webp")}
        alt={t("有体重秤、检疫柜台和宠物航空箱的蓝色检查室插画")}
        width={1120} height={970} draggable={false} onError={() => setFailed(true)} />}
      <span className="check-room-label"><JourneyIcon name="customs" size={16} />{t("出发检查室")}</span>
      <div className="check-room-pet"><PetFigure species={species} mood={mood} dogAppearance={dogAppearance} /></div>
    </div>
  );
}

