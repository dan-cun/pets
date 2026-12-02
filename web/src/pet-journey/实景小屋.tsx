import { useState } from "react";
import type { ReactNode } from "react";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";
import { useCatCompanion } from "./猫咪互动";

type RoomId = "warm" | "spring";
const asset = (file: string) =>
  `${import.meta.env.BASE_URL}assets/rooms/${file}`;
export const ROOM_STORAGE_KEY = "bb.pet.room.v1";
function readRoom(): RoomId {
  try {
    return localStorage.getItem(ROOM_STORAGE_KEY) === "spring"
      ? "spring"
      : "warm";
  } catch {
    return "warm";
  }
}

export function RealRoom({
  route,
  species,
  mood,
  bubble,
  happy,
  onPet,
  onCabinet,
  onTravel,
  onCustoms,
  onRoute,
}: {
  route: string;
  species: "cat" | "dog";
  mood: "idle" | "checking" | "pass" | "alert";
  bubble: ReactNode;
  happy: boolean;
  onPet: () => void;
  onCabinet: () => void;
  onTravel: () => void;
  onCustoms: () => void;
  onRoute: () => void;
}) {
  const { t } = useTC();
  const [room, setRoom] = useState<RoomId>(readRoom);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [saveError, setSaveError] = useState(false);
  const companion = useCatCompanion(species === "cat");
  const background = asset(
    room === "warm" ? "room-warm.webp" : "room-spring.webp",
  );
  function choose(next: RoomId) {
    setRoom(next);
    setFailed({});
    try {
      localStorage.setItem(ROOM_STORAGE_KEY, next);
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }
  return (
    <section className="real-room-section" aria-label={t("我的场景小屋")}>
      <div className="real-room-toolbar">
        <span>
          <JourneyIcon name="home" size={17} />
          {t("今天，住在哪间小屋？")}
        </span>
        <div
          className="real-room-switch"
          role="group"
          aria-label={t("小屋场景")}
        >
          <button aria-pressed={room === "warm"} onClick={() => choose("warm")}>
            {t("暖黄喵屋")}
          </button>
          <button
            aria-pressed={room === "spring"}
            onClick={() => choose("spring")}
          >
            {t("春日喵屋")}
          </button>
        </div>
      </div>
      {saveError && (
        <p className="journey-caption" role="status">
          {t("当前浏览器无法保存场景选择，本次切换仍然有效。")}
        </p>
      )}
      <div className={`real-room ${room}`} data-scene={room} data-mood={mood}>
        <div className="real-room-panorama">
        <div className="real-room-world">
        {!failed[background] ? (
          <img
            className="real-room-bg"
            key={background}
            src={background}
            alt={t(
              room === "warm"
                ? "有帐篷、窗户、柜子与圆地毯的暖黄房间"
                : "有沙发、猫抓架与绿色地毯的春日房间",
            )}
            width={1120}
            height={970}
            onError={() =>
              setFailed((current) => ({ ...current, [background]: true }))
            }
            fetchPriority="high"
          />
        ) : (
          <div className="real-room-fallback" role="status">
            {t("场景图片暂不可用，功能按钮仍可使用。")}
          </div>
        )}
        </div>
        </div>
        <button
          className={`real-room-pet${species === "cat" ? " has-cat-animation" : ""}`}
          aria-label={t("摸摸宠物")}
          onClick={onPet}
        >
          {species === "cat" ? companion.actor : (
            <PetFigure species={species} mood={mood} />
          )}
        </button>
        <div className="real-room-bubble" aria-live="polite">
          {happy ? t("收到你的摸摸啦！") : species === "cat" ? companion.label : t("点一下，和它打个招呼")}
        </div>
        <button className="real-room-route" onClick={onRoute}>
          <JourneyIcon name="travel" size={18} />
          <span>{route}</span>
          <span className="real-room-route-hint">{t("路线")}</span>
        </button>
        <div className="real-room-status" aria-live="polite">
          <span className="real-room-status-mark" />
          {bubble}
        </div>
        <nav className="real-room-hotspots" aria-label={t("小屋功能")}>
          <button className="real-room-hotspot archive" onClick={onCabinet} title={t("打开宠物档案")}>
            <JourneyIcon name="pet" size={21} />
            <span>{t("档案")}</span>
          </button>
          <button className="real-room-hotspot travel" onClick={onTravel} title={t("准备宠物旅行")}>
            <JourneyIcon name="travel" size={21} />
            <span>{t("旅行")}</span>
          </button>
          <button className="real-room-hotspot customs" onClick={onCustoms} title={t("检查出发材料")}>
            <JourneyIcon name="customs" size={21} />
            <span>{t("检查")}</span>
          </button>
        </nav>
      <div className="real-room-pet-actions" aria-label={t("宠物互动")}>{companion.controls}</div>
      <span className="real-room-scroll-hint">{t("小屋里的准备，都会陪你去下一站。")}</span>
      </div>
    </section>
  );
}
