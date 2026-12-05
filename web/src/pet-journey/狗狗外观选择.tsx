import { workspaceLocalStorage } from "../lib/游客空间";
import { useId, useState } from "react";
import { useTC } from "../lib/tc";
import { JourneyIcon } from "./场景插画";
import { DOG_APPEARANCES, DOG_APPEARANCE_KEY, dogArtwork, type DogAppearanceId } from "./狗狗外观";

/** 外观偏好与旅行档案分开保存，选择插画不会改写真实品种与准入判断。 */
export function DogAppearancePicker({ value, onChange }: {
  value: DogAppearanceId;
  onChange: (value: DogAppearanceId) => void;
}) {
  const { t } = useTC();
  const optionsId = useId();
  const [expanded, setExpanded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const chosen = dogArtwork(value, "idle");
  function choose(next: DogAppearanceId) {
    onChange(next);
    try {
      workspaceLocalStorage.setItem(DOG_APPEARANCE_KEY, next);
      setSaveError(false);
    } catch { setSaveError(true); }
  }
  return (
    <div className="dog-appearance-picker">
      <button className="dog-appearance-toggle" aria-label={`${t("狗狗外观")} · ${t(chosen.name)}`}
        aria-expanded={expanded} aria-controls={optionsId} onClick={() => setExpanded(current => !current)}>
        <JourneyIcon name="pet" size={20} />
        <span>{t("狗狗外观")} · <strong>{t(chosen.name)}</strong></span>
        <span className="dog-appearance-toggle-hint">{t(expanded ? "收起" : "更换外观")}</span>
      </button>
      {expanded && <div id={optionsId} className="dog-appearance-options" role="group" aria-label={t("选择狗狗外观")}>
        {DOG_APPEARANCES.map(appearance => <button key={appearance.id}
          aria-pressed={value === appearance.id} onClick={() => choose(appearance.id)}>
          <img src={dogArtwork(appearance.id, "idle").source} alt="" width={300} height={300} loading="lazy" draggable={false} />
          <span>{t(appearance.name)}</span>
        </button>)}
      </div>}
      <p className="dog-appearance-note">{t("外观只影响插画，实际品种以档案为准。")}</p>
      {saveError && <p className="dog-appearance-note" role="status">{t("浏览器暂时无法保存外观，本次选择仍然有效。")}</p>}
    </div>
  );
}
