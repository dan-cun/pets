import type { RouteId } from '@baybridge/shared';
import type { RuleKind } from './types.js';

export interface TopicSpec {
  kind: RuleKind;
  /** 优先匹配的规则 id；空数组表示该路线暂无可核对的已确认规则。 */
  ruleIds: string[];
}

const BASE: Record<string, TopicSpec> = {
  prep_lead_time: { kind: 'timing', ruleIds: ['titer-window'] },
  chip_spec: { kind: 'document', ruleIds: ['chip-standard'] },
  titer_threshold: { kind: 'document', ruleIds: ['titer-threshold'] },
  pet_limit: { kind: 'limit', ruleIds: ['cn-entry-limit'] },
  port_hours: { kind: 'port', ruleIds: ['mo-port-window', 'hk-land-port-hours'] },
  agency: { kind: 'risk', ruleIds: ['hk-agency-prohibited'] },
};

export function topicSpec(topic: string, route: RouteId): TopicSpec | undefined {
  if (topic === 'quarantine_days') {
    if (route === 'mainland-hk') return { kind: 'timing', ruleIds: ['hk-quarantine-days'] };
    if (route === 'mainland-macau') return { kind: 'timing', ruleIds: ['mo-quarantine-free'] };
    return { kind: 'timing', ruleIds: ['cn-designated-no-quarantine'] };
  }
  if (topic === 'cert_window') {
    if (route === 'mainland-hk') return { kind: 'document', ruleIds: ['hk-entry-cert-window'] };
    if (route === 'mainland-macau') return { kind: 'document', ruleIds: [] };
    if (route === 'macau-mainland') return { kind: 'document', ruleIds: ['mo-exit-cert'] };
    return { kind: 'document', ruleIds: ['cn-entry-cert-window'] };
  }
  return BASE[topic];
}

/** 未收录的 topic 返回 undefined，调用方必须降级为 pending，不得猜测。 */
export function knownTopics(): string[] {
  return ['quarantine_days', 'cert_window', ...Object.keys(BASE)];
}
