import { workspaceLocalStorage } from "../lib/游客空间";
import { useEffect, useRef, useState } from "react";
import type { PetExtra, PetInput, PetMaterial, PetTouchpoint } from "@baybridge/shared";
import { emptyNotebook, materialFingerprint, stepFingerprint, type MaterialNote, type PreparationNotebook } from "./准备模型";

const KEY = "bb.pet.preparation.v1";
function readNotebooks(): Record<string, PreparationNotebook> {
  try {
    const raw: unknown = JSON.parse(workspaceLocalStorage.getItem(KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const notebooks: Record<string, PreparationNotebook> = {};
    for (const [scope, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== "object") continue;
      const candidate = entry as Partial<PreparationNotebook>;
      const clean = emptyNotebook();
      for (const key of ["checks", "steps"] as const) {
        if (candidate[key] && typeof candidate[key] === "object") {
          clean[key] = Object.fromEntries(Object.entries(candidate[key]!).filter(([, value]) => typeof value === "string"));
        }
      }
      if (candidate.notes && typeof candidate.notes === "object") {
        for (const [id, note] of Object.entries(candidate.notes)) {
          if (note && ["number", "issuedOn", "expiresOn", "note", "updatedAt"].every(field => typeof note[field as keyof MaterialNote] === "string")) clean.notes[id] = note;
        }
      }
      if (typeof candidate.lastPolicyVersion === "string") clean.lastPolicyVersion = candidate.lastPolicyVersion;
      if (Number.isInteger(candidate.crossingStep) && candidate.crossingStep! >= 0 && candidate.crossingStep! < 4) clean.crossingStep = candidate.crossingStep!;
      notebooks[scope] = clean;
    }
    return notebooks;
  } catch { return {}; }
}
export interface PreparationFeedback { text: string; kind: "tag" | "file" | "calendar" | "celebrate"; key: number }
export function usePreparationNotebook(input: PetInput, extra: PetExtra | null, enabled: boolean) {
  const [notebooks, setNotebooks] = useState(readNotebooks);
  const [saveError, setSaveError] = useState(false);
  const [feedback, setFeedback] = useState<PreparationFeedback | null>(null);
  const previous = useRef<{ scope: string; have: string[]; conflict: boolean } | null>(null);
  const scope = input.route + ":" + input.species;
  const notebook = notebooks[scope] ?? emptyNotebook();
  function update(change: (current: PreparationNotebook) => PreparationNotebook) {
    if (!enabled) return;
    setNotebooks(current => ({ ...current, [scope]: change(current[scope] ?? emptyNotebook()) }));
  }
  useEffect(() => {
    if (!enabled) return;
    try { workspaceLocalStorage.setItem(KEY, JSON.stringify(notebooks)); setSaveError(false); }
    catch { setSaveError(true); }
  }, [notebooks, enabled]);
  useEffect(() => {
    if (!extra || !enabled) return;
    const have = extra.materials.filter(item => item.status === "have").map(item => item.id);
    const conflict = extra.redlines.some(line => line.severity === "danger" && /日期|时间|顺序|等待|疫苗/.test(line.title + line.detail));
    const before = previous.current;
    if (before?.scope === scope) {
      const added = have.filter(id => !before.have.includes(id));
      if (added.length) setFeedback({
        kind: added.includes("chip-scan") ? "tag" : "file",
        text: added.includes("chip-scan") ? "芯片记录收好了，小名牌也装进行李箱。" : added.includes("rabies-record") ? "疫苗记录已收好，文件袋又齐了一份。" : "又有 " + added.length + " 项资料记好了，行李箱更充实啦。",
        key: Date.now(),
      });
      else if (conflict && !before.conflict) setFeedback({ kind: "calendar", text: "日历上有时间或顺序冲突，先一起调整这一步。", key: Date.now() });
    }
    previous.current = { scope, have, conflict };
  }, [extra, enabled, scope]);
  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(null), 6500);
    return () => window.clearTimeout(timeout);
  }, [feedback]);
  function isChecked(item: PetMaterial) {
    return Boolean(extra && notebook.checks[item.id] === materialFingerprint(item, input, extra, notebook.notes[item.id]));
  }
  function isStepDone(step: PetTouchpoint) {
    return Boolean(extra && notebook.steps[String(step.seq)] === stepFingerprint(step, input, extra));
  }
  function toggleCheck(item: PetMaterial) {
    if (!extra) return;
    const checkedBefore = isChecked(item);
    const last = !checkedBefore && extra.materials.every(other => other.id === item.id || isChecked(other));
    update(current => ({ ...current, checks: { ...current.checks, [item.id]: checkedBefore ? "" : materialFingerprint(item, input, extra, current.notes[item.id]) } }));
    if (last && enabled) setFeedback({ kind: "celebrate", text: "本次个人核对完成啦，留下一张准备纪念吧。仍需确认的事项会继续保留提醒。", key: Date.now() });
  }
  return {
    notebook, saveError, feedback, isChecked, isStepDone, toggleCheck, editable: enabled,
    setCrossingStep: (index: number) => update(current => ({ ...current, crossingStep: index })),
    saveNote: (id: string, note: MaterialNote) => update(current => ({ ...current, notes: { ...current.notes, [id]: note } })),
    toggleStep: (step: PetTouchpoint) => {
      if (!extra) return;
      const done = isStepDone(step);
      update(current => ({ ...current, steps: { ...current.steps, [String(step.seq)]: done ? "" : stepFingerprint(step, input, extra) } }));
    },
    acknowledgePolicy: () => update(current => ({ ...current, lastPolicyVersion: extra?.asOf || "" })),
  };
}
export type PreparationBook = ReturnType<typeof usePreparationNotebook>;
