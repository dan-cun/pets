import { workspaceLocalStorage } from "../lib/游客空间";
import { useEffect, useRef, useState } from "react";
import { useTC } from "../lib/tc";
import "./猫咪生活.css";
import { PetVoice } from "./宠物声音";

export type CatReaction = "rest" | "blink" | "nuzzle" | "chirp" | "curious" | "tail" | "doze";
export type CatSkin = "black" | "calico" | "tuxedo" | "fluffy" | "blue";
const DURATIONS: Record<CatReaction, number> = { rest: 0, blink: 650, nuzzle: 1400, chirp: 1100, curious: 1500, tail: 2200, doze: 2600 };
const LABELS: Record<CatReaction, string> = {
  rest: "喵，我在这儿陪你。", blink: "眯一会儿眼，也知道你在呀。", nuzzle: "呼噜噜……这里摸着好舒服。",
  chirp: "喵呜～你是在叫我吗？", curious: "嗯？你手里拿着什么呀？", tail: "尾巴晃一晃，等你一起玩。", doze: "有点困啦，陪我待一会儿。",
};

export function useCatLife(enabled: boolean, available: boolean, reduced: boolean, species: "cat" | "dog" = "cat") {
  const [reaction, setReaction] = useState<CatReaction>("rest");
  // 表情按短节奏播放，台词独立保留；动作结束不把气泡切回默认文案。
  const [speechReaction, setSpeechReaction] = useState<CatReaction>("rest");
  const lastSpeech = useRef(performance.now());
  const soundKey = "bb." + species + ".sound.v1";
  const [sound, setSound] = useState(() => { try { return workspaceLocalStorage.getItem(soundKey) === "on"; } catch { return false; } });
  const [soundError, setSoundError] = useState("");
  const [visible, setVisible] = useState(true);
  const [host, setHost] = useState<HTMLSpanElement | null>(null);
  const voice = useRef<PetVoice | null>(null);
  const active = useRef<CatReaction>("rest");
  const activeUser = useRef(false);
  const clickIndex = useRef(Math.floor(Math.random() * 4));
  const previousIdle = useRef<CatReaction>("rest");
  const timer = useRef<number | undefined>(undefined);
  const state = useRef({ enabled, available, reduced, sound, visible });
  state.current = { enabled, available, reduced, sound, visible };
  function stop() {
    window.clearTimeout(timer.current);
    active.current = "rest";
    activeUser.current = false;
    setReaction("rest");
    voice.current?.silence();
  }
  async function soundCue(soft = false) {
    if (!state.current.enabled || !state.current.sound || document.hidden) return;
    voice.current ??= new PetVoice(species);
    const engine = voice.current;
    const ok = await engine.unlock();
    if (ok && state.current.enabled && state.current.sound && !document.hidden) {
      const played = await engine.play(soft);
      if (!played && state.current.enabled && state.current.sound) setSoundError("声音暂时无法播放，请再点一下声音开关。");
    }
  }
  function react(next: CatReaction, user = false) {
    const current = state.current;
    if (!current.enabled || !current.available || !current.visible || document.hidden) return;
    if (!user && active.current !== "rest") return;
    if (user && active.current !== "rest" && activeUser.current) return;
    window.clearTimeout(timer.current);
    active.current = next;
    activeUser.current = user;
    setReaction(next);
    if (user || performance.now() - lastSpeech.current >= 12000) {
      setSpeechReaction(next);
      lastSpeech.current = performance.now();
    }
    if (user && current.sound) {
      void soundCue(next === "nuzzle" || next === "blink");
    }
    timer.current = window.setTimeout(() => { active.current = "rest"; activeUser.current = false; setReaction("rest"); }, DURATIONS[next]);
  }
  useEffect(() => {
    if (!enabled || !host) return;
    const visibility = () => { if (document.hidden) stop(); setVisible(!document.hidden); };
    document.addEventListener("visibilitychange", visibility);
    const observer = new IntersectionObserver(entries => {
      const inView = Boolean(entries[0]?.isIntersecting) && !document.hidden;
      setVisible(inView);
      if (!inView) stop();
    }, { threshold: .15 });
    observer.observe(host);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", visibility); };
  }, [enabled, host]);
  useEffect(() => {
    if (!enabled || !available || !visible || reduced) { stop(); return; }
    let idleTimer: number;
    const schedule = () => {
      idleTimer = window.setTimeout(() => {
        const options: CatReaction[] = ["blink", "blink", "curious", "tail", "tail", "doze"];
        const pool = options.filter(item => item !== previousIdle.current);
        const next = pool[Math.floor(Math.random() * pool.length)] ?? "blink";
        previousIdle.current = next;
        react(next);
        schedule();
      }, 3200 + Math.random() * 2200);
    };
    schedule();
    return () => window.clearTimeout(idleTimer);
  }, [enabled, available, visible, reduced]);
  useEffect(() => () => { state.current.enabled = false; window.clearTimeout(timer.current); voice.current?.dispose(); }, []);
  async function toggleSound() {
    const next = !sound;
    setSound(next); state.current.sound = next;
    try { workspaceLocalStorage.setItem(soundKey, next ? "on" : "off"); } catch { /* 当前会话偏好仍有效 */ }
    if (!next) { voice.current?.silence(); setSoundError(""); return; }
    voice.current ??= new PetVoice(species);
    const engine = voice.current;
    const ok = await engine.unlock();
    if (!state.current.sound || !state.current.enabled) return;
    if (!ok) setSoundError("声音暂时无法播放，请再试一次。");
    else if (state.current.sound && state.current.enabled && !document.hidden) {
      const played = await engine.play();
      if (state.current.enabled && state.current.sound) setSoundError(played ? "" : "声音暂时无法播放，请再试一次。");
    }
  }
  function pat() {
    if (active.current !== "rest" && activeUser.current) return;
    const options: CatReaction[] = ["blink", "nuzzle", "curious", "chirp"];
    clickIndex.current = (clickIndex.current + 1) % options.length;
    react(options[clickIndex.current] ?? "blink", true);
  }
  return { reaction, speechReaction, label: LABELS[speechReaction], host: setHost, paused: !visible || reduced, sound, soundError, toggleSound, soundCue, pat, stop };
}

