import { randomUUID } from 'node:crypto';
import {
  JOURNEY_STAGES, JourneyRecordsSchema, type JourneyRecords, type JourneyStage,
  type PetExtra, type PetInput, type PetJourney, type JourneyPhoto,
} from '@baybridge/shared';
import { db } from './db.js';
import { getModule } from './registry.js';
import { getRoutePack, makeRuleBook, sharedPack } from '../modules/pet/policy/loader.js';
import { diffDays } from '../modules/pet/solver/date.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS pet_journeys (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_pet_journeys_owner ON pet_journeys(owner_id, updated_at DESC);
  CREATE TABLE IF NOT EXISTS journey_photos (
    id TEXT PRIMARY KEY, journey_id TEXT NOT NULL, owner_id TEXT NOT NULL,
    stage TEXT NOT NULL, caption TEXT NOT NULL, mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL, created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_journey_photos_owner ON journey_photos(owner_id, journey_id, created_at);
`);

export type StoredJourney = Omit<PetJourney, 'gate' | 'quarantineStatus' | 'arrived'>;
export class JourneyError extends Error {
  constructor(public code: string, public status: 400 | 404 | 409 | 413 | 415 | 422 | 429, message: string) { super(message); }
}
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function version(input: PetInput) {
  const pack = getRoutePack(input.route);
  return `${pack.packId}@${pack.version}/${sharedPack.version}`;
}
export function calculateJourney(input: PetInput): PetExtra {
  return getModule('pet').calculate(input, { fxRateHkdToRmb: 0.92 }).extra!.pet as PetExtra;
}
function policyQuarantineStatus(j: StoredJourney): 'unknown' | 'required' | 'not_required' {
  const rules = makeRuleBook(j.input.route);
  const id = j.input.route === 'mainland-hk' ? 'hk-quarantine-days' : j.input.route === 'mainland-macau' ? 'mo-quarantine-free' : 'cn-designated-no-quarantine';
  const rule = rules.get(id);
  if (!rule || rule.status !== 'confirmed') return 'unknown';
  const days = rules.num(id, j.input.route === 'mainland-hk' ? 'days' : 'quarantineDays');
  if (days === undefined) return 'unknown';
  const effective = rules.text(id, 'effectiveFrom');
  if (effective && (!j.input.travelDate || j.input.travelDate < effective)) return 'unknown';
  if (days > 0) return 'required';
  return 'not_required';
}
export function quarantineStatus(j: StoredJourney): PetJourney['quarantineStatus'] {
  const policy = policyQuarantineStatus(j);
  // An actual observation order always keeps the journey open. A user's exemption
  // statement cannot erase a mandatory or unknown policy requirement.
  if (policy === 'required' || j.records.actualQuarantine === 'required') return j.completedStages.includes('quarantine') ? 'released' : 'required';
  if (policy === 'unknown') return 'unknown';
  return j.records.actualQuarantine === 'not_required' ? 'not_required' : 'unknown';
}
const healthIds = new Set(['chip-scan', 'rabies-record', 'titer-report', 'vaccines']);
export function journeyMaterials(j: StoredJourney) {
  return calculateJourney(j.input).materials.filter(item => item.id !== 'return-cert');
}
function healthReasons(j: StoredJourney): string[] {
  const input = j.input;
  const extra = calculateJourney(input);
  const rules = makeRuleBook(input.route);
  const reasons = extra.materials.filter(item => healthIds.has(item.id) && item.status !== 'have').map(item => `${item.label}：${item.status === 'expired' ? '已过期' : '请补充有效资料'}`);
  reasons.push(...extra.redlines.filter(line => line.severity === 'danger' && !(input.route.startsWith('mainland-') && line.code === 'PARTY_TOO_SMALL')).map(line => line.title));
  if (input.chip.readOk !== true) reasons.push('请确认芯片可以读取');
  if (!input.chip.implantedOn) reasons.push('请补充芯片植入日期');
  if (!input.rabies.firstShotOn) reasons.push('请补充狂犬首针日期');
  if (input.ageDays === undefined) reasons.push('请补充宠物日龄');
  if (input.pregnantWeeks === undefined) reasons.push('请补充怀孕情况，未怀孕填 0');
  if (input.species === 'dog' && !input.breed) reasons.push('请填写犬只品种以核对适用限制');
  if (input.route.startsWith('mainland-') && !input.titer.lab) reasons.push('请填写抗体检测实验室');
  if (input.travelDate && input.rabies.latestShotOn) {
    const age = diffDays(input.travelDate, input.rabies.latestShotOn);
    const min = rules.num('rabies-validity', 'minDaysBefore');
    const max = rules.num('rabies-validity', 'maxDaysBefore');
    if (age < 0 || (min !== undefined && age < min) || (max !== undefined && age > max)) reasons.push('狂犬疫苗与计划出发日不在适用有效窗口内');
  }
  if (input.route.startsWith('mainland-') && input.travelDate && input.titer.sampledOn) {
    const age = diffDays(input.travelDate, input.titer.sampledOn);
    const min = rules.num('titer-window', 'minDaysBefore');
    const max = rules.num('titer-window', 'maxDaysBefore');
    if (age < 0 || (min !== undefined && age < min) || (max !== undefined && age > max)) reasons.push('抗体采血与出发日不在适用等待／有效窗口内');
  }
  return reasons;
}
function documentReasons(j: StoredJourney): string[] {
  const rules = makeRuleBook(j.input.route);
  const reasons: string[] = [];
  for (const material of journeyMaterials(j).filter(item => !healthIds.has(item.id))) {
    const record = j.records.documents[material.id];
    if (!record?.confirmed) { reasons.push(`请记录已办理：${material.label}`); continue; }
    if (record.notApplicable) {
      if (material.status !== 'pending' || !record.officiallyConfirmed || !record.reference.trim()) reasons.push(`${material.label}：不适用须记录官方确认内容，不能自行免除明确要求`);
      continue;
    }
    if (material.status === 'pending' && (!record.officiallyConfirmed || !record.reference.trim())) reasons.push(`${material.label}：请记录待核事项的官方确认内容`);
    if (record.expiresOn && j.input.travelDate && record.expiresOn < j.input.travelDate) reasons.push(`${material.label}：到期日早于计划出发日`);
    if (record.issuedOn && record.expiresOn && record.issuedOn > record.expiresOn) reasons.push(`${material.label}：签发与到期日顺序错误`);
    if (['health-cert', 'hk-exit-cert', 'mo-exit-cert'].includes(material.id)) {
      if (!record.issuedOn) { reasons.push(`${material.label}：请补充签发日期`); continue; }
      if (record.issuedOn > today()) reasons.push(`${material.label}：尚未到签发日期，不能记录为已取得`);
      const ruleId = material.id === 'hk-exit-cert' ? 'hk-exit-cert-window' : j.input.route === 'mainland-hk' ? 'hk-entry-cert-window' : j.input.route === 'mainland-macau' ? 'mo-entry-cert-window' : 'cn-entry-cert-window';
      const window = rules.num(ruleId, 'days');
      if (j.input.travelDate && window !== undefined) {
        const age = diffDays(j.input.travelDate, record.issuedOn);
        if (age < 0 || age > window) reasons.push(`${material.label}：签发日不在本次行程适用窗口内`);
      }
      if ((rules.get(ruleId)?.status === 'pending' || rules.get(ruleId)?.authorityLevel === 'B') && (!record.officiallyConfirmed || !record.reference.trim())) reasons.push(`${material.label}：规划口径需记录官方确认内容`);
    }
  }
  return reasons;
}
export function stageGate(j: StoredJourney): PetJourney['gate'] {
  const reasons: string[] = [];
  const index = JOURNEY_STAGES.indexOf(j.currentStage);
  for (const stage of JOURNEY_STAGES.slice(0, index)) if (!j.completedStages.includes(stage)) reasons.push('前一阶段尚未完成');
  if (!j.input.travelDate) reasons.push('请先确认出发日期');
  if (!j.name.trim()) reasons.push('请填写宠物称呼');
  if (index >= 1 && index <= 3) reasons.push(...healthReasons(j));
  if (index >= 2 && index <= 3) reasons.push(...documentReasons(j));
  if (j.currentStage === 'departure') {
    if (!j.records.originalsConfirmed) reasons.push('请确认已核对本次所需原件');
    if (!j.records.transportConfirmed) reasons.push('请确认适用的携宠运输安排');
  }
  if (j.currentStage === 'exit' && !j.records.exitConfirmed) reasons.push('请记录实际出境办理已完成');
  if (j.currentStage === 'entry') {
    if (!j.records.entryConfirmed || !j.records.arrived) reasons.push('请记录入境办理完成且已抵达目的地');
    if (quarantineStatus(j) === 'unknown') reasons.push('检疫／隔离适用性仍待官方确认');
    if (!j.records.actualQuarantine || j.records.actualQuarantine === 'unknown') reasons.push('请记录现场实际检疫／隔离安排，尚未明确不能结束旅程');
    if (policyQuarantineStatus(j) === 'required' && j.records.actualQuarantine === 'not_required') reasons.push('当前规则明确要求隔离，个人免隔离记录不能覆盖该要求，请核实现场安排');
    if (j.records.actualEntryOn && j.records.actualEntryOn > today()) reasons.push('实际抵达日期不能晚于今天');
  }
  if (j.currentStage === 'quarantine') {
    if (!j.records.entryConfirmed || !j.records.arrived) reasons.push('尚未确认实际抵达与入境结果');
    if (!j.records.quarantineReleased) reasons.push('请记录已实际解除隔离');
    if (!j.records.quarantineReleasedOn) reasons.push('请填写实际解除隔离日期');
    else if (j.records.quarantineReleasedOn > today() || (j.records.actualEntryOn && j.records.quarantineReleasedOn < j.records.actualEntryOn)) reasons.push('解除隔离日期应在抵达之后且不得晚于今天');
    if (j.records.actualEntryOn && j.records.quarantineReleasedOn) {
      const days = makeRuleBook(j.input.route).num('hk-quarantine-days', 'days');
      if (j.input.route === 'mainland-hk' && policyQuarantineStatus(j) === 'required' && days !== undefined && diffDays(j.records.quarantineReleasedOn, j.records.actualEntryOn) < days) reasons.push(`当前规则要求至少 ${days} 天检疫，解除日期尚未达到适用期限`);
    }
    if (!j.records.quarantineReleaseReference.trim()) reasons.push('请记录解除隔离的办理依据或结果');
  }
  return { allowed: reasons.length === 0 && !j.finishedAt, reasons: [...new Set(reasons)] };
}
function publicJourney(j: StoredJourney): PetJourney {
  return { ...j, quarantineStatus: quarantineStatus(j), arrived: j.records.arrived, gate: stageGate(j) };
}
function write(owner: string, j: StoredJourney) {
  db.prepare('UPDATE pet_journeys SET payload_json = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(JSON.stringify(j), j.updatedAt, j.id, owner);
}
function invalidateLaterRecords(records: JourneyRecords, from: number): JourneyRecords {
  return {
    ...records,
    ...(from < 3 ? { originalsConfirmed: false, transportConfirmed: false } : {}),
    ...(from < 4 ? { exitConfirmed: false } : {}),
    ...(from < 5 ? { entryConfirmed: false, arrived: false, actualEntryOn: undefined, actualQuarantine: 'unknown' as const } : {}),
    ...(from < 6 ? { quarantineReleased: false, quarantineReleasedOn: undefined, quarantineReleaseReference: '' } : {}),
  };
}
function load(owner: string, id: string): StoredJourney | null {
  const row = db.prepare('SELECT payload_json FROM pet_journeys WHERE owner_id = ? AND id = ?').get(owner, id) as { payload_json: string } | undefined;
  if (!row) return null;
  const j = JSON.parse(row.payload_json) as StoredJourney;
  // Existing records did not capture the actual onsite decision: require a new
  // entry confirmation instead of inheriting a possibly premature finish.
  if (!j.records.actualQuarantine) {
    j.records.actualQuarantine = 'unknown';
    j.completedStages = j.completedStages.filter(stage => JOURNEY_STAGES.indexOf(stage) < 5);
    if (JOURNEY_STAGES.indexOf(j.currentStage) > 5) j.currentStage = 'entry';
    j.finishedAt = null; j.revision++; j.updatedAt = new Date().toISOString(); write(owner, j);
  }
  if (j.policyVersion !== version(j.input)) {
    j.currentStage = 'profile'; j.completedStages = []; j.finishedAt = null;
    j.records = invalidateLaterRecords(j.records, 0);
    j.policyVersion = version(j.input); j.revision++; j.updatedAt = new Date().toISOString();
    write(owner, j);
  }
  return j;
}
export const journeyStore = {
  get: (owner: string, id: string) => { const j = load(owner, id); return j ? publicJourney(j) : null; },
  list(owner: string) {
    const rows = db.prepare('SELECT id FROM pet_journeys WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 50').all(owner) as Array<{ id: string }>;
    return rows.map(row => publicJourney(load(owner, row.id)!));
  },
  create(owner: string, name: string, input: PetInput) {
    const count = db.prepare('SELECT COUNT(*) AS n FROM pet_journeys WHERE owner_id = ?').get(owner) as { n: number };
    if (count.n >= 50) throw new JourneyError('JOURNEY_LIMIT', 429, '最多保存 50 段旅程，请先删除不再需要的旅程。');
    const now = new Date().toISOString();
    const j: StoredJourney = { id: randomUUID(), name, input, records: JourneyRecordsSchema.parse({}), currentStage: 'profile', completedStages: [], finishedAt: null, createdAt: now, updatedAt: now, revision: 0, policyVersion: version(input) };
    db.prepare('INSERT INTO pet_journeys(id, owner_id, payload_json, updated_at) VALUES (?, ?, ?, ?)').run(j.id, owner, JSON.stringify(j), now);
    return publicJourney(j);
  },
  update(owner: string, id: string, change: { name?: string; input?: PetInput; records?: JourneyRecords; revision: number }) {
    const j = load(owner, id);
    if (!j) throw new JourneyError('NOT_FOUND', 404, '旅程不存在。');
    if (j.revision !== change.revision) throw new JourneyError('REVISION_CONFLICT', 409, '旅程已在其他页面更新，请刷新后重试。');
    let resetFrom: number = JOURNEY_STAGES.length;
    if (change.name !== undefined) j.name = change.name;
    if (change.input && JSON.stringify(change.input) !== JSON.stringify(j.input)) {
      j.input = change.input; j.policyVersion = version(j.input); resetFrom = 0;
      // Existing personal notes/photos remain; changed input must not inherit onsite completion.
      j.records = { ...j.records, exitConfirmed: false, entryConfirmed: false, arrived: false, actualEntryOn: undefined, quarantineReleased: false, quarantineReleasedOn: undefined, quarantineReleaseReference: '' };
    }
    if (change.records) {
      const old = j.records; const next = change.records;
      if (JSON.stringify(old.documents) !== JSON.stringify(next.documents) || JSON.stringify(old.policyConfirmations) !== JSON.stringify(next.policyConfirmations)) resetFrom = Math.min(resetFrom, 2);
      if (old.originalsConfirmed !== next.originalsConfirmed || old.transportConfirmed !== next.transportConfirmed) resetFrom = Math.min(resetFrom, 3);
      if (old.exitConfirmed !== next.exitConfirmed) resetFrom = Math.min(resetFrom, 4);
      if (old.entryConfirmed !== next.entryConfirmed || old.arrived !== next.arrived || old.actualEntryOn !== next.actualEntryOn || old.actualQuarantine !== next.actualQuarantine) resetFrom = Math.min(resetFrom, 5);
      if (old.quarantineReleased !== next.quarantineReleased || old.quarantineReleasedOn !== next.quarantineReleasedOn || old.quarantineReleaseReference !== next.quarantineReleaseReference) resetFrom = Math.min(resetFrom, 6);
      j.records = next;
      // An input change and records in the same request cannot retain old onsite results.
      if (resetFrom === 0) j.records = { ...next, exitConfirmed: false, entryConfirmed: false, arrived: false, actualEntryOn: undefined, quarantineReleased: false, quarantineReleasedOn: undefined, quarantineReleaseReference: '' };
    }
    if (resetFrom < JOURNEY_STAGES.length) {
      j.records = invalidateLaterRecords(j.records, resetFrom);
      j.completedStages = j.completedStages.filter(stage => JOURNEY_STAGES.indexOf(stage) < resetFrom);
      if (JOURNEY_STAGES.indexOf(j.currentStage) > resetFrom) j.currentStage = JOURNEY_STAGES[resetFrom]!;
      j.finishedAt = null;
    }
    j.revision++; j.updatedAt = new Date().toISOString(); write(owner, j);
    return publicJourney(j);
  },
  advance(owner: string, id: string, stage: JourneyStage, revision: number) {
    const j = load(owner, id);
    if (!j) throw new JourneyError('NOT_FOUND', 404, '旅程不存在。');
    if (j.revision !== revision) throw new JourneyError('REVISION_CONFLICT', 409, '旅程已更新，请刷新后重试。');
    if (j.currentStage !== stage || j.finishedAt) throw new JourneyError('STAGE_LOCKED', 409, '只能推进当前未完成的阶段。');
    const gate = stageGate(j);
    if (!gate.allowed) throw new JourneyError('GATE_BLOCKED', 422, gate.reasons.join('；'));
    if (stage === 'entry' && !j.records.actualEntryOn) j.records.actualEntryOn = today();
    j.completedStages = [...new Set([...j.completedStages, stage])];
    if ((stage === 'entry' && quarantineStatus(j) === 'not_required') || stage === 'quarantine') j.finishedAt = new Date().toISOString();
    else j.currentStage = JOURNEY_STAGES[JOURNEY_STAGES.indexOf(stage) + 1]!;
    j.revision++; j.updatedAt = new Date().toISOString(); write(owner, j);
    return publicJourney(j);
  },
};

export interface StoredPhoto extends JourneyPhoto { ownerId: string }
export function readPhotos(owner: string, journeyId: string): JourneyPhoto[] {
  const rows = db.prepare('SELECT id, journey_id, stage, caption, mime_type, byte_size, created_at FROM journey_photos WHERE owner_id = ? AND journey_id = ? ORDER BY created_at, id').all(owner, journeyId) as Array<{ id: string; journey_id: string; stage: JourneyStage; caption: string; mime_type: JourneyPhoto['mimeType']; byte_size: number; created_at: string }>;
  return rows.map(row => ({ id: row.id, journeyId: row.journey_id, stage: row.stage, caption: row.caption, mimeType: row.mime_type, size: row.byte_size, createdAt: row.created_at }));
}
