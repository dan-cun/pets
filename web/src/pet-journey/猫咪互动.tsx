import { workspaceLocalStorage } from "../lib/游客空间";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";
import { LivingCat, useCatLife, type CatReaction } from "./猫咪生活";
import { CAT_SKIN_STORAGE_KEY, readCatSkin } from "./猫咪外观";
import { PetSoundCredit } from "./宠物声音";

export { CAT_SKIN_STORAGE_KEY } from "./猫咪外观";
const SKINS = [
  { id: "black", name: "黑猫", play: "陪它画画" },
  { id: "calico", name: "三花猫", play: "玩毛线球" },
  { id: "tuxedo", name: "奶牛猫", play: "踢小足球" },
  { id: "fluffy", name: "绵绵猫", play: "玩逗猫棒" },
  { id: "blue", name: "蓝眼猫", play: "玩小鱼玩具" },
] as const;
type SkinId = (typeof SKINS)[number]["id"];
type Action = "idle" | "eat" | "play";
const CAT_LINES: Record<SkinId, Partial<Record<CatReaction, string>>> = {
  black: { rest: "喵，我在这儿陪你。", curious: "嗯？你手里拿着什么呀？" },
  calico: { rest: "今天去哪儿呀？我已经坐好啦。", curious: "是不是有新玩具？让我看看！", nuzzle: "呼噜噜……再摸一下耳朵旁边嘛。" },
  tuxedo: { rest: "我就坐在这里，等你忙完。", curious: "喵？是在叫我吗？", nuzzle: "嗯，就这样摸，正正好。" },
  fluffy: { rest: "这里软软的，我想多待一会儿。", curious: "你回来啦？让我闻闻。", nuzzle: "呼噜噜，靠着你好暖呀。" },
  blue: { rest: "喵呜，今天也要陪着我哦。", curious: "咦？有什么好玩的呀？", nuzzle: "最喜欢你摸摸我啦。" },
};
const asset = (skin: SkinId, file: string) =>
  `${import.meta.env.BASE_URL}assets/cats/${skin}/${file}`;
function readSkin(): SkinId {
  return readCatSkin();
}

