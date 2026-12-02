import { useState } from "react";
import type { ReactNode } from "react";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";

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
  species,
  mood,
  bubble,
  happy,
  onPet,
  onCabinet,
  onTravel,
  onCustoms,
}: {
  species: "cat" | "dog";
  mood: "idle" | "checking" | "pass" | "alert";
  bubble: ReactNode;
  happy: boolean;
  onPet: () => void;
  onCabinet: () => void;
  onTravel: () => void;
  onCustoms: () => void;
}) {
  const { t } = useTC();
  const [room, setRoom] = useState<RoomId>(readRoom);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [saveError, setSaveError] = useState(false);
  const background = asset(
    room === "warm" ? "room-warm.webp" : "room-spring.webp",
  );
  // 换房间保持同一旅伴；三花猫作为后续独立外观选择候选，不随背景偷换。
  const cat = asset("cat-black.webp");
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
        <div className="real-room-bubble" aria-live="polite">
          {bubble}
        </div>
        <button
          className="real-room-pet"
          aria-label={t("摸摸宠物")}
          onClick={onPet}
        >
          {species === "cat" && !failed[cat] ? (
            <img
              src={cat}
              alt={t("戴蓝围巾的黑猫")}
              onError={() =>
                setFailed((current) => ({ ...current, [cat]: true }))
              }
              draggable={false}
            />
          ) : (
            <PetFigure species={species} mood={mood} />
          )}
        </button>
        <nav className="real-room-hotspots" aria-label={t("小屋功能")}>
          <button className="real-room-hotspot archive" onClick={onCabinet}>
            <JourneyIcon name="pet" size={22} />
            <strong>{t("它的档案")}</strong>
            <span className="sr-only">{t("日常照护，有迹可循")}</span>
          </button>
          <button className="real-room-hotspot travel" onClick={onTravel}>
            <JourneyIcon name="travel" size={22} />
            <strong>{t("准备旅行")}</strong>
            <span className="sr-only">{t("看看这趟能不能走")}</span>
          </button>
          <button className="real-room-hotspot customs" onClick={onCustoms}>
            <JourneyIcon name="customs" size={22} />
            <strong>{t("出发检查")}</strong>
            <span className="sr-only">{t("把材料一件件装好")}</span>
          </button>
        </nav>
        <span className="real-room-pet-label">
          {t(happy ? "收到你的摸摸啦！" : "点一下，和它打个招呼")}
        </span>
      </div>
      <p className="real-room-caption">
        {t("场景随心换，旅行档案和准备进度都会保留。")}
      </p>
    </section>
  );
}
