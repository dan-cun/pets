import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  CommunityVoiceSchema,
  GapAlertSchema,
  OfficialFactSchema,
  type IntelCompareResponse,
} from '@baybridge/shared';
import { appConfig } from './config.js';
import { cacheStore } from './db.js';
import { completeStructuredJson } from './llm-router.js';
import type { ScenarioBackendModule } from './module-types.js';
import { globalSearch, zhihuSearch, type ZhihuSearchItem } from './zhihu-client.js';

const LlmIntelSummarySchema = z.object({
  officialFacts: z.array(OfficialFactSchema).min(1).max(6),
  communityVoices: z.array(CommunityVoiceSchema).min(1).max(6),
  gapAlerts: z.array(GapAlertSchema).min(1).max(4),
});

function cleanSnippet(text: string, maxLen = 220): string {
  const plain = text.replace(/<\/?em>/g, '').replace(/\s+/g, ' ').trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen)}…` : plain;
}

function mapRawToDeterministicIntel(
  globalItems: ZhihuSearchItem[],
  zhihuItems: ZhihuSearchItem[],
  fallback: ScenarioBackendModule['fallbackIntel']
): {
  officialFacts: IntelCompareResponse['officialFacts'];
  communityVoices: IntelCompareResponse['communityVoices'];
  gapAlerts: IntelCompareResponse['gapAlerts'];
} {
  const officialFacts =
    globalItems.length > 0
      ? globalItems.slice(0, 4).map((it) => ({
          title: it.Title || '全网政策与报道',
          summary: cleanSnippet(it.ContentText || '', 180),
          sourceName: it.AuthorName || '公开权威来源',
          authorityLevel: it.AuthorityLevel,
          url: it.Url,
        }))
      : fallback.officialFacts;

  const communityVoices =
    zhihuItems.length > 0
      ? zhihuItems.slice(0, 4).map((it) => ({
          title: it.Title || '知乎实测分享',
          authorName: it.AuthorName || '知乎答主',
          authorBadge: it.AuthorBadgeText || undefined,
          voteUpCount: it.VoteUpCount ?? 0,
          commentCount: it.CommentCount ?? 0,
          sentiment: 'mixed' as const,
          excerpt: cleanSnippet(it.ContentText || '', 190),
          topComments: (it.CommentInfoList ?? [])
            .map((c) => cleanSnippet(c.Content, 100))
            .filter(Boolean)
            .slice(0, 2),
          url: it.Url,
        }))
      : fallback.communityVoices;

  return {
    officialFacts,
    communityVoices,
    gapAlerts: fallback.gapAlerts,
  };
}

export async function runDualIntelCompare(
  mod: ScenarioBackendModule,
  rawInput: Record<string, unknown>,
  options: { focusTopic?: string; forceRefresh?: boolean } = {}
): Promise<IntelCompareResponse> {
  const { globalQuery, zhihuQuery } = mod.buildSearchQueries(rawInput, options.focusTopic);
  const hash = createHash('sha256')
    .update(`${mod.id}|${globalQuery}|${zhihuQuery}`)
    .digest('hex')
    .slice(0, 16);
  const cacheKey = `intel:${mod.id}:${hash}`;

  if (!options.forceRefresh) {
    const cached = cacheStore.get<IntelCompareResponse>(cacheKey);
    if (cached) {
      return { ...cached, meta: { ...cached.meta, cached: true } };
    }
  }

  // If no Zhihu secret configured, return verified 2026 fallback cleanly
  if (!appConfig.flags.hasZhihuSecret) {
    return {
      scenario: mod.id,
      ...mod.fallbackIntel,
      meta: {
        cached: false,
        degraded: true,
        degradedReason: '未配置 ZHIHU_ACCESS_SECRET，当前展示 2026-11 预置核验情报包',
        generatedBy: 'verified-2026-fallback',
        fetchedAt: new Date().toISOString(),
        globalQuery,
        zhihuQuery,
      },
    };
  }

  try {
    const [gRes, zRes] = await Promise.allSettled([
      globalSearch(globalQuery, { count: 5, searchDB: 'all' }),
      zhihuSearch(zhihuQuery, 5),
    ]);

    const globalItems = gRes.status === 'fulfilled' ? gRes.value : [];
    const zhihuItems = zRes.status === 'fulfilled' ? zRes.value : [];
    const degradation: string[] = [];
    if (!globalItems.length) degradation.push('全网搜索不可用或无结果，政策栏使用预置资料');
    if (!zhihuItems.length) degradation.push('知乎搜索不可用或无结果，社区栏使用演示资料');

    if (globalItems.length === 0 && zhihuItems.length === 0) {
      throw new Error('Both global_search and zhihu_search returned empty');
    }

    // Try fast LLM (deepseek-v4-flash) to synthesize structured gap alerts; fallback to deterministic mapping
    let structured = mapRawToDeterministicIntel(globalItems, zhihuItems, mod.fallbackIntel);
    let generatedBy = 'zhihu-dual-search-direct';

    if (appConfig.flags.hasFastLlm) {
      try {
        const llmRes = await completeStructuredJson('fast', LlmIntelSummarySchema, [
          {
            role: 'system',
            content:
              '你是粤港澳大湾区跨城决策分析师。请严格基于提供的【全网政策搜索】与【知乎社区实测】原始材料，输出 JSON，保留真实原文 Url，绝不编造链接。突出政策红利与社区真实吐槽之间的“温差洞察(gapAlerts)”。',
          },
          {
            role: 'user',
            content: JSON.stringify({
              scenario: mod.id,
              focusTopic: options.focusTopic ?? '',
              globalResults: globalItems.slice(0, 5).map((i) => ({
                title: i.Title,
                author: i.AuthorName,
                authorityLevel: i.AuthorityLevel,
                url: i.Url,
                text: cleanSnippet(i.ContentText, 300),
              })),
              zhihuResults: zhihuItems.slice(0, 5).map((i) => ({
                title: i.Title,
                author: i.AuthorName,
                badge: i.AuthorBadgeText,
                votes: i.VoteUpCount ?? 0,
                comments: i.CommentCount ?? 0,
                topComments: (i.CommentInfoList ?? []).slice(0, 2).map((c) => c.Content),
                url: i.Url,
                text: cleanSnippet(i.ContentText, 300),
              })),
              requiredOutputFormat:
                '{ "officialFacts": [...], "communityVoices": [...], "gapAlerts": [{ "title", "policyClaim", "communityReality", "actionableTip" }] }',
            }),
          },
        ]);
        if (llmRes) {
          structured = llmRes.data;
          generatedBy = `zhihu-dual-search + ${llmRes.model}`;
        }
      } catch {
        degradation.push('模型提炼失败，展示原始检索摘要与预置提示');
      }
    }

    const result: IntelCompareResponse = {
      scenario: mod.id,
      ...structured,
      meta: {
        cached: false,
        degraded: degradation.length > 0,
        degradedReason: degradation.length ? degradation.join('；') : undefined,
        generatedBy,
        fetchedAt: new Date().toISOString(),
        globalQuery,
        zhihuQuery,
      },
    };
    cacheStore.set(cacheKey, result, appConfig.INTEL_CACHE_TTL_SECONDS);
    return result;
  } catch (err) {
    return {
      scenario: mod.id,
      ...mod.fallbackIntel,
      meta: {
        cached: false,
        degraded: true,
        degradedReason: err instanceof Error ? `实时检索暂不可用（${err.message}），已降级为预置核验包` : '实时检索暂不可用，已降级',
        generatedBy: 'verified-2026-fallback',
        fetchedAt: new Date().toISOString(),
        globalQuery,
        zhihuQuery,
      },
    };
  }
}