/** 直接使用每种猫自己的原始帧：保留脸型、花纹、配饰与身体比例。 */
export function LivingCat({ skin, reaction, reduced, paused }: { skin: CatSkin; reaction: CatReaction; reduced: boolean; paused: boolean }) {
  const { t } = useTC();
  const [record, setRecord] = useState<{ skin: CatSkin; frames: string[]; timeline: { at: number; index: number }[]; duration: number } | null>(null);
  const [frame, setFrame] = useState(0);
  const closed = { black: 3, calico: 2, tuxedo: 3, fluffy: 3, blue: 1 }[skin];
  const frames = record?.skin === skin ? record.frames : [];
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    setFrame(0);
    void fetch(import.meta.env.BASE_URL + "assets/cats/" + skin + "/idle.json", { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Cat unavailable"); return response.json(); })
      .then(async (data: { assets: { id: string; p: string }[]; layers: { refId: string; ip: number }[]; fr: number; op: number }) => {
        const images = data.assets.map(asset => asset.p);
        await Promise.all(images.map(source => { const image = new Image(); image.src = source; return image.decode().catch(() => undefined); }));
        if (disposed) return;
        setRecord({ skin, frames: images, timeline: data.layers.map(layer => ({ at: layer.ip / data.fr * 1000, index: data.assets.findIndex(asset => asset.id === layer.refId) })).sort((a,b) => a.at - b.at), duration: data.op / data.fr * 1000 });
      }).catch(() => { /* 保留当前品种的原始静态立绘。 */ });
    return () => { disposed = true; controller.abort(); };
  }, [skin]);
  useEffect(() => {
    setFrame(0);
    if (!record || record.skin !== skin || reduced || paused || reaction === "rest") return;
    let beats: { at: number; index: number }[];
    switch (reaction) {
      case "blink": beats = [{ at: 120, index: closed }, { at: 240, index: 0 }]; break;
      case "nuzzle": beats = [{ at: 160, index: closed }, { at: 290, index: 0 }, { at: 800, index: closed }, { at: 920, index: 0 }]; break;
      case "doze": beats = [{ at: 380, index: closed }, { at: 2100, index: 0 }]; break;
      case "curious": beats = [{ at: 180, index: 1 }, { at: 510, index: 2 }, { at: 1050, index: 0 }]; break;
      case "chirp": beats = [{ at: 150, index: Math.min(4, record.frames.length - 1) }, { at: 500, index: closed }, { at: 620, index: 0 }]; break;
      default: beats = record.timeline.map(beat => ({ ...beat, at: beat.at * 2000 / record.duration }));
    }
    const timers = beats.map(beat => window.setTimeout(() => setFrame(beat.index), beat.at));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [record, skin, reaction, reduced, paused, closed]);
  return <span className="living-cat original-cat" data-skin={skin} data-reaction={reaction} data-reduced={reduced} data-paused={paused} data-frame={frame}>
    {frames.length ? <img className="cat-expression-frame cat-original-frame" src={frames[frame] ?? frames[0]}
      alt={t({ black: "黑猫", calico: "三花猫", tuxedo: "奶牛猫", fluffy: "绵绵猫", blue: "蓝眼猫" }[skin])} width={432} height={432} draggable={false} />
      : <img className="cat-original-frame" src={import.meta.env.BASE_URL + "assets/cats/" + skin + "/portrait.webp"}
        alt={t({ black: "黑猫", calico: "三花猫", tuxedo: "奶牛猫", fluffy: "绵绵猫", blue: "蓝眼猫" }[skin])} width={432} height={432} draggable={false} />}
  </span>;
}
