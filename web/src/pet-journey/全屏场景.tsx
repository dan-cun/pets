import { useEffect, useId, useState, type ReactNode } from "react";
import type { RouteId } from "@baybridge/shared";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure, type JourneyIconName } from "./场景插画";
import { Drawer } from "../components/shared/Drawer";
import { useCatCompanion } from "./猫咪互动";
import { useDogCompanion } from "./狗狗互动";
import { DOG_APPEARANCES, DOG_APPEARANCE_KEY, dogArtwork, readDogAppearance } from "./狗狗外观";
import { CAT_NAMES, type CatSkinId } from "./猫咪外观";
import { workspaceLocalStorage } from "../lib/游客空间";

import { CityWalk } from "./城市散步";
import { FamilyAlbumFrame, GalleryWindow } from "./窗外画廊";
import type { JourneyStage } from "@baybridge/shared";
import { galleryDestination, type GalleryCity } from "./画廊准入";
import "./全屏场景.css";
import "./场景互动.css";

export type SceneStage = "profile" | "health" | "documents" | "departure" | "exit" | "entry" | "quarantine";
export type SceneAction = "profile" | "calendar" | "materials" | "pending" | "chat" | "map" | "album" | "next";

interface FullscreenSceneProps {
  stage: SceneStage;
  routeId: RouteId;
  name: string;
  species: "cat" | "dog";
  bubble: string;
  completed: boolean;
  onAction: (action: SceneAction) => void;
  nextLabel: string;
  nextDisabled: boolean;
  busy?: boolean;
  interactive?: boolean;
  routeBadge?: ReactNode;
  headerActions?: ReactNode;
  children?: ReactNode;
  journeyId?: string;
  journeyStage?: JourneyStage;
  completedStages?: JourneyStage[];
  galleryCity: GalleryCity | null;
}

const STAGES: Record<SceneStage, { title: string; place: string; number: number; icon: JourneyIconName }> = {
  profile: { title: "建立行程", place: "家中", number: 1, icon: "home" },
  health: { title: "健康准备", place: "宠物医院", number: 2, icon: "pet" },
  documents: { title: "办理手续", place: "办证窗口", number: 3, icon: "book" },
  departure: { title: "出发准备", place: "出发小屋", number: 4, icon: "travel" },
  exit: { title: "出境办理", place: "出境口岸", number: 5, icon: "customs" },
  entry: { title: "入境办理", place: "入境口岸", number: 6, icon: "customs" },
  quarantine: { title: "检疫／隔离观察", place: "检疫观察场所", number: 7, icon: "check" },
};

/** 口岸类阶段用 assets/scenes 下的正式场景图；桌面取横版、手机取竖版（竖版是重新排版，不是拉伸）。 */
const SCENE_ART: Partial<Record<SceneStage, { wide: string; tall: string; focus: string }>> = {
  documents: { wide: "scene-procedures-wide.webp", tall: "scene-procedures-tall.webp", focus: "mid-left" },
  exit: { wide: "scene-exit-wide.webp", tall: "scene-exit-tall.webp", focus: "center" },
  entry: { wide: "scene-arrival-wide.webp", tall: "scene-arrival-tall.webp", focus: "mid-right" },
};

const ROUTE_PLACES: Record<RouteId, readonly [string, string]> = {
  "mainland-hk": ["内地", "香港"],
  "mainland-macau": ["内地", "澳门"],
  "hk-mainland": ["香港", "内地"],
  "macau-mainland": ["澳门", "内地"],
};

const OBJECTS: ReadonlyArray<{ action: SceneAction; label: string; detail: string; icon: JourneyIconName }> = [
  { action: "profile", label: "档案", detail: "打开宠物和旅行档案", icon: "pet" },
  { action: "calendar", label: "日程", detail: "查看办理日程与当前任务", icon: "edit" },
  { action: "materials", label: "材料", detail: "打开材料行李箱", icon: "travel" },
  { action: "pending", label: "待核", detail: "查看待核事项和联系方式", icon: "book" },
  { action: "album", label: "画册", detail: "上传照片，打开旅途画册", icon: "share" },
  { action: "chat", label: "聊聊", detail: "聊聊出行准备", icon: "chat" },
];

