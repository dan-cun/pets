import type { FrontendModule } from '../types';
import type { Field } from '../../lib/fields';
import { PetExtraPanel } from './PetExtraPanel';

const today = new Date().toISOString().slice(0, 10);

const outbound = (values: Record<string, unknown>) =>
  values.route === 'mainland-macau' || values.route === 'mainland-hk';

export const petFields: Field[] = [
  {
    key: 'route',
    label: '路线',
    type: 'select',
    group: '路线与同行',
    options: [
      { value: 'mainland-macau', label: '内地 → 澳门' },
      { value: 'mainland-hk', label: '内地 → 香港' },
      { value: 'hk-mainland', label: '香港 → 内地' },
      { value: 'macau-mainland', label: '澳门 → 内地' },
    ],
  },
  {
    key: 'species',
    label: '宠物种类',
    type: 'select',
    group: '路线与同行',
    hint: '当前确定性规则只覆盖猫、狗',
    options: [
      { value: 'cat', label: '猫' },
      { value: 'dog', label: '狗' },
    ],
  },
  { key: 'petCount', label: '宠物数量', type: 'number', min: 1, max: 3, group: '路线与同行' },
  {
    key: 'partySize',
    label: '同行人数',
    type: 'number',
    min: 1,
    max: 9,
    group: '路线与同行',
    hint: '回内地每人每次限带 1 只',
  },
  {
    key: 'purpose',
    label: '出行目的',
    type: 'select',
    group: '路线与同行',
    options: [
      { value: 'trip', label: '短途探亲 / 旅行（回程不超过 30 天）' },
      { value: 'relocate', label: '移居 / 长住' },
    ],
  },
  {
    key: 'transport',
    label: '交通方式',
    type: 'select',
    group: '路线与同行',
    options: [
      { value: 'land_self_drive', label: '陆路自驾 / 随车' },
      { value: 'air_cargo', label: '航空货运' },
    ],
  },

  {
    key: 'chip.id',
    label: '芯片号',
    type: 'text',
    group: '芯片与疫苗',
    placeholder: '15 位 ISO 11784/11785 数字',
    hint: '须与疫苗记录、抗体报告、证书完全一致',
  },
  {
    key: 'chip.standard',
    label: '芯片制式',
    type: 'select',
    group: '芯片与疫苗',
    options: [
      { value: 'iso11784_11785', label: 'ISO 11784/11785' },
      { value: 'avids', label: 'AVIDs（需自备读写器）' },
      { value: 'unknown', label: '未确认' },
    ],
  },
  {
    key: 'chip.readOk',
    label: '现场可读',
    type: 'boolean',
    group: '芯片与疫苗',
    hint: '出发前用两台读写器各扫一次',
  },
  { key: 'chip.implantedOn', label: '芯片植入日', type: 'date', group: '芯片与疫苗' },
  { key: 'rabies.firstShotOn', label: '狂犬首针日', type: 'date', group: '芯片与疫苗' },
  { key: 'rabies.latestShotOn', label: '狂犬最近一针', type: 'date', group: '芯片与疫苗' },
  {
    key: 'vaccinesUpToDate',
    label: '全面免疫在有效期内',
    type: 'boolean',
    group: '芯片与疫苗',
    hint: '离境前 ≥14 天且 ≤1 年',
  },

  {
    key: 'travelDate',
    label: '计划出发日',
    type: 'date',
    min: today,
    group: '首程与抗体',
    hint: '不确定可以先留空，系统会给出最早可行日',
  },
  {
    key: 'titer.sampledOn',
    label: '抗体采血日',
    type: 'date',
    group: '首程与抗体',
    visibleWhen: outbound,
    hint: '仅出境方向需要；距出发 90–365 天',
  },
  {
    key: 'titer.valueIuMl',
    label: '抗体滴度',
    type: 'number',
    min: 0,
    max: 10,
    step: 0.1,
    suffix: 'IU/ml',
    optional: true,
    group: '首程与抗体',
    visibleWhen: outbound,
    hint: 'FAVN/RFFIT，须 ≥0.5',
  },
  {
    key: 'titer.lab',
    label: '检测实验室',
    type: 'text',
    group: '首程与抗体',
    visibleWhen: outbound,
    placeholder: '如：广东省农科院动物卫生研究所',
  },
  {
    key: 'ageDays',
    label: '日龄',
    type: 'number',
    min: 0,
    suffix: '天',
    optional: true,
    group: '首程与抗体',
    hint: '未满 90 日龄不能完成狂犬首针',
  },
  {
    key: 'pregnantWeeks',
    label: '怀孕周数',
    type: 'number',
    min: 0,
    max: 9,
    step: 1,
    suffix: '周',
    optional: true,
    group: '首程与抗体',
    hint: '超过 4 周禁止进口',
  },
  {
    key: 'breed',
    label: '品种',
    type: 'text',
    group: '首程与抗体',
    placeholder: '如：柯基 / 比特混种',
    hint: '命中禁运名录会被阻断',
  },
];

export const petModule: FrontendModule = {
  id: 'pet',
  fields: () => petFields,
  Extra: PetExtraPanel,
};
