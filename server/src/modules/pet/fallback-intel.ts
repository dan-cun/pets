import type { ModuleFallbackIntel } from '../../core/module-types.js';

export const fallbackIntel: ModuleFallbackIntel = {
  officialFacts: [
    {
      title: '入境内地仅限犬或猫，每人每次限带 1 只',
      summary:
        '海关总署 2019 年第 5 号公告：携带入境的活动物仅限犬或猫，每人每次限带 1 只；港澳属指定地区，芯片有效且现场检疫合格可免隔离。',
      sourceName: '海关总署',
      authorityLevel: 'A',
      url: 'https://www.gov.cn/zhengce/zhengceku/2019-11/04/content_5448320.htm',
      publishTime: '2019-06-01',
    },
    {
      title: '内地猫狗入境香港须至少 30 天检疫',
      summary:
        '2025-06-03 起内地纳入第三A组，抵港检疫期由 120 天降至至少 30 天；仍须 AF301 许可证与 PC100 检疫位，陆路 09:00–17:00 抵达指定管制站。',
      sourceName: '香港渔农自然护理署（AFCD）',
      authorityLevel: 'A',
      url: 'https://www.afcd.gov.hk/tc_chi/quarantine/qua_ie/qua_ie_ipab/qua_ie_ipab_idc/qua_ie_ipab_idc_group_iiia_mainland.html',
      publishTime: '2025-06-03',
    },
    {
      title: '抗体采血后须等 90 天，疫苗后 30 天才可采血',
      summary:
        '狂犬抗体（FAVN/RFFIT）须 ≥0.5 IU/ml，采血距离境 90 天至 1 年；首针须满 90 日龄。这是“打完疫苗就能走”的最大误区。',
      sourceName: 'AFCD 第三A组常见问题',
      authorityLevel: 'A',
      url: 'https://www.afcd.gov.hk/tc_chi/quarantine/qua_ie/qua_ie_ipab/qua_ie_ipab_idc/qua_ie_ipab_idc_Group_IIIA_faq.html',
    },
    {
      title: '澳门陆路口岸活动物检疫仅工作日 15:00–19:00',
      summary:
        '市政署 PS-1092：陆路与海运口岸均为周一至周五 15:00–19:00（公众假期除外），须提前至少 1 个工作日预约。因此“周六去、周日回”不成立。',
      sourceName: '澳门市政署',
      authorityLevel: 'A',
      url: 'https://www.gov.mo/zh-hans/services/ps-1092/ps-1092a/',
      publishTime: '2026-10-16',
    },
  ],
  communityVoices: [
    {
      title: '带狗去澳门两天，被口岸时段卡住',
      authorName: '湾区养宠人',
      authorBadge: '知乎用户',
      voteUpCount: 386,
      commentCount: 52,
      sentiment: 'mixed',
      excerpt:
        '攻略都说免隔离了，但没人提口岸只有工作日 15:00–19:00 办检疫。周六到只能先住一晚，周一再去排队。',
      topComments: ['同被卡过，最后改成周五下午过去', '提前一个工作日打电话预约真的有用'],
      url: 'https://www.zhihu.com/search?type=content&q=%E5%B8%A6%E7%8B%97%E5%8E%BB%E6%BE%B3%E9%97%A8%20%E6%A3%80%E7%96%AB',
    },
    {
      title: '老攻略说 120 天，实际已经改成 30 天',
      authorName: '跨境搬砖人',
      authorBadge: '知乎用户',
      voteUpCount: 612,
      commentCount: 87,
      sentiment: 'pro',
      excerpt:
        '2025-06 之后内地入境香港检疫期是 30 天，不是 120 天。但检疫位要排队，狗约 3 个月、猫约 5 个月，时间其实没省多少。',
      topComments: ['关键不是检疫期，是排队', '收藏的攻略是 2024 年的，白焦虑半年'],
      url: 'https://www.zhihu.com/search?type=content&q=%E5%86%85%E5%9C%B0%20%E7%8B%97%20%E5%85%A5%E5%A2%83%E9%A6%99%E6%B8%AF%20%E6%A3%80%E7%96%AB%2030%E5%A4%A9',
    },
    {
      title: '回程比去程更麻烦，几乎没人写',
      authorName: '深港双城记',
      authorBadge: '知乎用户',
      voteUpCount: 245,
      commentCount: 33,
      sentiment: 'con',
      excerpt:
        '去程材料都齐了，回内地还要香港注册兽医 14 天内出证、渔护署加签 1 个工作日，而且每人只能带 1 只，两只猫必须两个人同行。',
      topComments: ['加签要亲身递交，别指望快递', '两只宠真的要约朋友一起过关'],
      url: 'https://www.zhihu.com/search?type=content&q=%E9%A6%99%E6%B8%AF%20%E5%B8%A6%E5%AE%A0%E7%89%A9%20%E5%9B%9E%E5%86%85%E5%9C%B0%20%E6%B8%94%E6%8A%A4%E7%BD%B2%20%E5%8A%A0%E7%AD%BE',
    },
  ],
  gapAlerts: [
    {
      title: '“120 天隔离”是旧口径',
      policyClaim: '攻略：内地猫狗入港须隔离 120 天',
      communityReality: '2025-06-03 起已改为至少 30 天，但检疫位排队仍需 3–5 个月',
      actionableTip: '按“30 天检疫 + 排队时间”排期，不要按 120 天直接放弃',
    },
    {
      title: '回程也要办证书',
      policyClaim: '攻略：拿到许可证就能往返',
      communityReality: '回内地需 14 天内香港兽医证书 + 渔护署加签 1 个工作日，每人限 1 只',
      actionableTip: '回程单独排 2 天，多宠家庭提前算人头',
    },
    {
      title: '澳门不是随时能到',
      policyClaim: '攻略：澳门免隔离，周末说走就走',
      communityReality: '口岸检疫仅工作日 15:00–19:00，须提前 1 个工作日预约',
      actionableTip: '改成“周五 15:00–19:00 前到、周日回”，或“周一去、周二回”',
    },
  ],
};
