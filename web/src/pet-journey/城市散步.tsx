import { workspaceLocalStorage } from "../lib/游客空间";
import { useEffect, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import { useTC } from "../lib/tc";
import { JourneyIcon } from "./场景插画";
import { CAT_NAMES, useCatAppearance } from "./猫咪外观";
import { DOG_APPEARANCES, type DogAppearanceId } from "./狗狗外观";
import { TravelAlbum, TravelDialog, saveTravelMoment } from "./旅行相册";
import { TurningPet } from "./散步步态";
import { JourneyPhotoSchema, type JourneyStage } from "@baybridge/shared";
import { authRequest } from "../lib/api";
import { ServerAlbum } from "./服务端画册";
import { HouseWindowArt, type HouseWindow } from "./窗外画廊";
import "./城市散步.css";

type WalkCity = "macau" | "hk";
const cityNames = { macau: "澳门", hk: "香港" };
const source = (file: string) => import.meta.env.BASE_URL + "assets/walk/" + file;
const WIDTH = 2400;
const STOPS = [
  { id: "flowers", x: 300, name: "花香小角落", action: "闻闻花香", line: "这里有花香耶，陪我闻一闻。", note: "停一下，发现路边的小美好。", gift: "小花贴纸", symbol: "✿" },
  { id: "bench", x: 720, name: "树荫休息站", action: "一起歇歇", line: "坐一会儿嘛，有你陪着真好。", note: "散步不用赶路，休息也是旅行的一部分。", gift: "树荫书签", symbol: "☀" },
  { id: "friend", x: 1150, name: "街角新朋友", action: "打个招呼", line: "你好呀！你也在等主人一起散步吗？", note: "小伙伴说：我最喜欢傍晚的风，下次还在这里见！", gift: "朋友爪印", symbol: "♡" },
  { id: "cafe", x: 1600, name: "慢慢咖啡店", action: "看看门口告示", line: "我们先看看这里欢不欢迎毛孩子。", note: "情景演练：到店前询问宠物可进入区域、牵引和清洁要求。店铺为虚构场景，携宠条件待确认。", gift: "咖啡杯贴纸", symbol: "☕" },
  { id: "postcard", x: 2080, name: "城市留影处", action: "收下城市明信片", line: "就站在这里吧，帮我拍张照片！", note: "拍下此刻的街景，收进我们的旅行相册。", gift: "城市明信片", symbol: "◇" },
] as const;
type Stop = typeof STOPS[number];
function readKeepsakes(city: WalkCity): string[] {
  try { const value: unknown = JSON.parse(workspaceLocalStorage.getItem("bb.walk.keepsakes." + city) || "[]"); return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && STOPS.some(stop => stop.id === id)) : []; }
  catch { return []; }
}

