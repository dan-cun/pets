import { workspaceLocalStorage } from "../lib/游客空间";
import {
  PetInputSchema,
  StandardCalcResultSchema,
  type RouteId,
  type PetInput,
  type StandardCalcResult,
} from "@baybridge/shared";
import { readCachedInputs } from "../lib/offlineCache";
export const ROUTES: {
  id: RouteId;
  title: string;
  subtitle: string;
  tag: string;
}[] = [
  {
    id: "mainland-macau",
    title: "内地 → 澳门",
    subtitle: "先核对抗体与口岸预约，再安排出发",
    tag: "周末旅行参考",
  },
  {
    id: "mainland-hk",
    title: "内地 → 香港",
    subtitle: "检疫与排队会影响行程，请提前规划",
    tag: "留足准备时间",
  },
  {
    id: "hk-mainland",
    title: "香港 → 内地",
    subtitle: "单程入境，核对出境证书与随行人数",
    tag: "单程入境",
  },
  {
    id: "macau-mainland",
    title: "澳门 → 内地",
    subtitle: "单程入境，出境证书要求仍需确认",
    tag: "单程入境",
  },
];
export interface JourneySave {
  version: 1;
  name: string;
  species: "cat" | "dog" | "other";
  input: PetInput;
  configured: boolean;
  landingChecked: string[];
  updatedAt: string;
}
function parseSave(value: unknown): JourneySave | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const parsed = PetInputSchema.safeParse(candidate.input);
  if (
    candidate.version !== 1 ||
    typeof candidate.name !== "string" ||
    candidate.name.length > 12 ||
    !["cat", "dog", "other"].includes(String(candidate.species)) ||
    typeof candidate.configured !== "boolean" ||
    !Array.isArray(candidate.landingChecked) ||
    !candidate.landingChecked.every((id) => typeof id === "string") ||
    typeof candidate.updatedAt !== "string" ||
    !parsed.success
  )
    return null;
  return { ...candidate, input: parsed.data } as unknown as JourneySave;
}
export type PageId =
  | "cover"
  | "species"
  | "route"
  | "home"
  | "travel"
  | "customs"
  | "landing"
  | "materials"
  | "assistant"
  | "crossing"
  | "blocked";
export const SAVE_KEY = "bb.pet.journey.v1";
export function emptySave(): JourneySave {
  return {
    version: 1,
    name: "毛孩子",
    species: "cat",
    configured: false,
    landingChecked: [],
    updatedAt: "",
    input: PetInputSchema.parse({ route: "mainland-macau", species: "cat" }),
  };
}
export function loadSave(): {
  save: JourneySave;
  damaged: boolean;
} {
  try {
    const raw = workspaceLocalStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = parseSave(JSON.parse(raw));
      return parsed
        ? { save: parsed, damaged: false }
        : { save: emptySave(), damaged: true };
    }
    const legacy = PetInputSchema.safeParse(readCachedInputs().pet);
    const save = emptySave();
    if (legacy.success) {
      save.input = legacy.data;
      save.species = legacy.data.species;
    }
    return { save, damaged: false };
  } catch {
    return { save: emptySave(), damaged: true };
  }
}
export function persistSave(save: JourneySave): boolean {
  try {
    workspaceLocalStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
export interface JourneyResult {
  inputKey: string;
  result: StandardCalcResult;
}
export function readJourneyResult(): JourneyResult | null {
  try {
    const raw = workspaceLocalStorage.getItem("bb.pet.journey.result.v1");
    if (!raw) return null;
    const candidate = JSON.parse(raw) as Record<string, unknown>;
    const parsed = StandardCalcResultSchema.safeParse(candidate?.result);
    return typeof candidate?.inputKey === "string" && parsed.success
      ? { inputKey: candidate.inputKey, result: parsed.data }
      : null;
  } catch {
    return null;
  }
}
export function saveJourneyResult(value: JourneyResult) {
  try {
    workspaceLocalStorage.setItem("bb.pet.journey.result.v1", JSON.stringify(value));
  } catch {
    /* 内存结果继续可用 */
  }
}
export function routeTitle(route: RouteId) {
  return ROUTES.find((item) => item.id === route)?.title ?? route;
}
