import { useEffect, useState } from "react";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";
import { useCatLife, type CatReaction } from "./猫咪生活";
import type { DogAppearanceId } from "./狗狗外观";
import { PetSoundCredit } from "./宠物声音";
import "./狗狗互动.css";

type DogAction = "idle" | "eat" | "play";
const LINES: Record<CatReaction, string> = {
  rest: "汪，我就在这里等你呀。", blink: "嗯嗯，摸这里最舒服啦。", nuzzle: "再靠近你一点点，可以吗？",
  curious: "你手里有好吃的吗？让我闻闻！", chirp: "汪！叫我就到！", tail: "想和你出去玩，牵绳准备好了吗？", doze: "有点困了……你忙完记得叫我哦。",
};
export function useDogCompanion(enabled: boolean, appearance: DogAppearanceId) {
  const { t } = useTC();
  const [action, setAction] = useState<DogAction>("idle");
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const life = useCatLife(enabled, action === "idle", reduced, "dog");
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  function start(next: DogAction) { life.stop(); setAction(next); if (next !== "idle") void life.soundCue(next === "eat"); }
  const reaction = action === "idle" ? life.reaction : "rest";
  // 始终使用同一品种的已审核原图，不裁切五官或重画身体。
  return {
    action, startAction: start,
    actor: enabled ? <span className="dog-companion-actor" data-action={action} data-reaction={reaction} data-paused={life.paused} ref={life.host}>
      <span className="dog-companion-body"><PetFigure species="dog" dogAppearance={appearance} mood={action === "play" ? "pass" : "idle"} /></span>
      {action === "eat" && <svg className="dog-food-bowl" viewBox="0 0 100 50" aria-hidden="true"><ellipse cx="50" cy="42" rx="42" ry="5" fill="#6a503c" opacity=".12" /><path d="m16 18-6 21q40 12 80 0l-6-21Z" fill="#b2c4a5" stroke="#6c765d" strokeWidth="2" /><ellipse cx="50" cy="18" rx="34" ry="10" fill="#ece3cf" stroke="#6c765d" strokeWidth="2" />{[28,39,50,61,72].map((x,i)=><ellipse key={x} cx={x} cy={17+(i%2)*3} rx="5" ry="3" fill="#b28a60" />)}<path d="M42 34h16" stroke="#f8f2dc" strokeWidth="4" strokeLinecap="round" /></svg>}
      {action === "play" && <svg className="dog-play-ball" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" fill="#e7b1a0" stroke="#886652" strokeWidth="2" /><path d="M8 9c20 2 7 25 28 25M35 8C13 11 31 32 9 35" stroke="#fff3d8" strokeWidth="3" fill="none" /></svg>}
      {(reaction === "nuzzle" || reaction === "blink") && <span className="dog-affection" aria-hidden="true">♡</span>}
      {reaction === "doze" && <span className="dog-dozing" aria-hidden="true">z z</span>}
    </span> : null,
    label: t(action === "eat" ? "啊呜，饭饭真香！我还想在这里吃一会儿。" : action === "play" ? "球球在这儿！你丢给我嘛。" : LINES[life.speechReaction]),
    pat: () => { if (action === "idle") life.pat(); else void life.soundCue(action === "eat"); },
    sound: life.sound, toggleSound: life.toggleSound, soundError: life.soundError,
    controls: enabled ? <div className="dog-companion-controls"><div className="dog-actions" role="group" aria-label={t("狗狗互动")}>
      <button aria-pressed={action === "idle"} onClick={() => start("idle")}><JourneyIcon name="home" size={22} />{t("待机")}</button>
      <button aria-pressed={action === "eat"} onClick={() => start("eat")}><JourneyIcon name="food" size={22} />{t("喂食")}</button>
      <button aria-pressed={action === "play"} onClick={() => start("play")}><JourneyIcon name="spark" size={22} />{t("陪玩")}</button>
    </div><p>{t("喂食、陪玩会停留在当前场景，点击待机再回来。犬吠使用真实录音，可随时关闭。互动不改动旅行与健康记录。")}</p><PetSoundCredit species="dog" /></div> : null,
  };
}
