import { z } from 'zod';
import { PetInputSchema, type PetInput } from './pet.js';

export const ReadinessAnswerSchema = z.enum(['yes', 'no', 'unknown']);
export type ReadinessAnswer = z.infer<typeof ReadinessAnswerSchema>;
export const ReadinessAnswersSchema = z.object({
  trip: ReadinessAnswerSchema.optional(),
  chip: ReadinessAnswerSchema.optional(),
  rabies: ReadinessAnswerSchema.optional(),
  titer: ReadinessAnswerSchema.optional(),
  vaccines: ReadinessAnswerSchema.optional(),
  health: ReadinessAnswerSchema.optional(),
  healthCert: ReadinessAnswerSchema.optional(),
  permit: ReadinessAnswerSchema.optional(),
  booking: ReadinessAnswerSchema.optional(),
  endorsement: ReadinessAnswerSchema.optional(),
});
export type ReadinessAnswers = z.infer<typeof ReadinessAnswersSchema>;
export type ReadinessQuestionId = keyof ReadinessAnswers;
export interface ReadinessQuestion {
  id: ReadinessQuestionId;
  label: string;
  hint: string;
  materialId?: string;
}

/** 问卷的适用范围由前后端共用；权重第一版均为1。 */
export function readinessQuestions(input: Pick<PetInput, 'route' | 'transport'>): ReadinessQuestion[] {
  const outbound = input.route === 'mainland-hk' || input.route === 'mainland-macau';
  const hk = input.route === 'mainland-hk';
  const mo = input.route === 'mainland-macau';
  const questions: ReadinessQuestion[] = [
    { id: 'trip', label: '路线、宠物数量、同行人数和出发日期已确认？', hint: '请核对上方本次行程；尚未确定日期请选择未完成。' },
    { id: 'chip', label: '芯片已植入、制式已确认且可正常读取？', hint: '选择已完成后，请填写真实芯片记录。', materialId: 'chip-scan' },
    { id: 'rabies', label: '有效狂犬疫苗记录已准备好？', hint: '选择已完成后，请填写真实接种日期。', materialId: 'rabies-record' },
    { id: 'vaccines', label: '全面免疫记录已核对并备齐？', hint: '请按目的地要求核对免疫项目和时间。', materialId: 'vaccines' },
    { id: 'health', label: '年龄、怀孕情况及品种已核对？', hint: '选择已确认后，请填写实际情况；未知信息不能视为符合要求。' },
    { id: 'healthCert', label: outbound ? '本次入境使用的动物卫生证书已办妥？' : input.route === 'hk-mainland' ? '香港出境并用于本次入境的健康证书已办妥？' : '澳门出境并用于本次入境的健康证书已办妥？', hint: '同一份证书只计一项。填写签发日，后端会检查本次入境窗口；具体签发与加签要求仍须核实。', materialId: 'health-cert' },
  ];
  if (outbound) questions.splice(3, 0, { id: 'titer', label: '抗体检测报告已取得并核对？', hint: '填写报告中的采血日期、实验室和检测值。', materialId: 'titer-report' });
  if (hk || mo) questions.push({ id: 'permit', label: hk ? 'AF301进口许可证和PC100检疫位已落实？' : '已向市政署确认并完成适用的进口准照手续？', hint: hk ? '仅申请中或尚未确认检疫位请选择未完成。' : '当前准照适用条件仍待官方复核，填已完成也会保留待核项。', materialId: 'entry-permit' });
  if (mo && input.transport === 'land_self_drive') questions.push({ id: 'booking', label: '口岸检疫预约已确认？', hint: '请核对具体日期、办理时段及公众假期。', materialId: 'port-booking' });
  if (input.route === 'hk-mainland') questions.push({ id: 'endorsement', label: '渔护署证书加签已完成？', hint: '取得加签文件后再选已完成。', materialId: 'hk-endorsement' });
  return questions;
}

const DateSchema = z.string().date();
export const PetReadinessRequestSchema = z.object({
  input: PetInputSchema.extend({ titer: PetInputSchema.shape.titer.removeDefault().extend({ valueIuMl: z.number().finite().min(0).optional() }).default({}) }),
  answers: ReadinessAnswersSchema,
  documentDates: z.object({ healthCert: DateSchema.optional(), vaccines: DateSchema.optional() }).default({}),
});
export type PetReadinessRequest = z.infer<typeof PetReadinessRequestSchema>;

export const PetReadinessResponseSchema = z.object({
  assessmentStatus: z.enum(['not_assessed', 'insufficient_information', 'assessed']),
  readinessScore: z.number().int().min(0).max(100).nullable(),
  completionPercent: z.number().int().min(0).max(100),
  passageStatus: z.enum(['blocked', 'needs_review', 'no_known_blocker']),
  summary: z.object({ applicable: z.number().int(), answered: z.number().int(), ready: z.number().int(), missing: z.number().int(), unknown: z.number().int(), pending: z.number().int() }),
  items: z.array(z.object({ id: z.string(), label: z.string(), status: z.enum(['ready', 'missing', 'unknown', 'pending']), detail: z.string() })),
  blockers: z.array(z.object({ code: z.string(), title: z.string(), detail: z.string() })),
  nextSteps: z.array(z.string()),
  meta: z.object({ asOf: z.string(), computedAt: z.string(), scoreVersion: z.literal('readiness-v1'), basis: z.literal('self_reported'), modelCalls: z.literal(0) }),
}).superRefine((value, ctx) => {
  if ((value.assessmentStatus === 'assessed') !== (value.readinessScore !== null))
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['readinessScore'], message: 'Only assessed responses may have a numeric score' });
});
export type PetReadinessResponse = z.infer<typeof PetReadinessResponseSchema>;
