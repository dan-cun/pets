import type { PetExtra, PetInput, PetMaterial, PetTouchpoint } from "@baybridge/shared";

export const MATERIAL_STATUS = { have: "已记录", missing: "待补充", expired: "已过期", pending: "待核实" } as const;
export const MATERIAL_FIELD_KEYS: Record<string, string[]> = {
  "travel-date": ["travelDate", "purpose", "transport"],
  "chip-scan": ["chip.id", "chip.standard", "chip.readOk", "chip.implantedOn"],
  "rabies-record": ["rabies.firstShotOn", "rabies.latestShotOn", "chip.id", "chip.implantedOn"],
  "titer-report": ["titer.sampledOn", "titer.valueIuMl", "titer.lab"],
  vaccines: ["vaccinesUpToDate"],
};
export const PREPARATION_STAGES = [
  { id: "profile", title: "建档", icon: "pet" },
  { id: "conditions", title: "确认条件", icon: "book" },
  { id: "procedures", title: "办理手续", icon: "edit" },
  { id: "check", title: "出发检查", icon: "customs" },
  { id: "return", title: "回程准备", icon: "home" },
] as const;
export type PreparationStage = (typeof PREPARATION_STAGES)[number]["id"];
export interface MaterialNote { number: string; issuedOn: string; expiresOn: string; note: string; updatedAt: string }
export interface PreparationNotebook {
  notes: Record<string, MaterialNote>;
  checks: Record<string, string>;
  steps: Record<string, string>;
  lastPolicyVersion: string;
  crossingStep: number;
}
export const emptyNotebook = (): PreparationNotebook => ({ notes: {}, checks: {}, steps: {}, lastPolicyVersion: "", crossingStep: 0 });
export function materialCounts(extra: PetExtra | null) {
  const counts = { have: 0, missing: 0, expired: 0, pending: 0, total: extra?.materials.length ?? 0 };
  for (const item of extra?.materials ?? []) counts[item.status] += 1;
  return counts;
}
export function materialSummary(extra: PetExtra | null) {
  if (!extra) return "尚待测算，请先补充资料";
  const c = materialCounts(extra);
  return c.have + " 项已记录 · " + c.missing + " 项待补充 · " + c.pending + " 项待核实 · " + c.expired + " 项已过期";
}
export function materialFields(input: PetInput, id: string): [string, string][] {
  const unspecified = "尚未记录";
  if (id === "chip-scan") return [["芯片号", input.chip.id || unspecified], ["芯片制式", input.chip.standard === "iso11784_11785" ? "ISO 11784/11785" : input.chip.standard === "avids" ? "AVIDs" : "未确认"], ["植入日期", input.chip.implantedOn || unspecified], ["读取情况", input.chip.readOk === true ? "已记录可读取" : input.chip.readOk === false ? "读取有问题" : "未确认"]];
  if (id === "rabies-record") return [["首针日期", input.rabies.firstShotOn || unspecified], ["最近一针", input.rabies.latestShotOn || unspecified], ["关联芯片", input.chip.id || unspecified]];
  if (id === "titer-report") return [["采血日期", input.titer.sampledOn || unspecified], ["抗体滴度", input.titer.valueIuMl === undefined ? unspecified : input.titer.valueIuMl + " IU/ml"], ["检测实验室", input.titer.lab || unspecified]];
  if (id === "vaccines") return [["全面免疫记录", input.vaccinesUpToDate === true ? "已填写在有效期内" : input.vaccinesUpToDate === false ? "已填写未齐备" : "未确认"]];
  return [["计划出发日", input.travelDate || "尚未确定"], ["记录方式", "在下方补充个人记录，规则状态仍以测算结果为准"]];
}
export function materialPolicyIds(extra: PetExtra, item: PetMaterial): string[] {
  const keywords: Record<string, string[]> = {
    "chip-scan": ["chip"], "rabies-record": ["rabies", "chip-order"], "titer-report": ["titer"],
    vaccines: ["vaccin"], "health-cert": ["cert-window"], "entry-permit": ["permit", "quarantine"],
    "port-booking": ["port"], "return-cert": ["exit-cert", "cn-entry"], "hk-exit-cert": ["exit-cert"],
    "hk-endorsement": ["endorsement", "exit-cert"], "mo-exit-cert": ["exit-cert"],
  };
  return extra.policyRefs.filter(ref => (keywords[item.id] ?? []).some(key => ref.id.includes(key))).map(ref => ref.id);
}
export function materialFingerprint(item: PetMaterial, input: PetInput, extra: PetExtra, note?: MaterialNote) {
  return JSON.stringify({ item, route: input.route, species: input.species, date: input.travelDate, version: extra.asOf, fields: materialFields(input, item.id), note });
}
export function stepFingerprint(step: PetTouchpoint, input: PetInput, extra: PetExtra) {
  return JSON.stringify({ step, date: input.travelDate, route: input.route, species: input.species, version: extra.asOf });
}
export interface NextTask { title: string; detail: string; when: string; place: string; stage: PreparationStage; materialId?: string; policyIds: string[] }
export function nextTask(extra: PetExtra | null, input: PetInput): NextTask {
  if (!input.travelDate) return { title: "先确认这趟旅行的出发日期", detail: "确定日期后，才能把办理窗口排进日历。也可以先填写已有的芯片和疫苗记录。", when: "日期未定", place: "旅行档案", stage: "profile", policyIds: [] };
  if (!extra) return { title: "补充档案，生成专属准备清单", detail: "先收好芯片、疫苗和行程信息。", when: input.travelDate, place: "旅行档案", stage: "profile", policyIds: [] };
  const risk = extra.redlines.find(line => line.severity === "danger");
  if (risk) return { title: risk.title, detail: risk.detail, when: "安排出发前先处理", place: "条件核对", stage: "conditions", policyIds: risk.policyIds };
  const rank = { expired: 0, missing: 1, pending: 2, have: 3 };
  const item = [...extra.materials].sort((a, b) => rank[a.status] - rank[b.status]).find(material => material.status !== "have");
  if (item) return {
    title: (item.status === "expired" ? "更新" : item.status === "pending" ? "核实" : "补充") + item.label,
    detail: item.note || "核对办理要求与原件，再记录进度。",
    when: item.due ? (item.id === "health-cert" ? "窗口起点 " : "日期参考 ") + item.due : "办理时间待确认",
    place: item.id === "chip-scan" || item.id === "rabies-record" || item.id === "titer-report" || item.id === "vaccines" ? "先完善档案，再向办理机构核对" : extra.touchpoints.find(step => step.docs.some(doc => item.label.includes(doc) || doc.includes(item.label)))?.place || "请向相关办理机构确认",
    materialId: item.id, stage: item.status === "pending" ? "conditions" : "profile", policyIds: materialPolicyIds(extra, item),
  };
  return { title: "出发前，再核对一次原件", detail: "资料已有记录，按环节检查原件和现场要求。", when: input.travelDate, place: "出发检查室", stage: "check", policyIds: [] };
}
export function downloadLocalFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function downloadOfflineGuide(extra: PetExtra, input: PetInput, name: string, route: string) {
  const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
  const steps = extra.touchpoints.map(step => "<section><h2>" + esc(step.seq + ". " + step.title) + "</h2><p>地点：" + esc(step.place) + "</p><p>日期窗口：" + esc(step.window ? step.window.from + " 至 " + step.window.to : "待官方确认") + "</p><ul>" + step.docs.map(doc => "<li>" + esc(doc) + "</li>").join("") + "</ul>" + (step.pending ? "<strong>本环节有待核要求，须向官方确认。</strong>" : "") + "</section>").join("");
  const materials = extra.materials.map(item => "<li><strong>" + esc(item.label) + " · " + esc(MATERIAL_STATUS[item.status]) + "</strong><p>" + esc(item.note || "") + "</p></li>").join("");
  const contacts = extra.pending.map(item => "<li>" + esc(item.topic) + " — <a href=\"tel:" + item.hotline.replace(/[^\d+]/g, "") + "\">" + esc(item.hotline) + "</a></li>").join("");
  const html = "<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>携宠出发行动卡</title><style>body{max-width:760px;margin:24px auto;padding:0 20px;font:17px/1.8 system-ui;color:#44362d;background:#fff9ed}section{padding:16px;margin:18px 0;border:1px solid #d6c5ac;border-radius:16px}h1{font-size:28px}h2{font-size:22px}li{margin:10px 0}strong{color:#855327}a{color:#345e54}@media print{body{background:white}}</style><h1>" + esc(name) + "的出发行动卡</h1><p>" + esc(route) + " · 计划出发：" + esc(input.travelDate || "未定") + "</p><p>保存于 " + esc(new Date().toLocaleDateString()) + " · 规则依据日期 " + esc(extra.asOf) + "</p><strong>离线留存，仅供个人准备；不是通关许可。请重新核对政策与原件。</strong><p>" + esc(materialSummary(extra)) + "</p>" + steps + "<section><h2>材料清单</h2><ul>" + materials + "</ul></section><section><h2>待核事项与官方联系方式</h2><ul>" + contacts + "</ul></section></html>";
  downloadLocalFile(new Blob([html], { type: "text/html;charset=utf-8" }), "宠物行李箱-离线行动卡.html");
}