export function WindowFrame({ opening = false, city = "macau" }: { opening?: boolean; city?: WalkCity }) {
  const room = import.meta.env.BASE_URL + "assets/rooms/room-" + city + ".webp";
  const frame = city === "macau" ? "0 35 205 510" : "470 76 318 318";
  const pane = "486 92 286 286";
  const original = (viewBox: string) => <svg viewBox={viewBox} preserveAspectRatio="none"><image href={room} width="1120" height="970" /></svg>;
  const leaf = () => city === "macau" ? <img src={import.meta.env.BASE_URL + "assets/rooms/room-macau-window-leaves.webp"} alt="" /> : original(pane);
  return <span className="walk-window-art" data-opening={opening} data-city={city} aria-hidden="true">
    <span className="walk-window-original">{original(frame)}</span>
    <span className="walk-window-aperture">
      <span className="walk-window-view" style={{ backgroundImage: `url(${source("street-" + city + "-loop.webp")})` }} />
      {city === "macau" ? <span className="walk-window-shutter shutter-right shutter-single">{leaf()}</span> : <><span className="walk-window-shutter shutter-left">{leaf()}</span><span className="walk-window-shutter shutter-right">{leaf()}</span></>}
    </span>
    {city === "macau" && <img className="walk-window-railing" src={import.meta.env.BASE_URL + "assets/rooms/room-macau-window-railing.webp"} alt="" />}
  </span>;
}
function StreetObject({ kind }: { kind: Stop["id"] }) {
  return <svg viewBox="0 0 120 130" aria-hidden="true" fill="none" stroke="#70553d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    {kind === "flowers" && <><path d="M27 83h67l-8 35H35Z" fill="#cc9974" /><path d="M45 83V45m31 38V32m-14 51V56" stroke="#7d9873" strokeWidth="5" />{[[45,42],[76,29],[61,58]].map(([x,y]) => <g key={x}><circle cx={x} cy={y} r="14" fill="#ebbaa0" /><circle cx={x} cy={y} r="5" fill="#f6d28b" /></g>)}<path d="M44 72q-25-22-21-7 4 14 21 7m31-17q25-23 22-5-7 13-22 5" fill="#95ac7e" /></>}
    {kind === "bench" && <><path d="M15 65h90v16H15Zm0-24h90v16H15Z" fill="#c49367" /><path d="M10 91h100v12H10Z" fill="#d5ac7a" /><path d="M22 103v19m76-19v19M22 42v50m76-50v50" stroke="#6c7e63" strokeWidth="6" /><ellipse cx="100" cy="118" rx="12" ry="5" fill="#b7d4d0" /></>}
    {kind === "friend" && <><path d="m38 57-8-27 25 18m29 10 8-28-26 19" fill="#d6ae82" /><ellipse cx="60" cy="96" rx="29" ry="27" fill="#e4c6a0" /><ellipse cx="60" cy="62" rx="33" ry="28" fill="#e4c6a0" /><circle cx="48" cy="61" r="3" fill="#5c4433" /><circle cx="73" cy="61" r="3" fill="#5c4433" /><path d="m56 71 5 4 5-4m-5 4v5m-16 34v10m30-10v10" /><path d="M39 88q24 10 44 0" stroke="#a5b798" strokeWidth="8" /></>}
    {kind === "cafe" && <><path d="m29 22-12 101m74-101 12 101" strokeWidth="6" /><path d="M28 25h64l8 82H20Z" fill="#6d8a75" /><path d="M47 50h25v15q-12 15-25 0Zm25 3q20-1 10 13H72M43 82h35" stroke="#f7e7c4" /><path d="M55 43q-5-9 0-13m11 13q-5-9 0-13" stroke="#f7e7c4" /></>}
    {kind === "postcard" && <><path d="M60 26v97" stroke="#a2805d" strokeWidth="8" /><path d="M14 32h78l19 18-19 17H14Z" fill="#f1d39d" /><path d="M25 45h53m-53 10h35" /><rect x="29" y="78" width="64" height="37" rx="4" fill="#fffae9" /><path d="M70 80v32m-34-13 10-12 15 18M79 87h7m-7 8h7" stroke="#a5af86" /></>}
  </svg>;
}

