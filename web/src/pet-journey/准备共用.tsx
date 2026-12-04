import type { PetExtra, PetInput } from "@baybridge/shared";
import { useTC } from "../lib/tc";
import { JourneyIcon } from "./场景插画";
import { materialCounts, materialSummary, nextTask, type PreparationStage } from "./准备模型";
import type { PageId } from "./旅行存档";
import { TravelSticker, type StickerKind } from "./旅行手作";

export function RecordSummary({ extra, compact = false }: { extra: PetExtra | null; compact?: boolean }) {
  const { t } = useTC();
  const counts = materialCounts(extra);
  return <section className={"prep-record-summary" + (compact ? " compact" : "")} aria-label={t("资料记录进度")}>
    <div className="prep-section-title"><strong>{t("资料记录进度")}</strong><span>{counts.have} / {counts.total} {t("项")}</span></div>
    <progress aria-label={t("资料已记录比例，不代表通关概率")} value={counts.have} max={counts.total || 1} />
    <div className="prep-status-counts">
      <span className="have">{counts.have} {t("已记录")}</span><span className="missing">{counts.missing} {t("待补充")}</span>
      <span className="pending">{counts.pending} {t("待核实")}</span><span className="expired">{counts.expired} {t("已过期")}</span>
    </div>
    {!compact && <p className="prep-muted">{t("已记录仅表示档案中有资料，仍须核对原件与官方要求。")}</p>}
  </section>;
}
export function NextTaskCard({ extra, input, onMaterial, onStage, onEdit }: {
  extra: PetExtra | null; input: PetInput;
  onMaterial: (id: string) => void; onStage: (stage: PreparationStage) => void; onEdit: () => void;
}) {
  const { t } = useTC();
  const task = nextTask(extra, input);
  return <section className="prep-next-card" aria-label={t("下一步任务")}>
    <span className="scrapbook-task-sticker" aria-hidden="true"><TravelSticker kind="calendar" /></span>
    <span className="prep-kicker"><JourneyIcon name="spark" size={16} />{t("下一步 · 先做这一件")}</span>
    <h2>{t(task.title)}</h2><p>{t(task.detail)}</p>
    <dl className="prep-task-meta"><div><dt>{t("时间")}</dt><dd>{t(task.when)}</dd></div><div><dt>{t("去哪里")}</dt><dd>{t(task.place)}</dd></div></dl>
    <button className="j-button primary full" onClick={() => task.materialId ? onMaterial(task.materialId) : task.stage === "profile" ? onEdit() : onStage(task.stage)}>{t("处理这一步")}<JourneyIcon name="arrow" size={17} /></button>
  </section>;
}
export function SuitcaseArt({ count, total, chip, active = false }: { count: number; total: number; chip: boolean; active?: boolean }) {
  return <svg viewBox="0 0 160 120" className={"prep-suitcase-art" + (active ? " collecting" : "")} role="img" aria-label={"行李箱已收好 " + count + " 项记录，共 " + total + " 项"}>
    <ellipse cx="80" cy="110" rx="62" ry="6" fill="#7b5f3a" opacity=".12" />
    <path d="M60 32v-9a7 7 0 0 1 7-7h26a7 7 0 0 1 7 7v9" fill="none" stroke="#694c31" strokeWidth="5" />
    <rect x="21" y="31" width="118" height="72" rx="13" fill="#e9a968" stroke="#694c31" strokeWidth="3" />
    {[0, 1, 2, 3].map(index => <g key={index} className="prep-packed-file" opacity={count > index ? 1 : .2} transform={"translate(" + (35 + index * 23) + " 40)"}><rect width="21" height="39" rx="3" fill={index % 2 ? "#d6e6ca" : "#fff2d5"} stroke="#846447" strokeWidth="1.5" /><path d="M5 10h11M5 16h11M5 22h7" stroke="#a17c56" strokeWidth="1.5" /></g>)}
    <path d="M21 73h118v18a12 12 0 0 1-12 12H33a12 12 0 0 1-12-12Z" fill="#d98e4b" stroke="#694c31" strokeWidth="3" />
    <rect x="37" y="30" width="8" height="73" rx="3" fill="#b27642" /><rect x="115" y="30" width="8" height="73" rx="3" fill="#b27642" />
    {chip && <g className="prep-packed-tag"><path d="M127 41v15" stroke="#694c31" strokeWidth="2" /><path d="m116 58 12-5 13 6-3 20-20-1Z" fill="#f2d981" stroke="#694c31" strokeWidth="2" /><circle cx="129" cy="62" r="2" fill="#694c31" /><path d="M123 70h10" stroke="#694c31" strokeWidth="2" /></g>}
    <circle cx="42" cy="106" r="4" fill="#694c31" /><circle cx="119" cy="106" r="4" fill="#694c31" />
  </svg>;
}
export function PreparationBottomNav({ page, onPage }: { page: PageId; onPage: (page: PageId) => void }) {
  const { t } = useTC();
  const items = [
    { page: "home" as const, name: "小屋", sticker: "home" as StickerKind },
    { page: "travel" as const, name: "准备", sticker: "calendar" as StickerKind },
    { page: "materials" as const, name: "材料", sticker: "suitcase" as StickerKind },
    { page: "assistant" as const, name: "助手", sticker: "letter" as StickerKind },
  ];
  const active = page === "customs" || page === "crossing" || page === "landing" ? "travel" : page;
  return <nav className="prep-bottom-nav" aria-label={t("主要导航")}>{items.map(item =>
    <button key={item.page} aria-current={active === item.page ? "page" : undefined} onClick={() => onPage(item.page)}>
      <TravelSticker kind={item.sticker} /><span>{t(item.name)}</span>
    </button>)}</nav>;
}
export function PreparationVerdict({ extra }: { extra: PetExtra }) {
  const { t } = useTC();
  return <div className={"prep-verdict " + (extra.feasibility.status === "blocked" ? "danger" : "amber")} aria-live="polite">
    <JourneyIcon name={extra.feasibility.status === "blocked" ? "close" : "book"} size={23} />
    <div><strong>{t(extra.feasibility.status === "blocked" ? "先处理硬性限制，再安排行程" : "按记录继续准备，原件与要求仍需核实")}</strong>
      <p>{t(materialSummary(extra))}</p></div>
  </div>;
}
