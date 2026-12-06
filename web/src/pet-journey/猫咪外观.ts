import { workspaceLocalStorage } from "../lib/游客空间";
import { useSyncExternalStore } from "react";
export const CAT_SKIN_STORAGE_KEY = "bb.pet.skin.v1";
export const CAT_NAMES = { black: "黑猫", calico: "三花猫", tuxedo: "奶牛猫", fluffy: "绵绵猫", blue: "蓝眼猫" } as const;
export type CatSkinId = keyof typeof CAT_NAMES;
export function readCatSkin(): CatSkinId {
  try { const value = workspaceLocalStorage.getItem(CAT_SKIN_STORAGE_KEY); return value && Object.hasOwn(CAT_NAMES, value) ? value as CatSkinId : "black"; }
  catch { return "black"; }
}
function subscribe(callback: () => void) {
  window.addEventListener("cat-appearance-change", callback);
  window.addEventListener("storage", callback);
  return () => { window.removeEventListener("cat-appearance-change", callback); window.removeEventListener("storage", callback); };
}
export const useCatAppearance = () => useSyncExternalStore(subscribe, readCatSkin, () => "black" as CatSkinId);
