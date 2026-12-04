import { useState } from "react";
import type { PetExtra, PetInput, PetMaterial } from "@baybridge/shared";
import { Drawer } from "../components/shared/Drawer";
import { useTC } from "../lib/tc";
import { JourneyIcon } from "./场景插画";
import { RecordSummary, SuitcaseArt } from "./准备共用";
import { MATERIAL_STATUS, materialCounts, materialFields, materialPolicyIds, type MaterialNote } from "./准备模型";
import type { PreparationBook } from "./准备手账";
import { TravelSticker } from "./旅行手作";

export function MaterialsSuitcase({ extra, onMaterial }: { extra: PetExtra; onMaterial: (id: string) => void }) {
  const { t } = useTC();
  const [filter, setFilter] = useState<PetMaterial["status"] | "all">("all");
  const counts = materialCounts(extra);
  const visible = extra.materials.filter(item => filter === "all" || item.status === filter);
  return <div className="journey-stack">
    <div className="prep-material-lid"><SuitcaseArt count={counts.have} total={counts.total} chip={extra.materials.some(item => item.id === "chip-scan" && item.status === "have")} /><div><span className="prep-kicker">{t("一份一份，收好出发的底气")}</span><h2>{t("打开你的材料行李箱")}</h2><p>{t("点击文件夹，查看记录、有效期与核验依据。")}</p></div></div>
    <RecordSummary extra={extra} />
    <div className="prep-material-filters" role="group" aria-label={t("按材料状态筛选")}>
      <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>{t("全部")} {counts.total}</button>
      {(["missing", "pending", "expired", "have"] as const).map(status => <button key={status} aria-pressed={filter === status} onClick={() => setFilter(status)}>{t(MATERIAL_STATUS[status])} {counts[status]}</button>)}
    </div>
    <div className="prep-file-grid">{visible.map(item => <button key={item.id} className={"prep-file-card " + item.status} aria-label={t("材料详情") + " · " + t(item.label)} onClick={() => onMaterial(item.id)}>
      <TravelSticker kind={item.id === "chip-scan" ? "passport" : /rabies|titer|vaccin|health/.test(item.id) ? "health" : /permit|cert/.test(item.id) ? "letter" : "calendar"} /><span className={"prep-status " + item.status}>{t(MATERIAL_STATUS[item.status])}</span>
      <strong>{t(item.label)}</strong><span className="prep-file-note">{t(item.note || "核对原件与办理要求")}</span>
      {item.due && <small>{t(item.id === "health-cert" ? "窗口起点" : "日期参考")} · {item.due}</small>}
      <span className="prep-file-open">{t("打开文件夹")} ↗</span>
    </button>)}</div>
    {!visible.length && <p className="prep-empty">{t("这一类暂时没有材料。")}</p>}
  </div>;
}

export function MaterialDetail({ item, extra, input, book, onClose, onEdit, onEvidence }: {
  item: PetMaterial; extra: PetExtra; input: PetInput; book: PreparationBook;
  onClose: () => void; onEdit: () => void; onEvidence: (ids?: string[]) => void;
}) {
  const { t } = useTC();
  const old = book.notebook.notes[item.id];
  const [draft, setDraft] = useState({ number: old?.number || "", issuedOn: old?.issuedOn || "", expiresOn: old?.expiresOn || "", note: old?.note || "" });
  const [message, setMessage] = useState("");
  const policyIds = materialPolicyIds(extra, item);
  return <Drawer open title={"材料文件夹 · " + item.label} subtitle="资料、个人补录与规则依据分开保存。" onClose={onClose}>
    <div className="journey-stack prep-material-detail">
      <span className={"prep-status " + item.status}>{t(MATERIAL_STATUS[item.status])}</span>
      <p className="j-notice">{t(item.note || "请核对原件与现场要求。")}</p>
      <h2>{t("当前档案记录")}</h2>
      <dl className="prep-detail-fields">{materialFields(input, item.id).map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{t(value)}</dd></div>)}</dl>
      {item.due && <p className="prep-date-note">{t(item.id === "health-cert" ? "办理窗口起点" : "规则给出的日期参考")}：{item.due}</p>}
      <button className="j-button" onClick={onEdit}><JourneyIcon name="edit" size={17} />{t("补充旅行档案")}</button>
      <div className="prep-section-title"><h2>{t("个人补录")}</h2><span>{t("仅保存在本机")}</span></div>
      <form className="prep-note-form" onSubmit={event => {
        event.preventDefault();
        if (draft.issuedOn && draft.expiresOn && draft.expiresOn < draft.issuedOn) { setMessage("有效期不能早于签发日期。"); return; }
        book.saveNote(item.id, { ...draft, updatedAt: new Date().toISOString() } as MaterialNote);
        setMessage("个人记录已收好。材料规则状态不会因此自动变为已通过。");
      }}>
        <label>{t("编号或办理凭据（可选）")}<input className="input" value={draft.number} maxLength={100} onChange={event => setDraft({ ...draft, number: event.target.value })} /></label>
        <div className="prep-form-dates"><label>{t("签发日期（可选）")}<input className="input" type="date" value={draft.issuedOn} onChange={event => setDraft({ ...draft, issuedOn: event.target.value })} /></label>
          <label>{t("有效期至（可选）")}<input className="input" type="date" value={draft.expiresOn} onChange={event => setDraft({ ...draft, expiresOn: event.target.value })} /></label></div>
        <label>{t("备注 / 官方咨询结果")}<textarea className="input" rows={3} maxLength={800} value={draft.note} placeholder={t("可记录办理地点、咨询时间及答复，仍需保留原件。")} onChange={event => setDraft({ ...draft, note: event.target.value })} /></label>
        <button type="submit" className="j-button primary" disabled={!book.editable}>{t("收好个人记录")}</button>
      </form>
      {old?.updatedAt && <p className="prep-muted">{t("上次补录")} · {new Date(old.updatedAt).toLocaleString()}</p>}
      <p className="prep-muted">{t("个人补录不替代官方证明；日期或相关档案改变后，请重新核对原件。")}</p>
      {message && <p className="j-notice" role="status">{t(message)}</p>}
      {!book.editable && <p className="j-notice amber">{t("当前为只读状态；请等待本档案测算完成，或先退出预置示例。")}</p>}
      <button className="j-button" onClick={() => onEvidence(policyIds.length ? policyIds : undefined)}><JourneyIcon name="book" size={17} />{t("查看此项核验依据")}</button>
    </div>
  </Drawer>;
}
