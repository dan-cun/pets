import type { ReactNode } from "react";
import type { PetExtra, PetInput } from "@baybridge/shared";
import { useTC } from "../lib/tc";
import { JourneyIcon, PetFigure } from "./场景插画";
import { PREPARATION_STAGES, materialCounts, type PreparationStage } from "./准备模型";
import { PreparationVerdict, RecordSummary } from "./准备共用";
import type { PreparationBook } from "./准备手账";
import { TravelSticker, type StickerKind } from "./旅行手作";

const STAGE_STICKERS: StickerKind[] = ["passport", "health", "calendar", "suitcase", "home"];

export function PreparationStages({ stage, onStage }: { stage: PreparationStage; onStage: (stage: PreparationStage) => void }) {
  const { t } = useTC();
  return <nav className="prep-stages" aria-label={t("五个准备阶段")}>{PREPARATION_STAGES.map((item, index) =>
    <button key={item.id} aria-current={stage === item.id ? "step" : undefined} onClick={() => onStage(item.id)}>
      <TravelSticker kind={STAGE_STICKERS[index] ?? "passport"} /><span>{String(index + 1).padStart(2, "0")}</span><strong>{t(item.title)}</strong>
    </button>)}</nav>;
}
export function PreparationPlan({ stage, onStage, extra, input, name, book, onEdit, onMaterial, onMaterials, onCheck, onCrossing, onEvidence, landingChecked, onReturnToggle, references }: {
  stage: PreparationStage; onStage: (stage: PreparationStage) => void; extra: PetExtra; input: PetInput; name: string; book: PreparationBook;
  onEdit: () => void; onMaterial: (id: string) => void; onMaterials: () => void; onCheck: () => void; onCrossing: () => void; onEvidence: (ids?: string[]) => void;
  landingChecked: string[]; onReturnToggle: (id: string) => void; references?: ReactNode;
}) {
  const { t } = useTC();
  const counts = materialCounts(extra);
  const index = PREPARATION_STAGES.findIndex(item => item.id === stage);
  const outbound = input.route === "mainland-hk" || input.route === "mainland-macau";
  const returnSteps = outbound ? extra.touchpoints.slice(-2) : extra.touchpoints;
  const returnTasks = [
    { id: "stay", text: "确认住宿允许携宠，准备安置空间" },
    { id: "records", text: "保留证书、疫苗记录与当地兽医联系方式" },
    { id: "return", text: outbound ? "按实际回程日期，向机构确认出证与预约" : "如需返回港澳，另行核对再入境要求" },
    ...(input.species === "dog" ? [{ id: "dog", text: "向目的地官方确认犬只登记、牵引与交通要求" }] : []),
  ];
  return <div className="journey-stack prep-plan">
    <PreparationStages stage={stage} onStage={onStage} />
    {stage === "profile" && <section className="prep-paper-card">
      <span className="prep-kicker">{t("01 / 旅行档案")}</span><h2>{t("先认识这位小旅伴")}</h2>
      <div className="prep-passport"><span className="prep-passport-pet"><PetFigure species={input.species} /></span><div><strong>{t(name)}</strong><p>{t(input.species === "dog" ? "狗狗" : "猫咪")} · {input.petCount} {t("只同行")} · {t(input.breed || "实际品种尚未填写")}</p></div></div>
      <dl className="prep-detail-fields"><div><dt>{t("出发日期")}</dt><dd>{input.travelDate || t("尚未确定")}</dd></div><div><dt>{t("芯片记录")}</dt><dd>{input.chip.id || t("待补充")}</dd></div><div><dt>{t("最近狂犬疫苗")}</dt><dd>{input.rabies.latestShotOn || t("待补充")}</dd></div></dl>
      <p>{t("已有的记录先填好，系统会重新测算时间和缺项。")}</p><button className="j-button primary" onClick={onEdit}>{t("编辑这趟旅行的资料")}<JourneyIcon name="edit" size={17} /></button>
      <button className="j-text-button" onClick={onMaterials}>{t("查看需要准备哪些材料")} ↗</button>
    </section>}
    {stage === "conditions" && <>
      <PreparationVerdict extra={extra} />
      <div className="prep-metric-row"><div><span>{t("规则估算最早日期")}</span><strong>{extra.feasibility.earliestDate}</strong></div><div><span>{t("硬性风险")}</span><strong>{extra.redlines.filter(item => item.severity === "danger").length} {t("项")}</strong></div><div><span>{t("待官方核实")}</span><strong>{extra.pending.length} {t("项")}</strong></div></div>
      <section className="prep-paper-card"><h2>{t("先处理这些限制")}</h2>{!extra.redlines.length && <p>{t("当前规则未检出红黄线，材料与现场手续仍需逐项核对。")}</p>}
        {extra.redlines.map(line => <details className={"prep-risk " + line.severity} key={line.code}><summary>{t(line.title)}</summary><p>{t(line.detail)}</p><button className="j-text-button" onClick={() => onEvidence(line.policyIds)}>{t("查看依据")} ↗</button></details>)}
        {extra.feasibility.reasons.map(reason => <p className="prep-muted" key={reason.code}>{t(reason.text)}</p>)}
      </section>
      <section className="prep-paper-card"><h2>{t("需要问问官方的事")}</h2>{extra.pending.length ? extra.pending.map(item => <div className="prep-pending-item" key={item.topic}><span className="prep-status pending">{t("待核实")}</span><p>{t(item.topic)}</p><a className="j-text-button" href={"tel:" + item.hotline.replace(/[^\d+]/g, "")}>{t(item.hotline)}</a><button className="j-text-button" onClick={() => onEvidence(item.policyIds)}>{t("依据")}</button></div>) : <p>{t("当前规则包没有单列待核项，出发前仍建议向办理机构确认。")}</p>}</section>
    </>}
    {stage === "procedures" && <>
      <section className="prep-paper-card"><span className="prep-kicker">{t("03 / 办理日程")}</span><h2>{t("把每道手续，排进日程")}</h2><p>{t("展开一项，看现在做什么、什么时候做、去哪里做。")}</p><span className="prep-muted">{book && extra.touchpoints.filter(step => book.isStepDone(step)).length} / {extra.touchpoints.length} {t("项个人办理记录")}</span></section>
      {extra.touchpoints.map(step => <details key={step.seq} className="prep-procedure"><summary><span className="prep-step-number">{step.seq}</span><span><strong>{t(step.title)}</strong><small>{step.window ? step.window.from + " — " + step.window.to : t("时间窗口待确认")}</small></span><span className="prep-step-symbol">{book.isStepDone(step) ? "✓" : "＋"}</span></summary>
        <div className="prep-procedure-body"><dl className="prep-task-meta"><div><dt>{t("现在做")}</dt><dd>{t("核对并备齐下列原件，再确认办理方式。")}</dd></div><div><dt>{t("什么时候")}</dt><dd>{step.window ? t("规则给出的窗口") + "：" + step.window.from + " — " + step.window.to : t("请向机构确认，不能推定为全天可办")}</dd></div><div><dt>{t("去哪里")}</dt><dd>{t(step.place)}</dd></div></dl>
          <div className="prep-doc-chips">{step.docs.map(doc => {
            const material = extra.materials.find(item => item.label.includes(doc) || doc.includes(item.label));
            return material ? <button key={doc} onClick={() => onMaterial(material.id)}>{t(doc)} ↗</button> : <span key={doc}>{t(doc)}</span>;
          })}</div>
          {step.pending && <p className="j-notice amber">{t("本环节有待核要求，办之前请先向官方确认。")}</p>}
          <button className="j-text-button" onClick={() => onEvidence(step.policyIds)}>{t("查看该环节依据")} ↗</button>
          <label className="prep-personal-check"><input type="checkbox" disabled={!book.editable} checked={book.isStepDone(step)} onChange={() => book.toggleStep(step)} /><span>{t("个人记录：我已办理或咨询本环节")}<small>{t("不代表官方审批或检疫通过。")}</small></span></label>
        </div>
      </details>)}
    </>}
    {stage === "check" && <section className="prep-paper-card"><span className="prep-kicker">{t("04 / 临行前")}</span><h2>{t("把原件与提醒，再过一遍")}</h2><RecordSummary extra={extra} compact />
      <p>{t("先进入检查室逐项核对，临近口岸时切换到大字过关模式。")}</p><div className="prep-button-row"><button className="j-button primary" onClick={onCheck}>{t("进入出发检查室")}</button><button className="j-button" onClick={onCrossing}>{t("打开过关模式")}</button></div>
      <p className="prep-muted">{counts.missing + counts.expired > 0 ? t("仍有缺失或过期材料，请先补齐；打开过关模式不会改变规则结论。") : t("现场仍须核验原件，个人打勾不能代替审批。")}</p>
    </section>}
    {stage === "return" && <>
      <section className="prep-paper-card"><span className="prep-kicker">{t("05 / 回程与落地")}</span><h2>{t(outbound ? "回来这一路，也提前准备" : "到达之后，慢慢安顿好")}</h2>
        {returnSteps.map(step => <details className="prep-return-step" key={step.seq}><summary>{t(step.title)}</summary><p>{t(step.place)}</p><p>{t(step.docs.join(" · "))}</p><button className="j-text-button" onClick={() => onEvidence(step.policyIds)}>{t("查看依据")}</button></details>)}
        <p className="j-notice amber">{t("回程日期未单独建模，请按实际返回日期向出证机构确认，不能沿用首程日期窗口。")}</p>
      </section>
      <section className="prep-paper-card"><h2>{t("落地后的小清单")}</h2><p className="prep-muted">{t("这些是个人提醒，不代替目的地的登记或准入要求。")}</p>{returnTasks.map(item => <label key={item.id} className="prep-personal-check"><input type="checkbox" checked={landingChecked.includes(input.route + ":" + input.species + ":" + item.id)} onChange={() => onReturnToggle(item.id)} /><span>{t(item.text)}</span></label>)}</section>
    </>}
    <div className="prep-stage-controls"><button className="j-button" disabled={index === 0} onClick={() => onStage(PREPARATION_STAGES[index - 1]!.id)}>{t("上一步")}</button>
      {index < PREPARATION_STAGES.length - 1 ? <button className="j-button primary" onClick={() => onStage(PREPARATION_STAGES[index + 1]!.id)}>{t("下一阶段")}<JourneyIcon name="arrow" size={17} /></button> : <button className="j-button primary" onClick={onCheck}>{t("回到出发检查")}</button>}</div>
    {references}
  </div>;
}
