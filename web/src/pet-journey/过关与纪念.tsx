import { workspaceLocalStorage } from "../lib/游客空间";
import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import type { PetExtra, PetInput } from "@baybridge/shared";
import { Drawer } from "../components/shared/Drawer";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";
import { CheckRoom } from "./实景小屋";
import { RecordSummary } from "./准备共用";
import { downloadLocalFile, downloadOfflineGuide, materialCounts, materialSummary } from "./准备模型";
import type { PreparationBook } from "./准备手账";
import type { DogAppearanceId } from "./狗狗外观";

function MemoryPet({ species, dogAppearance }: { species: "cat" | "dog"; dogAppearance: DogAppearanceId }) {
  const [failed, setFailed] = useState(false);
  let skin = "black";
  try { const value = workspaceLocalStorage.getItem("bb.pet.skin.v1"); if (value && ["black", "calico", "tuxedo", "fluffy", "blue"].includes(value)) skin = value; } catch { /* 默认外观 */ }
  return species === "cat" && !failed ? <img src={import.meta.env.BASE_URL + "assets/cats/" + skin + "/portrait.webp"} alt="猫咪准备纪念" onError={() => setFailed(true)} /> : <PetFigure species={species} dogAppearance={dogAppearance} mood="idle" />;
}
function MemoryCard({ name, route, extra, input, dogAppearance }: { name: string; route: string; extra: PetExtra; input: PetInput; dogAppearance: DogAppearanceId }) {
  const { t } = useTC();
  const ref = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  return <section className="prep-paper-card prep-memory-section"><h2>{t("为认真准备的我们，留张纪念")}</h2>
    <div className="prep-memory-card" ref={ref}>
      <span>PET SUITCASE · A LITTLE JOURNEY</span><h3>{t(name)}{t("的准备纪念")}</h3><p>{t(route)}</p>
      <div className="prep-memory-portrait"><MemoryPet species={input.species} dogAppearance={dogAppearance} /></div>
      <strong>{t("本次个人核对已完成")}</strong><p>{t(materialSummary(extra))}</p>
      <small>{new Date().toLocaleDateString()} · {t("准备路上的小纪念，非通关凭证")}</small>
    </div>
    <button className="j-button primary" disabled={saving} onClick={async () => {
      if (!ref.current) return;
      setSaving(true); setMessage("");
      try {
        const url = await toPng(ref.current, { pixelRatio: 2, backgroundColor: "#fff4dc", skipFonts: true });
        const response = await fetch(url);
        downloadLocalFile(await response.blob(), "宠物行李箱-准备纪念.png");
        setMessage("纪念图已生成，已发起保存。");
      } catch { setMessage("这次没有生成成功，请稍后重试；个人核对记录仍然保留。"); }
      finally { setSaving(false); }
    }}><JourneyIcon name="share" size={18} />{t(saving ? "正在生成纪念…" : "保存纪念合照")}</button>
    {message && <p role="status" className="prep-muted">{t(message)}</p>}
  </section>;
}
export function DepartureCheck({ extra, input, name, route, mood, dogAppearance, book, onMaterial, onCrossing, onMaterials }: {
  extra: PetExtra; input: PetInput; name: string; route: string; mood: "idle" | "checking" | "pass" | "alert"; dogAppearance: DogAppearanceId; book: PreparationBook;
  onMaterial: (id: string) => void; onCrossing: () => void; onMaterials: () => void;
}) {
  const { t } = useTC();
  const checked = extra.materials.filter(item => book.isChecked(item)).length;
  const done = extra.materials.length > 0 && checked === extra.materials.length;
  const counts = materialCounts(extra);
  return <div className="journey-stack">
    <section className="prep-check-intro"><div><span className="prep-kicker">{t("临行前的小仪式")}</span><h2>{t("把原件与提醒，再确认一遍")}</h2><p>{t("这是个人核对，不是证件识别、海关预审或放行结果。")}</p></div><button className="j-button primary" onClick={onCrossing}>{t("打开过关模式")}<JourneyIcon name="arrow" size={17} /></button></section>
    <CheckRoom species={input.species} mood={mood} dogAppearance={dogAppearance} />
    <RecordSummary extra={extra} compact />
    <section className="prep-paper-card"><div className="prep-section-title"><h2>{t("逐项核对原件")}</h2><strong>{checked} / {extra.materials.length}</strong></div>
      <p className="prep-muted">{t("勾选表示你已查看该项要求和手头原件，不能改变下方材料的规则状态。相关资料或政策版本改变后，会要求重新核对。")}</p>
      {extra.materials.map(item => <div className="prep-check-row" key={item.id}>
        <label className="prep-personal-check"><input type="checkbox" disabled={!book.editable} checked={book.isChecked(item)} onChange={() => book.toggleCheck(item)} /><span>{t("我已核对")} · {t(item.label)}</span></label>
        <button className={"prep-status " + item.status} aria-label={t("查看") + item.label + t("详情")} onClick={() => onMaterial(item.id)}>{t(({ have: "已记录", missing: "待补充", expired: "已过期", pending: "待核实" })[item.status])} ↗</button>
      </div>)}
      {done && <p className="j-notice" role="status">{t("个人核对完成，感谢你为它认真准备。")}{counts.missing + counts.expired + counts.pending > 0 && " " + t("仍有缺项或待核要求，不能据此判断可通关。")}</p>}
      <div className="prep-button-row"><button className="j-button" onClick={onMaterials}>{t("回材料行李箱")}</button><button className="j-button" onClick={() => downloadOfflineGuide(extra, input, name, route)}>{t("保存离线行动卡")}</button></div>
    </section>
    {done && <MemoryCard name={name} route={route} extra={extra} input={input} dogAppearance={dogAppearance} />}
  </div>;
}
export function CrossingMode({ extra, input, name, route, book, onMaterial, onMaterials, onEvidence, onPending }: {
  extra: PetExtra; input: PetInput; name: string; route: string; book: PreparationBook;
  onMaterial: (id: string) => void; onMaterials: () => void; onEvidence: (ids?: string[]) => void; onPending: () => void;
}) {
  const { t } = useTC();
  const index = Math.min(book.notebook.crossingStep, Math.max(0, extra.touchpoints.length - 1));
  const step = extra.touchpoints[index];
  if (!step) return <p className="j-notice">{t("当前没有可展示的环节，请回准备页重新测算。")}</p>;
  const contacts = extra.pending.filter(item => item.policyIds.some(id => step.policyIds.includes(id)));
  return <div className="prep-crossing journey-stack">
    <p className="prep-crossing-notice">{t("现场助手 · 个人记录，不代表官方放行")}</p>
    <div className="prep-crossing-pager" role="group" aria-label={t("切换过关环节")}>{extra.touchpoints.map((item, itemIndex) => <button key={item.seq} aria-pressed={index === itemIndex} disabled={!book.editable} onClick={() => book.setCrossingStep(itemIndex)}>{itemIndex + 1}{book.isStepDone(item) ? " ✓" : ""}</button>)}</div>
    <article className="prep-crossing-card" aria-live="polite">
      <span className="prep-kicker">{t("当前环节")} {index + 1} / {extra.touchpoints.length}</span><h2>{t(step.title)}</h2>
      <dl className="prep-task-meta"><div><dt>{t("去哪里")}</dt><dd>{t(step.place)}</dd></div><div><dt>{t("日期窗口")}</dt><dd>{step.window ? step.window.from + " — " + step.window.to : t("待官方确认，请先核实预约与办公时间")}</dd></div></dl>
      <h3>{t("拿出这些材料")}</h3><ul className="prep-crossing-docs">{step.docs.map(doc => {
        const material = extra.materials.find(item => item.label.includes(doc) || doc.includes(item.label));
        return <li key={doc}>{material ? <button onClick={() => onMaterial(material.id)}><JourneyIcon name="book" size={21} />{t(doc)} ↗</button> : <span><JourneyIcon name="book" size={21} />{t(doc)}</span>}</li>;
      })}</ul>
      <p className={"j-notice " + (step.pending ? "amber" : "")}>{t(step.pending ? "本环节仍有待核要求，请先联系官方。个人完成记录不会消除这些提醒。" : "核对正本、关联芯片和现场要求，具体办理以工作人员核验为准。")}</p>
      <div className="prep-crossing-contact">{contacts.map(contact => <a key={contact.topic} className="j-button" href={"tel:" + contact.hotline.replace(/[^\d+]/g, "")}>{t(contact.hotline)}</a>)}</div>
      <div className="prep-button-row"><button className="j-button" onClick={onMaterials}>{t("查看材料")}</button><button className="j-button" onClick={() => onEvidence(step.policyIds)}>{t("查看依据")}</button><button className="j-button" onClick={onPending}>{t("联系官方 / 查看待核")}</button></div>
      <button className={"j-button full " + (book.isStepDone(step) ? "" : "primary")} disabled={!book.editable} onClick={() => book.toggleStep(step)}>{t(book.isStepDone(step) ? "取消本环节个人完成记录" : "记录：我已走完本环节")}</button>
    </article>
    <div className="prep-stage-controls"><button className="j-button" disabled={index === 0 || !book.editable} onClick={() => book.setCrossingStep(index - 1)}>{t("上一环节")}</button><button className="j-button primary" disabled={index === extra.touchpoints.length - 1 || !book.editable} onClick={() => book.setCrossingStep(index + 1)}>{t("下一环节")}<JourneyIcon name="arrow" size={18} /></button></div>
    {index === extra.touchpoints.length - 1 && <p className="j-notice">{t("已看到最后一个环节。请确认实际办理结果，不要将个人打勾当成通关凭证。")}</p>}
    <button className="j-button full" onClick={() => downloadOfflineGuide(extra, input, name, route)}><JourneyIcon name="share" size={19} />{t("保存离线行动卡")}</button>
    <p className="prep-muted">{t("离线卡包含当前环节、材料、官方联系方式及依据日期，无需登录即可保存。")}</p>
  </div>;
}
export function PendingMailbox({ extra, onClose, onEvidence }: { extra: PetExtra | null; onClose: () => void; onEvidence: (ids?: string[]) => void }) {
  const { t } = useTC();
  return <Drawer open title="小屋信箱 · 待核事项" onClose={onClose}>
    <div className="journey-stack"><p className="j-notice">{t("这里显示当前规则包的待核要求，不是实时政策通知。")}{extra && " " + t("规则依据日期") + "：" + extra.asOf}</p>
      {!extra && <p>{t("先完善档案并测算，才能整理这趟行程的待核事项。")}</p>}
      {extra?.pending.map(item => <article className="prep-paper-card" key={item.topic}><span className="prep-status pending">{t("待官方确认")}</span><h2>{t(item.topic)}</h2><a className="j-button" href={"tel:" + item.hotline.replace(/[^\d+]/g, "")}>{t(item.hotline)}</a><button className="j-text-button" onClick={() => onEvidence(item.policyIds)}>{t("查看依据")} ↗</button></article>)}
      {extra && !extra.pending.length && <p>{t("当前规则包没有单列待核项；出发前仍须确认最新要求。")}</p>}
    </div>
  </Drawer>;
}
