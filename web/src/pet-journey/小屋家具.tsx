import { useTC } from "../lib/tc";
import type { PreparationFeedback } from "./准备手账";

type FurnitureKind = "photo" | "calendar" | "suitcase" | "door" | "mail";
function FurnitureArt({ kind, records, chip }: { kind: FurnitureKind; records: number; chip: boolean }) {
  return <svg viewBox="0 0 64 60" width="56" height="54" aria-hidden="true" fill="none" stroke="#654a32" strokeWidth="2" strokeLinejoin="round">
    {kind === "photo" && <><path d="m18 13 14-9 14 9" /><rect x="9" y="13" width="46" height="39" rx="4" fill="#b77f50" /><rect x="14" y="18" width="36" height="29" rx="2" fill="#f8eacb" /><path d="m23 31-3-10 11 5m10 5 3-10-11 5" fill="#e3b077" /><ellipse cx="32" cy="33" rx="12" ry="10" fill="#e3b077" /><circle cx="28" cy="32" r="1" fill="#654a32" /><circle cx="36" cy="32" r="1" fill="#654a32" /><path d="m30 37 2 1 2-1" /></>}
    {kind === "calendar" && <><rect x="10" y="11" width="44" height="42" rx="4" fill="#fffae9" /><path d="M10 24h44" /><path d="M10 15a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v9H10Z" fill="#d99c74" /><path d="M22 7v10M42 7v10" strokeWidth="3" />{[0, 1, 2].map(row => [0, 1, 2].map(col => <rect key={row + ":" + col} x={19 + col * 10} y={30 + row * 7} width="4" height="3" rx="1" fill={row === 1 && col === 1 ? "#bf7044" : "#9aaa83"} stroke="none" />))}</>}
    {kind === "suitcase" && <><path d="M24 17v-7h16v7" strokeWidth="4" /><rect x="7" y="17" width="50" height="35" rx="7" fill="#dea16b" />{[0, 1, 2].map(index => <rect key={index} x={17 + index * 11} y="19" width="10" height="22" rx="2" opacity={records > index ? 1 : .18} fill={index % 2 ? "#fff1d1" : "#d6e6c8"} />)}<path d="M19 17v35M45 17v35" stroke="#a36d42" strokeWidth="5" /><path d="M7 39h50" /><path d="M14 54v3M50 54v3" strokeWidth="4" />{chip && <path d="m48 26 9 2-2 12-8-3Z" fill="#f4db8b" />}</>}
    {kind === "door" && <><path d="M13 54V12a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v42" strokeWidth="4" /><path d="M18 54V13l24 7v34Z" fill="#c38f62" /><path d="M20 16v35M37 24v26" stroke="#aa764d" /><circle cx="35" cy="36" r="2" fill="#f1d68a" /><path d="M9 55h46" strokeWidth="4" /></>}
    {kind === "mail" && <><path d="M29 43v13" strokeWidth="5" /><path d="M8 41V22a13 13 0 0 1 13-13h21a14 14 0 0 1 14 14v18Z" fill="#97b29b" /><path d="M28 41V22a13 13 0 0 0-20 0" /><path d="M35 16h16v12H35Z" fill="#ffedcf" /><path d="m35 16 8 7 8-7M18 14V4h11v7H18" stroke="#865d3c" /><path d="M18 4h11v7H18Z" fill="#d58463" /></>}
  </svg>;
}
export function RoomFurniture({ onProfile, onCalendar, onMaterials, onCheck, onPending, records, chip, pending, feedback }: {
  onProfile: () => void; onCalendar: () => void; onMaterials: () => void; onCheck: () => void; onPending: () => void;
  records: number; chip: boolean; pending: number; feedback: PreparationFeedback | null;
}) {
  const { t } = useTC();
  const objects = [
    { kind: "photo" as const, label: "档案", name: "宠物照片 · 打开旅行档案", action: onProfile },
    { kind: "calendar" as const, label: "日程", name: "日历 · 查看办理日程", action: onCalendar },
    { kind: "suitcase" as const, label: "材料", name: "行李箱 · 打开材料文件夹", action: onMaterials },
    { kind: "door" as const, label: "检查", name: "门口 · 进入出发检查", action: onCheck },
    { kind: "mail" as const, label: "待核", name: "信箱 · 查看待核事项", action: onPending },
  ];
  return <nav className="prep-room-objects" aria-label={t("小屋家具功能")}>{objects.map(object =>
    <button key={object.kind} className={"prep-room-object object-" + object.kind + (feedback?.kind === object.kind || (object.kind === "suitcase" && (feedback?.kind === "file" || feedback?.kind === "tag")) ? " object-highlight" : "")}
      aria-label={t(object.name)} onClick={object.action}>
      <FurnitureArt kind={object.kind} records={records} chip={chip} />
      <span>{t(object.label)}{object.kind === "mail" && pending > 0 && <small>{pending}</small>}</span>
    </button>)}</nav>;
}
