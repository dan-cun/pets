/**
 * copy.ts —— 全局文案单一来源
 *
 * 依据：资源.md §4（P0 内容资源）、§4.7（不得散落在组件里）。
 * 分组：pet.states / pet.onboarding / chat.suggestions / common.errors。
 *
 * 繁体策略（资源.md §4.6）：
 *   - UI 简体 → 繁体由现有 opencc-js 运行时转换，本文件只存简体原句。
 *   - 政策标题、机构名、数字、金额不转换，见文件末尾 NO_TC_TERMS。
 *   - 不要在组件里另写文案；新增一律进本文件，避免两处漂移。
 *
 * 写作约束：
 *   - 五态气泡 ≤20 字；引导每屏 ≤40 字；一屏只有一个主按钮。
 *   - 不用「必须 / 否则」制造恐慌，不承诺通关。
 *   - 判决只给结论 + 一个具体日期或天数，不给「约三个月」这类模糊量。
 */

export const copy = {
  pet: {
    /** 五态气泡。触发条件与 UI 状态的映射见资源.md §5.2：由 extra.pet.feasibility.status 驱动，不由 verdict.level 驱动。 */
    states: {
      idle: '材料先备齐，过关不慌。',
      checking: '正在核对四道手续…',
      pass: '按当前填写的信息，手续看起来齐了。',
      alert: '还差一项，先别急着订票。',
      celebrate: '清单齐了，可以按计划走。',
    },

    /** 五步引导：痛点 → 后果 → 身份 → 计划 → 承诺。 */
    onboarding: {
      step1Title: '怕的不是麻烦',
      step1Body: '是到了口岸才发现少一张纸。',
      step2Title: '漏项的代价',
      step2Body: '轻则改期，重则隔离或原路退运。',
      step3Title: '先说清楚你是谁',
      step3Body: '选好物种和路线，只算你这一条线的规矩。',
      step4Title: '给你排个顺序',
      step4Body: '按当前情况，倒推出一张按天走的办理清单。',
      step5Title: '存下来再出发',
      step5Body: '把这份计划收好，出发前照着勾一遍。',
      step1Action: '继续',
      step2Action: '继续',
      step3Action: '继续',
      step4Action: '生成清单',
      step5Action: '保存计划',
      skip: '先跳过',
    },

    /** 宠物页分区标题，避免各组件各写一套。 */
    sections: {
      procedures: '四道手续',
      materials: '材料清单',
      redlines: '红线与热线',
      evidence: '政策依据',
    },
  },

  chat: {
    /** 建议问句：点击填入输入框，不自动发送。围绕时间 / 钱 / 资格 / 材料四类，不写政策结论。 */
    suggestions: {
      pet: [
        '我的猫从香港回内地，最少要提前多久？',
        '狂犬抗体检测报告过期了还能用吗？',
        '带狗经港珠澳大桥自驾，车上要准备什么？',
        '深圳湾口岸可以带宠物步行过关吗？',
      ],
    },
  },

  common: {
    errors: {
      empty: '填 3 项就能看到结论，例如：猫、内地→香港、周五出发。',
      loading: '正在核对四道手续与材料…',
      requestFailed: '这次没连上，已填的内容还在，可以再试一次。',
      offline: '当前为缓存结果，数据时间 {time}。',
      noResult: '最可能缺的是：{item}。',
      saveFailed: '没保存上，内容没丢，可以再点一次。',
      compareNotEnough: '再选 1 个方案就能对比。',
      tcFailed: '繁简转换没成功，先按简体显示。',
    },

    /** 证据标签只允许这四个，不伪造 A/B/C 等级（资源.md §4.6）。 */
    evidenceLabels: {
      policy: '政策依据',
      updated: '更新时间',
      route: '适用路线',
      pending: '待确认',
    },
  },
} as const;

export type Copy = typeof copy;

/**
 * 繁体转换白名单例外：命中则不转，保持原样。
 * 覆盖机构名、政策名、专有名词；数字与金额本身不含汉字，天然不受影响。
 */
export const NO_TC_TERMS: readonly string[] = [
  '渔农自然护理署',
  '市政署',
  '国家海关总署',
  '香港特区政府',
  '港珠澳大桥',
  '深圳湾口岸',
  '拱北口岸',
  '横琴口岸',
];

/** 五态到 UI 状态的唯一映射：blocked 复用 alert 视觉，不新增第六态。 */
export const FEASIBILITY_TO_STATE = {
  feasible: 'pass',
  conditional: 'alert',
  blocked: 'alert',
} as const;