/** 旧动作保留最后一帧，待新素材与首帧可画后再交接；待机始终挂载。 */
function CatAnimation({ skin, action, sequence, reaction, paused, reduced, onComplete, onStatus }: {
  skin: SkinId;
  action: Action;
  sequence: number;
  reaction: CatReaction;
  paused: boolean;
  reduced: boolean;
  onComplete: () => void;
  onStatus: (status: "loading" | "ready" | "static") => void;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const idle = useRef<HTMLSpanElement>(null);
  const current = useRef<{ player: AnimationItem; element: HTMLSpanElement } | null>(null);
  const players = useRef(new Map<AnimationItem, HTMLSpanElement>());
  const [renderer, setRenderer] = useState<"svg" | "loading" | "lottie" | "static">("svg");
  const callbacks = useRef({ onComplete, onStatus }); callbacks.current = { onComplete, onStatus };
  useEffect(() => () => {
    for (const [player, element] of players.current) { player.destroy(); element.remove(); }
    players.current.clear(); current.current = null;
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let player: AnimationItem | undefined;
    let element: HTMLSpanElement | undefined;
    let frame = 0, painted = 0;
    let failed = false, committed = false, domReady = false, imagesReady = false;
    const remove = (entry: { player: AnimationItem; element: HTMLSpanElement }) => {
      if (!players.current.has(entry.player)) return;
      players.current.delete(entry.player); entry.player.destroy(); entry.element.remove();
    };
    const retire = (entry: { player: AnimationItem; element: HTMLSpanElement } | null) => {
      if (!entry) return;
      // 新首帧就绪后在同一绘制周期交接，避免不同姿势透明叠加成多只猫。
      entry.player.pause(); remove(entry);
    };
    // 本次目标加载期间，旧播放器停在当前帧，不先退回portrait。
    current.current?.player.pause();
    const showIdle = () => {
      if (idle.current) idle.current.style.opacity = '1';
      const previous = current.current; current.current = null; retire(previous);
    };
    if (action === "idle" || reduced) {
      showIdle(); setRenderer(action === "idle" ? "svg" : "static");
      callbacks.current.onStatus("static");
      return () => { disposed = true; controller.abort(); };
    }
    setRenderer("loading"); callbacks.current.onStatus("loading");
    const unavailable = () => {
      if (disposed || failed || committed) return;
      failed = true; controller.abort();
      window.clearTimeout(timeout); cancelAnimationFrame(frame); cancelAnimationFrame(painted);
      if (player && element) remove({ player, element });
      showIdle(); setRenderer("static"); callbacks.current.onStatus("static");
    };
    const timeout = window.setTimeout(unavailable, 12000);
    const reveal = () => {
      if (!domReady || !imagesReady || disposed || failed || committed || !player || !element) return;
      // SVG的DOMLoaded早于图片就绪；预解码并等到首帧进入绘制周期后才交接。
      player.goToAndStop(0, true);
      frame = requestAnimationFrame(() => {
        painted = requestAnimationFrame(() => {
          if (disposed || failed || committed || !player || !element) return;
          committed = true; window.clearTimeout(timeout);
          const previous = current.current;
          current.current = { player, element };
          element.style.opacity = '1';
          if (idle.current) idle.current.style.opacity = '0';
          retire(previous); setRenderer("lottie"); callbacks.current.onStatus("ready");
          if (!document.hidden) player.play();
        });
      });
    };
    const visibility = () => {
      if (!committed || current.current?.player !== player) return;
      if (document.hidden) player?.pause(); else player?.play();
    };
    document.addEventListener("visibilitychange", visibility);
    void Promise.all([
      import("lottie-web/build/player/lottie_light"),
      fetch(asset(skin, `${action}.json`), { signal: controller.signal }).then(async response => {
        if (!response.ok) throw new Error("Animation unavailable");
        const data = await response.json();
        await Promise.all((data.assets as Array<{ p?: string; u?: string }>).filter(item => item.p).map(async item => {
          const image = new Image(); image.src = `${item.u ?? ''}${item.p}`; await image.decode();
        }));
        return data;
      }),
    ]).then(([module, animationData]) => {
      if (disposed || failed || !host.current) return;
      element = document.createElement('span'); element.className = 'cat-animation-layer';
      element.style.opacity = '0'; host.current.appendChild(element);
      player = module.default.loadAnimation({
        container: element, renderer: "svg", loop: false, autoplay: false, animationData,
        rendererSettings: { preserveAspectRatio: "xMidYMax meet" },
      });
      players.current.set(player, element);
      player.addEventListener("DOMLoaded", () => { domReady = true; reveal(); });
      player.addEventListener("loaded_images", () => { imagesReady = true; reveal(); });
      player.addEventListener("complete", () => {
        if (!disposed && committed && current.current?.player === player) callbacks.current.onComplete();
      });
      player.addEventListener("data_failed", unavailable);
      player.addEventListener("error", unavailable);
    }).catch(unavailable);
    return () => {
      disposed = true; controller.abort(); window.clearTimeout(timeout);
      cancelAnimationFrame(frame); cancelAnimationFrame(painted);
      document.removeEventListener("visibilitychange", visibility);
      if (!committed && player && element) remove({ player, element });
    };
  }, [skin, action, sequence, reduced]);
  return <span className="cat-actor" data-skin={skin} data-action={action} data-renderer={renderer}>
    <span ref={idle} className="cat-idle-layer">
      <LivingCat skin={skin} reaction={reaction} reduced={reduced} paused={paused || action !== "idle"} />
    </span>
    <span ref={host} className="cat-animation" aria-hidden="true" />
  </span>;
}

/** 独立外观偏好和演示状态，不写旅行档案、医疗记录或库存。 */
export function useCatCompanion(enabled: boolean) {
  const { t } = useTC();
  const [skin, setSkin] = useState<SkinId>(readSkin);
  const [action, setAction] = useState<Action>("idle");
  const [sequence, setSequence] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "static">("loading");
  const [message, setMessage] = useState("");
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const chosen = SKINS.find((s) => s.id === skin)!;
  const life = useCatLife(enabled, action === "idle", reduced);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const finish = useCallback(() => {
    if (action === "eat") { setMessage("啊呜，吃饱啦！我还想在碗边待一会儿。"); return; }
    setAction("idle");
    setMessage("喵，玩累啦，陪你坐一会儿。");
  }, [action]);
  const playerStatus = useCallback((value: "loading" | "ready" | "static") => setStatus(value), []);
  useEffect(() => {
    if (!enabled || action === "idle" || status !== "static") return;
    const timer = window.setTimeout(finish, 1800);
    return () => window.clearTimeout(timer);
  }, [enabled, action, sequence, status, finish]);
  function start(next: Action) {
    life.stop();
    setStatus(reduced ? "static" : "loading");
    setSequence((value) => value + 1);
    setAction(next);
    setMessage(next === "eat" ? "开饭啦，给它一点好心情。" : next === "play" ? chosen.play : "它正安静地陪着你。");
  }
  function choose(next: SkinId) {
    life.stop();
    setSkin(next);
    setAction("idle");
    setSequence((value) => value + 1);
    setStatus(reduced ? "static" : "loading");
    setMessage("外观换好了，旅行档案仍然保留。");
    try {
      workspaceLocalStorage.setItem(CAT_SKIN_STORAGE_KEY, next);
      window.dispatchEvent(new Event("cat-appearance-change"));
      setSaveError(false);
    } catch { setSaveError(true); }
  }
  return {
    action, startAction: start, skin, chooseAppearance: choose,
    appearanceSaveError: saveError,
    animationNotice: action === "idle" ? "" : reduced ? "已按减少动态效果偏好使用静态展示。" : status === "loading" ? "动画加载中…" : status === "static" ? "动画暂不可用，已使用静态展示。" : "",
    actor: enabled ? <span className="cat-life-host" ref={life.host}>
      <CatAnimation key={skin} skin={skin} action={action} sequence={sequence} reaction={life.reaction} paused={life.paused} reduced={reduced} onComplete={finish} onStatus={playerStatus} />
    </span> : null,
    pat: life.pat,
    sound: life.sound, toggleSound: life.toggleSound, soundError: life.soundError,
    label: t(action === "eat" ? "啊呜，好香呀！给我留一小口～" : action === "play" ? "这个好玩！再陪我玩一会儿嘛。" : CAT_LINES[skin][life.speechReaction] || life.label),
    controls: enabled ? (
      <div className="cat-companion">
        <div className="cat-actions" role="group" aria-label={t("猫咪互动")}>
          <button aria-label={`${t("猫外观")} · ${t(chosen.name)}`} aria-expanded={expanded} aria-controls="cat-skin-options" onClick={() => setExpanded((value) => !value)}><JourneyIcon name="pet" size={22} /><span>{t("外观")}</span></button>
          <button aria-pressed={action === "idle"} onClick={() => start("idle")}><JourneyIcon name="home" size={22} /><span>{t("待机")}</span></button>
          <button aria-pressed={action === "eat"} onClick={() => start("eat")}><JourneyIcon name="food" size={22} /><span>{t("喂食")}</span></button>
          <button aria-pressed={action === "play"} onClick={() => start("play")}><JourneyIcon name="spark" size={22} /><span>{t("陪玩")}</span></button>
        </div>
        {expanded && <div id="cat-skin-options" className="cat-skins" role="group" aria-label={t("选择猫外观")}>
          {SKINS.map((option) => <button key={option.id} aria-pressed={option.id === skin} onClick={() => choose(option.id)}>
            <img src={asset(option.id, "portrait.webp")} alt="" loading="lazy" />
            <span>{t(option.name)}</span>
          </button>)}
        </div>}
        <p className="cat-feedback" role="status">{t(message || "它正安静地陪着你。")}
          {action !== "idle" && status === "loading" && ` ${t("动画加载中…")}`}
          {reduced ? ` ${t("已按减少动态效果偏好使用静态展示。")}` : action !== "idle" && status === "static" && ` ${t("动画暂不可用，已使用静态展示。")}`}
        </p>
        {saveError && <p className="journey-caption" role="status">{t("浏览器无法保存外观，本次选择仍然有效。")}</p>}
        <p className="cat-demo-note">{t("互动演示 · 喂食与陪玩不会扣减物资，也不计入健康记录。")}</p>
        <p className="cat-demo-note">{t("保留各猫咪原始表情：摸摸它，会眯眼回应、看看你，或轻轻喵一声。喂食后会留在碗边，点待机再回来。猫叫使用真实录音，可随时关闭。")}</p>
        <PetSoundCredit species="cat" />
      </div>
    ) : null,
  };
}
