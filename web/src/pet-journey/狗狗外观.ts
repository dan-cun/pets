import { workspaceLocalStorage } from "../lib/游客空间";
export type DogMood = "idle" | "checking" | "pass" | "alert";

/** 仅列入逐图审核通过的动作；缺少的动作保持同一品种的正常姿态。 */
export const DOG_APPEARANCES = [
  { id: "shiba", name: "柴犬", moods: ["idle", "checking", "pass", "alert"] },
  { id: "corgi", name: "柯基", moods: ["idle", "checking", "pass", "alert"] },
  { id: "husky", name: "哈士奇", moods: ["idle", "checking", "pass", "alert"] },
  { id: "samoyed", name: "萨摩耶", moods: ["idle", "pass", "alert"] },
  { id: "poodle", name: "贵宾", moods: ["idle", "checking", "pass", "alert"] },
  { id: "dachshund", name: "腊肠", moods: ["idle", "checking", "pass", "alert"] },
] as const;

export type DogAppearanceId = (typeof DOG_APPEARANCES)[number]["id"];
export const DOG_APPEARANCE_KEY = "bb.pet.dog-appearance.v1";

export function readDogAppearance(): DogAppearanceId {
  try {
    const stored = workspaceLocalStorage.getItem(DOG_APPEARANCE_KEY);
    return DOG_APPEARANCES.find(appearance => appearance.id === stored)?.id ?? "shiba";
  } catch { return "shiba"; }
}

export function dogArtwork(appearanceId: DogAppearanceId, mood: DogMood) {
  const appearance = DOG_APPEARANCES.find(option => option.id === appearanceId) ?? DOG_APPEARANCES[0];
  const approvedMoods: readonly DogMood[] = appearance.moods;
  const pose = approvedMoods.includes(mood) ? mood : "idle";
  return {
    name: appearance.name,
    pose,
    source: `${import.meta.env.BASE_URL}assets/dog-breeds/${appearance.id}/${pose === "idle" ? "portrait" : pose}.webp`,
  };
}