/** 只负责场景与入口呈现；实际闸门、旅程和相册权限由上层及服务端负责。 */
export function FullscreenScene({
  stage, routeId, name, species, bubble, completed, onAction, nextLabel, nextDisabled, busy = false, interactive = true, routeBadge, headerActions, children, journeyId, journeyStage, completedStages, galleryCity,
}: FullscreenSceneProps) {
  const { t } = useTC();
  const titleId = useId();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [interactionFeedback, setInteractionFeedback] = useState(false);
  const [dogSaveError, setDogSaveError] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const [windowOpening, setWindowOpening] = useState(false);
  useEffect(() => { if (!interactive) { setAppearanceOpen(false); setWalkOpen(false); } }, [interactive]);
  useEffect(() => { setWalkOpen(false); setWindowOpening(false); }, [stage, journeyId, routeId, galleryCity]);
  useEffect(() => { setInteractionFeedback(false); }, [stage, species]);
  const [dogAppearance, setDogAppearance] = useState(readDogAppearance);
  const enabled = interactive && !busy && !appearanceOpen && !walkOpen && !windowOpening;
  const cat = useCatCompanion(enabled && species === "cat");
  const dog = useDogCompanion(enabled && species === "dog", dogAppearance);
  const companion = species === "cat" ? cat : dog;
  function chooseDogAppearance(value: typeof dogAppearance) {
    setDogAppearance(value);
    try { workspaceLocalStorage.setItem(DOG_APPEARANCE_KEY, value); setDogSaveError(false); }
    catch { setDogSaveError(true); }
  }
  const current = STAGES[stage];
  const [origin, destination] = ROUTE_PLACES[routeId];
  const atDestination = stage === "entry" || stage === "quarantine" || completed;
  const place = `${atDestination ? destination : origin} · ${current.place}`;
  const roomFile = stage === "profile" ? "room-warm-floor.webp"
    : stage === "departure" ? "room-spring-floor.webp"
    : stage === "health" || stage === "quarantine" ? "room-quarantine.webp" : null;
  const sceneArt = SCENE_ART[stage];
  const background = roomFile
    ? `${import.meta.env.BASE_URL}assets/rooms/${roomFile}`
    : sceneArt ? `${import.meta.env.BASE_URL}assets/scenes/${sceneArt.wide}` : null;
  const backgroundFailed = Boolean(background && failedImages[background]);
  const placeholder = !background || backgroundFailed;
  const destinationCity = galleryDestination(routeId);
  const canVisitGallery = Boolean(journeyId && galleryCity && galleryCity === destinationCity);
  const houseWindow = backgroundFailed ? undefined : stage === "profile" ? "warm" : stage === "departure" ? "spring" : undefined;
  const galleryEntry = destinationCity && <GalleryWindow key={`${journeyId}-${destinationCity}-${canVisitGallery}`} room={houseWindow}
    city={destinationCity} unlocked={canVisitGallery} disabled={!interactive || busy || appearanceOpen || walkOpen}
    onOpeningChange={setWindowOpening} onOpen={() => { if (canVisitGallery && interactive && !busy && !appearanceOpen) setWalkOpen(true); }} />;
  const artworkNote = backgroundFailed ? "场景图片暂不可用 · 功能仍可使用"
    : sceneArt ? "场景示意 · 非实景"
    : stage === "health" ? "医院示意 · 专属场景待补"
    : stage === "quarantine" ? "检疫场景示意 · 以实际接收场所为准"
    : placeholder ? "场景占位 · 待补素材" : null;

  return <section className="fsj-scene" data-stage={stage} data-completed={completed} aria-labelledby={titleId} aria-busy={busy}>
    <div className="fsj-backdrop" aria-hidden="true">
      {background && !backgroundFailed && (sceneArt ? (
        <picture className="fsj-picture">
          <source media="(max-width: 899px)" srcSet={`${import.meta.env.BASE_URL}assets/scenes/${sceneArt.tall}`} />
          <img className="fsj-background" data-focus={sceneArt.focus} src={background} alt="" draggable={false}
            onError={() => setFailedImages(value => ({ ...value, [background]: true }))} />
        </picture>
      ) : (
        <img className="fsj-background" src={background} alt="" draggable={false}
          onError={() => setFailedImages(value => ({ ...value, [background]: true }))} />
      ))}
      {placeholder && <div className="fsj-placeholder" />}
      <div className="fsj-scene-shade" />
    </div>

    {houseWindow && galleryEntry}

    {(stage === "profile" || stage === "departure") && !backgroundFailed && <FamilyAlbumFrame room={stage === "profile" ? "warm" : "spring"}
      disabled={!enabled} onOpen={() => onAction("album")} />}

    <header className="fsj-header">
      <div className="fsj-header-context">
      <div className="fsj-place-tag"><span className="fsj-place-mark" aria-hidden="true"><JourneyIcon name={current.icon} size={22} /></span>
        <div><span className="fsj-eyebrow">{t(completed ? "这一程，认真走过" : "陪你走好每一步")}</span>
          <h1 id={titleId}>{t(completed ? "旅途愉快" : current.title)}</h1><p>{t(place)}</p></div>
      </div>
      {routeBadge && <div className="fsj-route-badge">{routeBadge}</div>}
      </div>
      <div className="fsj-header-tools">
      {headerActions && <div className="fsj-header-actions">{headerActions}</div>}
      <button type="button" className="fsj-map-button" onClick={() => onAction("map")} aria-label={t("查看全程路线与阶段要求")}>
        <JourneyIcon name="travel" size={19} /><span>{t("路线")}</span><small>{String(current.number).padStart(2, "0")} / 07</small>
      </button>
      </div>
    </header>

    {children && <div className="fsj-extra">{children}</div>}

    <div className="fsj-world">
      {artworkNote && <p className={"fsj-artwork-note" + (placeholder ? " is-placeholder" : "")}>
        {placeholder && <JourneyIcon name={current.icon} size={24} />}<span>{t(artworkNote)}</span>
        {placeholder && <strong>{t(place)}</strong>}
      </p>}

      <nav className="fsj-objects" aria-label={t("当前场景功能")}>
        {OBJECTS.map(object => <button type="button" key={object.action}
          className={`fsj-object fsj-object-${object.action}`} onClick={() => onAction(object.action)} aria-label={t(object.detail)}>
          <span className="fsj-object-art"><JourneyIcon name={object.icon} size={30} /></span>
          <span className="fsj-object-caption">{t(object.label)}</span>
        </button>)}
      </nav>

      <div className="fsj-companion-area">
        <div className="fsj-speech" role="status">{completed && <strong className="fsj-finish-inline"><JourneyIcon name="spark" size={23} />{t("旅途愉快")}</strong>}<p>{t(interactionFeedback ? companion.label : completed ? "终于可以安心在一起了。接下来，去创造新的回忆吧。" : bubble)}</p></div>
        <button type="button" className="fsj-companion fsj-pet-button" aria-label={t("摸摸") + name} disabled={!enabled} onClick={() => { setInteractionFeedback(true); companion.pat(); }}>
          {(stage === "profile" || stage === "departure") && <img className="fsj-pet-rug" src={`${import.meta.env.BASE_URL}assets/rooms/rug-${stage === "profile" ? "warm" : "spring"}.webp`} alt="" aria-hidden="true" draggable={false} />}
          <span className="fsj-pet-shadow" aria-hidden="true" />
          {enabled ? companion.actor : <PetFigure species={species} mood={completed ? "pass" : busy ? "checking" : "idle"} dogAppearance={dogAppearance} />}
        </button>
        <span className="fsj-pet-name">{name}</span>
      </div>

    </div>

    <div className="fsj-pet-controls">
      <div className="fsj-pet-control-row">
        <div className="fsj-pet-actions" role="group" aria-label={t(species === "cat" ? "猫咪互动" : "狗狗互动")}>
          {([{ action: "idle", label: "待机", icon: "home" }, { action: "eat", label: "喂食", icon: "food" }, { action: "play", label: "陪玩", icon: "spark" }] as const).map(item => <button type="button" key={item.action} disabled={!enabled} aria-pressed={companion.action === item.action}
            onClick={() => { setInteractionFeedback(true); companion.startAction(item.action); }}><JourneyIcon name={item.icon} size={18} /><span>{t(item.label)}</span></button>)}
        </div>
        <button type="button" className="fsj-pet-utility" aria-label={t("更换宠物外观")} title={t("更换宠物外观")} aria-haspopup="dialog" aria-expanded={appearanceOpen} disabled={!enabled} onClick={() => setAppearanceOpen(true)}><JourneyIcon name="pet" size={19} /></button>

      </div>
      {!houseWindow && galleryEntry}
      {((species === "cat" && cat.animationNotice) || companion.soundError) && <p className="fsj-control-feedback" role="status">{t(companion.soundError || cat.animationNotice)}</p>}
    </div>

    <footer className="fsj-footer">
      <p>{t(completed ? "把沿途的照片，慢慢翻给彼此看。" : "一步一步准备好，再一起去下一站。")}</p>
      <button type="button" className="fsj-next" onClick={() => onAction(completed ? "album" : "next")}
        disabled={!completed && (nextDisabled || busy)}>
        <JourneyIcon name={completed ? "book" : "customs"} size={22} />
        <span>{t(completed ? "展开旅途画册" : busy ? "正在确认…" : nextLabel)}</span>
        <JourneyIcon name="arrow" size={19} />
      </button>
    </footer>
    {appearanceOpen && interactive && <Drawer open title={t("小旅伴外观")} onClose={() => setAppearanceOpen(false)}>
      <div className="fsj-appearance-panel">
        <div className="fsj-appearance-options" role="group" aria-label={t(species === "cat" ? "选择猫外观" : "选择狗狗外观")}>
          {species === "cat" ? (Object.keys(CAT_NAMES) as CatSkinId[]).map(value => <button type="button" key={value} aria-pressed={cat.skin === value} onClick={() => cat.chooseAppearance(value)}>
            <img src={`${import.meta.env.BASE_URL}assets/cats/${value}/portrait.webp`} alt="" loading="lazy" /><span>{t(CAT_NAMES[value])}</span></button>)
            : DOG_APPEARANCES.map(value => <button type="button" key={value.id} aria-pressed={dogAppearance === value.id} onClick={() => chooseDogAppearance(value.id)}><img src={dogArtwork(value.id, "idle").source} alt="" loading="lazy" /><span>{t(value.name)}</span></button>)}
        </div>
        {(species === "cat" ? cat.appearanceSaveError : dogSaveError) && <p role="status">{t("浏览器暂时无法保存外观，本次选择仍然有效。")}</p>}
        <p>{t("外观只影响形象；待机、喂食和陪玩可直接在主场景操作。互动不改变旅程、健康或物资记录。")}</p>

      </div>
    </Drawer>}
    {walkOpen && canVisitGallery && galleryCity && interactive && <CityWalk key={`${journeyId}-${galleryCity}`} initialCity={galleryCity}
      houseWindow={houseWindow}
      species={species} dogAppearance={dogAppearance} petName={name} journeyId={journeyId} journeyStage={journeyStage ?? stage} completedStages={completedStages} journeyFinished={completed}
      onClose={() => setWalkOpen(false)} />}
  </section>;
}
