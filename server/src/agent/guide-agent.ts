import type { GuideCheckRequest, GuideCheckResponse, GuideClaimResult } from '@baybridge/shared';
import { appConfig } from '../core/config.js';
import { getPetToolClient } from '../mcp/client.js';
import { extractClaims } from '../modules/pet/guide/extract.js';
import { classifyClaim } from '../modules/pet/guide/classify.js';
import { guardVerdicts } from '../modules/pet/guide/guard.js';
import { lookupPolicy, policyIndex, policyUrls } from '../modules/pet/guide/lookup.js';
import { getRoutePack } from '../modules/pet/policy/loader.js';
import type { Claim, ClaimVerdict, PolicyHit } from '../modules/pet/guide/types.js';

interface Runner {
  kind: 'direct' | 'mcp';
  lookup(route: GuideCheckRequest['route'], topic: string): Promise<PolicyHit[]>;
}

function directRunner(): Runner {
  return {
    kind: 'direct',
    async lookup(route, topic) {
      return lookupPolicy(route, { topic, limit: 5 });
    },
  };
}

async function selectRunner(preferred: 'direct' | 'mcp'): Promise<{ runner: Runner; degraded: boolean }> {
  if (preferred !== 'mcp') return { runner: directRunner(), degraded: false };
  try {
    const client = await getPetToolClient();
    return {
      runner: {
        kind: 'mcp',
        async lookup(route, topic) {
          return client.call<PolicyHit[]>('lookup_policy', { route, topic, limit: 5 });
        },
      },
      degraded: false,
    };
  } catch {
    return { runner: directRunner(), degraded: true };
  }
}

function pendingClaim(claim: Claim, reason: string): ClaimVerdict {
  return { claim, verdict: 'pending', advice: reason, evidence: [], confidence: 0.3 };
}

function toResult(claim: ClaimVerdict): GuideClaimResult {
  return {
    id: claim.claim.id,
    quote: claim.claim.quote,
    start: claim.claim.start ?? 0,
    end: claim.claim.end ?? 0,
    topic: claim.claim.topic,
    verdict: claim.verdict,
    asserted: claim.claim.asserted,
    actual: claim.actual,
    advice: claim.advice,
    evidence: claim.evidence.map((ev) => ({
      policyId: ev.policyId,
      title: ev.title,
      authorityLevel: ev.authorityLevel,
      effectiveFrom: ev.effectiveFrom,
      url: ev.url,
    })),
    confidence: Math.round(claim.confidence * 100) / 100,
  };
}

export interface GuideRunOptions {
  useLlm?: boolean;
  transport?: 'direct' | 'mcp';
  today?: string;
  deadlineMs?: number;
  /** 评测 fixture：直接注入已记录的抽取结果，跳过模型调用。 */
  claims?: Claim[];
  /** 评测 --record：拿到本次实际使用的抽取结果。 */
  onExtract?: (result: { claims: Claim[]; generatedBy: string; modelCalls: number; degraded: boolean }) => void;
}

export async function runGuideCheck(
  req: GuideCheckRequest,
  opts: GuideRunOptions = {}
): Promise<GuideCheckResponse> {
  const started = Date.now();
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const deadline = opts.deadlineMs ?? appConfig.GUIDE_TIMEOUT_MS;
  const allowLlm = opts.useLlm ?? appConfig.flags.hasFastLlm;

  let degraded = false;
  let modelCalls = 0;
  let generatedBy = 'regex';
  let claims: Claim[] = [];

  if (opts.claims) {
    claims = opts.claims;
    generatedBy = 'fixture';
  } else {
    // 给本地核验留少量预算，超时真正取消上游；不再固定8秒提前放弃。
    const extraction = await extractClaims(req.text, {
      useLlm: allowLlm,
      signal: AbortSignal.timeout(Math.max(1, deadline - Math.min(1000, Math.floor(deadline / 5)))),
    });

    claims = extraction.claims;
    modelCalls = extraction.modelCalls;
    generatedBy = extraction.generatedBy;
    degraded = extraction.degraded;
  }
  opts.onExtract?.({ claims, generatedBy, modelCalls, degraded });

  const selected = await selectRunner(opts.transport ?? appConfig.GUIDE_TRANSPORT);
  degraded = degraded || selected.degraded;

  const trace: Array<{ tool: string; keyword?: string; hits: number; ms: number }> = [];
  const verdicts: ClaimVerdict[] = [];
  let toolCalls = 0;

  for (const claim of claims) {
    if (toolCalls >= 8 || Date.now() - started > deadline) {
      verdicts.push(pendingClaim(claim, '本次核对条数或时间已达上限，请精简后再试'));
      continue;
    }
    const at = Date.now();
    let hits: PolicyHit[] = [];
    try {
      hits = await selected.runner.lookup(req.route, claim.topic);
    } catch {
      degraded = true;
      hits = lookupPolicy(req.route, { topic: claim.topic, limit: 5 });
    }
    toolCalls += 1;
    trace.push({ tool: 'lookup_policy', keyword: claim.topic, hits: hits.length, ms: Date.now() - at });
    verdicts.push(classifyClaim(claim, { route: req.route, today, articleDate: req.articleDate }, hits));
  }

  const guarded = guardVerdicts(verdicts, {
    text: req.text,
    index: policyIndex(req.route),
    urls: policyUrls(req.route),
  });
  degraded = degraded || guarded.degraded;

  const counts = { contradicted: 0, outdated: 0, overgeneralized: 0, pending: 0, consistent: 0 };
  for (const v of guarded.claims) counts[v.verdict] += 1;

  const score = Math.max(
    0,
    Math.min(
      100,
      100 - counts.contradicted * 25 - counts.outdated * 15 - counts.overgeneralized * 10 - counts.pending * 4
    )
  );

  return {
    summary: { total: guarded.claims.length, ...counts, score: guarded.claims.length === 0 || counts.pending === guarded.claims.length ? null : Math.round(score) },
    claims: guarded.claims.map(toResult),
    meta: {
      asOf: getRoutePack(req.route).dataAsOf,
      generatedBy: `${generatedBy}+${selected.runner.kind}`,
      degraded,
      modelCalls,
      toolCalls,
      latencyMs: Date.now() - started,
      trace,
    },
  };
}
