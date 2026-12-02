import type { PetPolicyRef, RouteId } from '@baybridge/shared';
import { getRoutePack, sharedPack } from './loader.js';

/** 只解析本次结果引用的规则；路线包与 RuleBook 一样覆盖共享包。 */
export function buildPolicyRefs(route: RouteId, policyIds: Iterable<string>): PetPolicyRef[] {
  const byId = new Map<string, PetPolicyRef>();
  for (const pack of [sharedPack, getRoutePack(route)]) {
    for (const rule of pack.rules) {
      const sources = rule.sources.length > 0 ? rule.sources : pack.sources;
      byId.set(rule.id, {
        id: rule.id,
        title: rule.title,
        status: rule.status,
        authorityLevel: rule.authorityLevel ?? pack.authorityLevel,
        // 包级来源可能适用于多条规则，不能把其日期当作每条规则的生效日。
        effectiveFrom:
          typeof rule.value.effectiveFrom === 'string'
            ? rule.value.effectiveFrom
            : rule.sources.find((source) => source.effectiveFrom)?.effectiveFrom,
        sources: sources.map(({ name, url }) => ({ name, url })),
      });
    }
  }

  return [...new Set(policyIds)]
    .sort()
    .flatMap((id) => {
      const ref = byId.get(id);
      return ref ? [ref] : [];
    });
}