export function CityWalk({ initialCity, species, dogAppearance, petName, onClose, journeyId, journeyStage = "profile", completedStages = [], journeyFinished = false, houseWindow }: { initialCity: WalkCity; species: "cat" | "dog"; dogAppearance: DogAppearanceId; petName: string; onClose: () => void; journeyId?: string; journeyStage?: JourneyStage; completedStages?: JourneyStage[]; journeyFinished?: boolean; houseWindow?: HouseWindow }) {
  const { t } = useTC();
  const skin = useCatAppearance();
  const [city, setCity] = useState(initialCity);
  const [opening, setOpening] = useState(true);
  const streetContent = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [position, setPosition] = useState(110);
  const current = useRef(110);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const turnClock = useRef(paused ? 1 : 0);
  const [pose, setPose] = useState({ turn: paused ? 1 : 0, settle: paused ? 1 : 0 });
  const [moving, setMoving] = useState(false);
  const alive = useRef(true);
  const takingRef = useRef(false);
  const photoRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; photoRequest.current?.abort(); };
  }, []);
  const [active, setActive] = useState<Stop | null>(null);
  const [keepsakes, setKeepsakes] = useState(() => readKeepsakes(initialCity));
  const [bag, setBag] = useState(false);
  const [album, setAlbum] = useState(false);
  const [taking, setTaking] = useState(false);
  const [message, setMessage] = useState("");
  const [line, setLine] = useState("窗外的风刚刚好，一起出去走走吧。");
  const [imageError, setImageError] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const [viewWidth, setViewWidth] = useState(600);
  const [gesture, setGesture] = useState<"pet" | "rest" | null>(null);
  const gestureTimer = useRef<number | undefined>(undefined);
  const motionState = useRef({ opening, paused, album, taking, imageError, reduced });
  motionState.current = { opening, paused, album, taking, imageError, reduced };
  const anchor = Math.min(viewWidth * .36, 260);
  const nearby = STOPS.find(stop => Math.min(((stop.x - position) % WIDTH + WIDTH) % WIDTH, ((position - stop.x) % WIDTH + WIDTH) % WIDTH) < 90);
  useEffect(() => { const view = viewport.current; if (!view) return; const observer = new ResizeObserver(() => setViewWidth(view.clientWidth)); observer.observe(view); return () => observer.disconnect(); }, []);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { setReduced(query.matches); if (query.matches) setPaused(true); };
    query.addEventListener("change", update); return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!opening) return;
    const timer = window.setTimeout(() => {
      setOpening(false);
    }, reduced ? 0 : 2100);
    return () => clearTimeout(timer);
  }, [reduced, opening]);
  useEffect(() => {
    let frame = 0; let last = 0;
    const step = (time: number) => {
      const elapsed = last ? Math.min((time - last) / 1000, .04) : 0; last = time;
      const state = motionState.current;
      // 停止前进后先收脚，再从侧身经过中间角度转向用户；返回时反向播放。
      // 相册、拍照、悬停不改变朝向，只有显式暂停/继续触发转身。
      const suspended = document.hidden || state.opening || state.album || state.taking || state.imageError;
      if (!suspended) {
        const next = Math.max(0, Math.min(1, turnClock.current + (state.paused ? 1 : -1) * elapsed / (state.reduced ? .12 : state.paused ? 1.1 : .9)));
        if (next !== turnClock.current) {
          turnClock.current = next;
          const smooth = (x: number) => { const value = Math.max(0, Math.min(1, x)); return value * value * (3 - 2 * value); };
          setPose({ settle: smooth(next / .24), turn: smooth((next - .22) / .78) });
        }
      }
      // 悬停、摸摸、路边互动和背包都不改变行走状态。
      const blocked = suspended || state.paused || turnClock.current > 0;
      if (!blocked) {
        current.current += elapsed * 26;
        setPosition(current.current); setMoving(true);
      } else setMoving(false);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); clearTimeout(gestureTimer.current); };
  }, []);
  function go(x: number) {
    // 指向沿途发现；宠物保持自己的前进节奏，不瞬移、不掉头。
    const stop = STOPS.find(item => item.x === x);
    setActive(null); setGesture(null); setBag(false);
    if (stop) setLine("我们继续走，前面会遇到" + stop.name + "。");
  }
  function interact(stop: Stop) {
    setActive(stop); setBag(false); setLine(stop.line);
    if (!keepsakes.includes(stop.id)) {
      const updated = [...keepsakes, stop.id]; setKeepsakes(updated);
      try { workspaceLocalStorage.setItem("bb.walk.keepsakes." + city, JSON.stringify(updated)); }
      catch { setMessage("这次的贴纸暂未保存，当前散步仍可继续。"); }
    }
  }
  async function photograph() {
    if (!viewport.current || takingRef.current) return;
    takingRef.current = true;
    setMoving(false); setTaking(true); setMessage("");
    try {
      await Promise.all(Array.from(viewport.current.querySelectorAll("img")).map(image => image.decode()));
      const view = viewport.current;
      // 导出当前视口的位置；DOM 克隆不会保留元素的 scrollLeft。
      const photo = await toBlob(view.firstElementChild as HTMLElement, {
        width: view.clientWidth, height: view.clientHeight, pixelRatio: 1.5, skipFonts: true,
        filter: node => !(node instanceof HTMLElement && node.dataset.photoExclude === "true"),
      });
      if (!photo) throw new Error("照片没有生成，请再拍一次。");
      if (!alive.current) return;
      const place = cityNames[city] + " · " + (nearby?.name || "街头漫步");
      if (journeyId) {
        const controller = new AbortController(); photoRequest.current = controller;
        const body = new FormData();
        body.set("file", new File([photo], "city-walk.png", { type: "image/png" }));
        body.set("stage", journeyStage);
        body.set("caption", `插画漫游 · ${place} · ${petName}的散步时光`);
        const response = await authRequest<{ photo: unknown }>(`/api/pet/journeys/${journeyId}/photos`, { method: "POST", body, signal: controller.signal });
        const saved = JourneyPhotoSchema.parse(response.photo);
        if (saved.journeyId !== journeyId || saved.stage !== journeyStage) throw new Error("照片保存结果不一致，请打开画册确认。");
      } else {
        await saveTravelMoment(photo, place, petName + "的散步时光");
      }
      if (alive.current) setMessage(journeyId ? "这一刻已收进当前旅程画册。" : "这一刻已收进旅行相册。");
    } catch (reason) { if (alive.current) setMessage(reason instanceof Error ? reason.message : "没拍好，请再试一次。"); }
    finally { photoRequest.current = null; takingRef.current = false; if (alive.current) setTaking(false); }
  }
  function pet() {
    setGesture("pet"); setLine(species === "cat" ? "喵，外面真好玩，再陪我一会儿嘛。" : "汪！最喜欢和你一起出门啦。");
    clearTimeout(gestureTimer.current); gestureTimer.current = window.setTimeout(() => setGesture(null), 2200);
  }
  function togglePause() {
    setPaused(value => !value);
    setLine(paused ? (species === "cat" ? "喵，转回去啦，我们接着走。" : "汪，转回去啦，我们继续逛！") : (species === "cat" ? "喵，等我转过来，陪你待一会儿。" : "汪，我转过来陪你啦。"));
  }
  const actor = species === "dog" ? source(dogAppearance + "-walk.webp") : import.meta.env.BASE_URL + "assets/cats/" + skin + "/walk.webp";
  const frontActor = import.meta.env.BASE_URL + "assets/" + (species === "cat" ? "cats/" + skin : "dog-breeds/" + dogAppearance) + "/portrait.webp";
  const petWidth = matchMedia("(max-width: 760px)").matches ? (species === "cat" ? 95 : 105) : (species === "cat" ? 112 : 120);
  const actorName = species === "cat" ? CAT_NAMES[skin] : DOG_APPEARANCES.find(item => item.id === dogAppearance)!.name;
  return <TravelDialog label={t("城市散步")} className="city-walk-dialog" onClose={onClose}>
    <div ref={streetContent} inert={opening}>
    <header className="walk-heading"><div><span className="walk-eyebrow">A LITTLE WALK, A LITTLE WONDER</span><h2>{t(cityNames[city])} · {t("和你慢慢走")}</h2><p>{t("不赶路，也能发现很多美好。")}</p></div><div className="walk-heading-actions"><button onClick={() => setAlbum(true)} aria-label={t("打开旅行相册")}><JourneyIcon name="book" />{t("相册")}</button><button className="walk-icon-button" onClick={onClose} aria-label={t("结束散步回小屋")}><JourneyIcon name="close" /></button></div></header>
    <div className="walk-city-tabs" role="group" aria-label={t("散步城市")}>{(["macau", "hk"] as const).map(id => <button key={id} aria-pressed={id === city} onClick={() => { if (city === id) return; setCity(id); setKeepsakes(readKeepsakes(id)); setActive(null); setBag(false); setImageError(false); setMessage(""); setLine("换条街走走，也有新的风景呀。"); current.current = 110; setPosition(110); setMoving(false); }}>{t(cityNames[id])}</button>)}<span>{t("插画漫游 · 随时回家")}</span></div>
    <div className="walk-layout"><div className="walk-main"><div className="walk-viewport" ref={viewport} role="region" tabIndex={0} aria-label={t("镜头跟随宠物，自动向前循环散步")}>
      <div className="walk-world" data-distance={position.toFixed(1)}>
        <div className="walk-street-background" style={{ backgroundImage: `url(${source("street-" + city + "-loop.webp")})`, backgroundPositionX: -position + "px" }} />
        <img className="walk-preload" src={source("street-" + city + "-loop.webp")} alt="" aria-hidden="true" onError={() => setImageError(true)} />
        <span className="walk-scene-title">{city === "macau" ? "MACAU · 慢慢街" : "HONG KONG · 风铃街"}</span>
        {STOPS.map(stop => <div className={"walk-stop stop-" + stop.id} key={stop.id} style={{ left: ((stop.x - position + WIDTH / 2) % WIDTH + WIDTH) % WIDTH - WIDTH / 2 + anchor }}><StreetObject kind={stop.id} />{nearby?.id === stop.id && <button data-photo-exclude="true" onClick={() => interact(stop)} aria-label={t(stop.action)}>{t(stop.action)} <span>↗</span></button>}</div>)}
        <button className="walk-pet" data-moving={moving} data-species={species} style={{ left: anchor }} onClick={pet} aria-label={t("摸摸散步中的宠物")}>
          <TurningPet species={species} dogAppearance={dogAppearance} skin={skin} distance={position} pixelWidth={petWidth} label={t(actorName)} turn={pose.turn} settle={pose.settle} />
          <img className="walk-preload" src={actor} alt="" aria-hidden="true" />
          <img className="walk-preload" src={frontActor} alt="" aria-hidden="true" />
          {gesture && <span className="walk-pet-heart" aria-hidden="true">♡</span>}
        </button>
      </div>
    </div>
    <div className="walk-dialogue-line">{t(line)}</div>
    {imageError && <p className="walk-notice" role="alert">{t("街景暂时没有加载好，请联网后重新打开窗户。")}</p>}
    <div className="walk-instructions"><span>{t(paused ? "自动散步已暂停" : "毛孩子自己逛，镜头跟着走")}</span><button onClick={togglePause} aria-pressed={paused}>{t(paused ? "继续散步" : "暂停散步")}</button><span>{keepsakes.length} / 5 {t("小发现")}</span></div>
    <nav className="walk-controls" aria-label={t("散步操作")}><button onClick={onClose}><JourneyIcon name="home" />{t("回家")}</button><button onClick={() => nearby ? interact(nearby) : pet()}><JourneyIcon name="pet" />{t("互动")}</button><button className="walk-camera" aria-label={t("保存插画合照")} disabled={taking || opening || imageError} onClick={() => void photograph()}><JourneyIcon name="sun" />{t(taking ? "留影中…" : "插画留影")}</button><button aria-expanded={bag} onClick={() => { setBag(!bag); setActive(null); }}><JourneyIcon name="travel" />{t("小背包")}<small>{keepsakes.length}</small></button></nav>
    <p className="walk-status" role="status">{t(message || "走近街边的小物件，看看会遇见什么。")}</p>
    </div><aside className="walk-journal">
      <span className="walk-eyebrow">TODAY’S LITTLE FINDS</span><h3>{t(bag ? "装进口袋的小回忆" : "今天，想遇见什么？")}</h3>
      {active ? <div className="walk-discovery"><span>{active.symbol}</span><h4>{t(active.name)}</h4><p>{t(active.note)}</p><strong>{t("已收下")} · {t(active.gift)}</strong>{active.id === "postcard" && <button disabled={taking} onClick={() => void photograph()}>{t("在这里拍张照")}</button>}<button className="walk-text-button" onClick={() => setActive(null)}>{t("继续逛逛 →")}</button></div>
        : bag ? <div className="walk-keepsakes">{keepsakes.length ? STOPS.filter(stop => keepsakes.includes(stop.id)).map(stop => <div key={stop.id}><span>{stop.symbol}</span><strong>{t(stop.gift)}</strong></div>) : <p>{t("口袋还是空的，先去闻闻街角的花吧。")}</p>}<button onClick={() => setAlbum(true)}>{t("翻开旅行相册")}</button></div>
          : <><p className="walk-journal-intro">{t("沿街慢慢走，靠近时可以互动。")}</p><ol className="walk-stop-list">{STOPS.map(stop => <li key={stop.id} data-collected={keepsakes.includes(stop.id)}><button onClick={() => { go(stop.x); }}><span>{keepsakes.includes(stop.id) ? "✓" : stop.symbol}</span><div><strong>{t(stop.name)}</strong><small>{t(keepsakes.includes(stop.id) ? "回忆已收好" : "看看这里")}</small></div><span>→</span></button></li>)}</ol><div className="walk-postmark">{city === "macau" ? "澳 門" : "香 港"}<small>A DAY WITH YOU</small></div></>}
    </aside></div>
    </div>
    {opening && <div className="walk-opening" data-reduced={reduced} role="status"><div className={"walk-opening-frame" + (houseWindow ? " house-opening-frame" : "")}>
      {houseWindow ? <HouseWindowArt room={houseWindow} city={initialCity} frame opening /> : <WindowFrame city={city} opening />}
    </div><div className="walk-opening-copy"><span>✧</span><strong>{t("推开窗，风景就在眼前")}</strong><p>{t("带上好奇心，和毛孩子出去走走。")}</p></div><button onClick={onClose}>{t("先留在家里")}</button></div>}
    {album && (journeyId ? <TravelDialog label={t("旅途画册")} className="travel-album" onClose={() => setAlbum(false)}>
      <header className="walk-heading"><h2>{t("这段旅程的回忆")}</h2><button className="walk-icon-button" onClick={() => setAlbum(false)} aria-label={t("关闭旅行相册")}><JourneyIcon name="close" /></button></header>
      <ServerAlbum journeyId={journeyId} stage={journeyStage} completedStages={completedStages} finished={journeyFinished} />
    </TravelDialog> : <TravelAlbum onClose={() => setAlbum(false)} />)}
  </TravelDialog>;
}
