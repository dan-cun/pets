import test from 'node:test';
import assert from 'node:assert/strict';
import type { PetExtra, StandardCalcResult } from '@baybridge/shared';
import { petModule } from './index.js';

const TODAY = '2026-12-01';

function calc(input: Record<string, unknown>): StandardCalcResult {
  return petModule.calculate(input, { fxRateHkdToRmb: 0.92, today: TODAY });
}

function pet(result: StandardCalcResult): PetExtra {
  return result.extra!['pet'] as PetExtra;
}

const base = {
  route: 'mainland-macau',
  species: 'cat',
  petCount: 1,
  partySize: 2,
  travelDate: '2026-12-04',
  transport: 'land_self_drive',
  purpose: 'trip',
  chip: { id: '156100000000001', standard: 'iso11784_11785', readOk: true, implantedOn: '2026-01-05' },
  rabies: { firstShotOn: '2026-02-01', latestShotOn: '2026-02-01' },
  titer: { sampledOn: '2026-09-01', lab: '广东省农科院动物卫生研究所', valueIuMl: 0.6 },
  vaccinesUpToDate: true,
  ageDays: 800,
};

test('1. 深圳→澳门，周五出发但证书与准照待核：条件可行', () => {
  const r = calc(base);
  assert.equal(r.verdict.level, 'caution');
  assert.equal(pet(r).feasibility.status, 'conditional');
  assert.ok(pet(r).feasibility.earliestDate <= '2026-12-04');
});

test('2. 采血日太晚：还差天数，不是直接判死', () => {
  const r = calc({ ...base, titer: { ...base.titer, sampledOn: '2026-10-01' } });
  assert.equal(r.verdict.level, 'caution');
  assert.ok(pet(r).feasibility.gapDays < 0);
  assert.match(r.verdict.headline, /还差/);
});

test('3. 周六到澳门：阻断并给出工作日时段', () => {
  const r = calc({ ...base, travelDate: '2026-12-05' });
  assert.equal(r.verdict.level, 'not_recommended');
  const hit = pet(r).redlines.find((x) => x.code === 'MO_WEEKEND_ARRIVAL');
  assert.ok(hit);
  assert.match(hit.detail, /15:00–19:00/);
});

test('4. 深圳→香港两日游：30 天检疫，不可行', () => {
  const r = calc({ ...base, route: 'mainland-hk', species: 'dog', travelDate: '2026-12-05' });
  assert.equal(r.verdict.level, 'not_recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'HK_TRIP_BLOCKED'));
});

test('5. 芯片读不出：阻断', () => {
  const r = calc({ ...base, chip: { ...base.chip, readOk: false } });
  assert.equal(r.verdict.level, 'not_recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'CHIP_UNREADABLE'));
});

test('6. 先打疫苗后植芯片：顺序作废', () => {
  const r = calc({
    ...base,
    chip: { ...base.chip, implantedOn: '2026-02-02' },
    rabies: { firstShotOn: '2026-02-01', latestShotOn: '2026-02-01' },
  });
  assert.equal(r.verdict.level, 'not_recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'ORDER_CHIP_AFTER_VACCINE'));
});

test('7. 芯片制式未确认：黄色复核，不阻断', () => {
  const r = calc({ ...base, chip: { ...base.chip, standard: 'unknown' } });
  assert.equal(r.verdict.level, 'caution');
  assert.equal(pet(r).feasibility.status, 'conditional');
  assert.ok(pet(r).redlines.some((x) => x.code === 'CHIP_UNVERIFIED' && x.severity === 'warning'));
});

test('8. 两只宠一个人：回程限额不成立', () => {
  const r = calc({ ...base, petCount: 2, partySize: 1 });
  assert.equal(r.verdict.level, 'not_recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'PARTY_TOO_SMALL'));
});

test('9. 怀孕 5 周：阻断', () => {
  const r = calc({ ...base, pregnantWeeks: 5 });
  assert.equal(r.verdict.level, 'not_recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'PREGNANT'));
});

test('10. 未满 90 日龄：阻断', () => {
  const r = calc({ ...base, ageDays: 60 });
  assert.equal(r.verdict.level, 'not_recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'TOO_YOUNG'));
});

test('11. 澳门→内地：可行，但证书口径进待核', () => {
  const r = calc({ ...base, route: 'macau-mainland', travelDate: '2026-12-04' });
  assert.notEqual(r.verdict.level, 'not_recommended');
  const pendingIds = pet(r).pending.flatMap((p) => p.policyIds);
  assert.ok(pendingIds.includes('mo-exit-cert'));
});

test('12. 香港→内地、不填日期：可行且不报窗口错误', () => {
  const input = { ...base, route: 'hk-mainland', travelDate: undefined };
  const r = calc(input);
  assert.notEqual(r.verdict.level, 'not_recommended');
  assert.equal(pet(r).feasibility.gapDays, 0);
});

test('13. 政策包在启动时全部通过校验', () => {
  assert.ok(petModule.meta.dataAsOf >= '2026-01-01');
  assert.ok(petModule.meta.presets.length >= 2);
});

test('14. 芯片号空白：不判「推荐」，材料记为缺失', () => {
  const r = calc({ ...base, chip: { ...base.chip, id: undefined } });
  assert.notEqual(r.verdict.level, 'recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'CHIP_MISSING'));
  const chip = pet(r).materials.find((m) => m.id === 'chip-scan');
  assert.equal(chip?.status, 'missing');
});

test('15. 抗体低于 0.5：阻断材料齐全判断，提示重采', () => {
  const r = calc({ ...base, titer: { ...base.titer, valueIuMl: 0.3 } });
  assert.notEqual(r.verdict.level, 'recommended');
  assert.ok(pet(r).redlines.some((x) => x.code === 'TITER_BELOW_THRESHOLD'));
  assert.equal(pet(r).materials.find((m) => m.id === 'titer-report')?.status, 'missing');
  assert.ok(pet(r).feasibility.earliestDate > '2026-12-04');
});

test('16. 计划日已过：提示重选日期，不再说「还差」', () => {
  const r = calc({ ...base, travelDate: '2026-01-01' });
  assert.equal(r.verdict.level, 'caution');
  assert.match(r.verdict.headline, /已过/);
  assert.ok(!pet(r).redlines.some((x) => x.code === 'RABIES_TOO_RECENT'));
  const gap = r.metrics.find((m) => m.id === 'gap-days');
  assert.equal(gap?.value, '日期已过');
});

test('17. 最近一针晚于出发日：单独提示，不误报「不足 30 天」', () => {
  const r = calc({
    ...base,
    travelDate: '2026-12-10',
    rabies: { firstShotOn: '2026-02-01', latestShotOn: '2026-12-20' },
  });
  assert.ok(pet(r).redlines.some((x) => x.code === 'RABIES_AFTER_TRAVEL'));
  assert.ok(!pet(r).redlines.some((x) => x.code === 'RABIES_TOO_RECENT'));
});
