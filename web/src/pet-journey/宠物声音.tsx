import { useTC } from "../lib/tc";

/** 播放本地实录文件；仅在用户操作后创建播放器，冷却且不叠音。 */
export class PetVoice {
  private audio: HTMLAudioElement | null = null;
  private last = -Infinity;
  private disposed = false;
  constructor(private species: "cat" | "dog") {}
  async unlock() {
    if (this.disposed) return false;
    this.audio ??= new Audio(import.meta.env.BASE_URL + "assets/pet-audio/" + (this.species === "cat" ? "cat-meow-gentle.wav" : "dog-bark-natural.wav"));
    this.audio.preload = "auto";
    return true;
  }
  async play(soft = false) {
    if (!this.audio || this.disposed) return false;
    if (performance.now() - this.last < 1800) return true;
    this.last = performance.now();
    this.audio.pause();
    this.audio.currentTime = 0;
    this.audio.volume = soft ? .12 : this.species === "dog" ? .18 : .22;
    try { await this.audio.play(); return true; } catch { return false; }
  }
  silence() { if (this.audio) { this.audio.pause(); this.audio.currentTime = 0; } }
  dispose() { this.disposed = true; this.silence(); if (this.audio) { this.audio.removeAttribute("src"); this.audio.load(); } this.audio = null; }
}

export function PetSoundCredit({ species }: { species: "cat" | "dog" }) {
  const { t } = useTC();
  return <p className="pet-sound-credit">{t("真实录音 · ")}<a target="_blank" rel="noreferrer" href={species === "cat" ? "https://freesound.org/people/tuberatanka/sounds/110011/" : "https://freesound.org/people/MisterTood/sounds/9032/"}>{species === "cat" ? "tuberatanka / cat meow" : "MisterTood / Dog bark2"}</a> · CC0</p>;
}
