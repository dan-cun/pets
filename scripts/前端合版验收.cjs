/** 生产页面、实际后端和真实模型验收；不拦截请求，不伪造结果。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.resolve('验收记录/前端合版-20261205');
fs.mkdirSync(output, { recursive: true });
const report = { at: new Date().toISOString(), source: '生产构建 + 实际HTTP后端 + 配置模型；样例数据仅用于验收', checks: [], errors: [], resourceErrors: [], modelStages: [], limitations: ['统一返回路径用键盘事件驱动，未执行Android实机硬件返回', '素材仅核对来源台账与实际可用性，不构成权属核准'] };
const roomOnly = process.argv.includes('--room-only');
report.scope = roomOnly ? '场景、相册、返回与离线专项，跳过已完成的模型/材料检查' : '整合页面全流程';
function pass(name, detail) { report.checks.push({ name, passed: true, detail }); console.log('PASS', name); }
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference', serviceWorkers: 'allow' });
  const page = await context.newPage();
  let online = true;
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('response', response => { if (online && response.status() >= 400 && new URL(response.url()).pathname.includes('/assets/')) report.resourceErrors.push({ url: response.url(), status: response.status() }); });
  const base = process.env.MERGE_PREVIEW_URL || 'http://127.0.0.1:3015';
  const bottom = () => page.getByRole('navigation', { name: '主要导航', exact: true });
  const closeDrawer = async () => { await page.getByRole('dialog').getByRole('button', { name: '关闭', exact: true }).last().click(); };
  // 该事件执行PetJourney.back，与原生插件回调共用；不冒称Android硬件实测。
  const appBack = () => page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  try {
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '推门进入', exact: true }).click();
    await page.getByRole('button', { name: '猫咪 好奇心也一起打包' }).click();
    await page.getByRole('button', { name: '收好路线，进入小屋' }).click();
    await page.locator('.real-room[data-scene="macau"]').waitFor();
    await page.locator('.prep-record-summary').first().waitFor();
    pass('全新档案进入澳门小屋、实际测算显示进度');
    const savedInput = await page.evaluate(() => JSON.parse(localStorage.getItem('bb.pet.journey.v1')).input);
    await page.getByRole('button', { name: '香港小屋', exact: true }).click();
    await page.locator('.real-room[data-scene="hk"]').waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('bb.pet.journey.v1')).input), savedInput);
    await page.getByRole('button', { name: '澳门小屋', exact: true }).click();
    pass('两城场景切换不修改真实行程');

    if (!roomOnly) {
    await bottom().getByRole('button', { name: '材料', exact: true }).click();
    await page.getByRole('button', { name: '材料详情 · 芯片扫描记录', exact: true }).click();
    await page.getByRole('textbox', { name: '备注 / 官方咨询结果', exact: true }).fill('合版验收人工示例：等待核对原件。');
    await page.getByRole('button', { name: '收好个人记录', exact: true }).click();
    await page.getByText('个人记录已收好。材料规则状态不会因此自动变为已通过。', { exact: true }).waitFor();
    await closeDrawer();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('bb.pet.preparation.v1')));
    assert.equal(stored['mainland-macau:cat'].notes['chip-scan'].note, '合版验收人工示例：等待核对原件。');
    assert.match(await page.getByRole('button', { name: '材料详情 · 芯片扫描记录', exact: true }).innerText(), /待补充/);
    pass('材料个人记录持久化，不冒充规则通过');

    await bottom().getByRole('button', { name: '助手', exact: true }).click();
    await page.getByRole('button', { name: '聊聊出行准备', exact: true }).click();
    await page.getByRole('heading', { name: '聊聊出行准备', exact: true }).waitFor();
    const input = page.getByRole('textbox', { name: '告诉我你的情况', exact: true });
    await page.waitForFunction(() => { const el = document.querySelector('textarea'); return el && !el.disabled; });
    assert.equal(await page.getByRole('dialog').locator('select').count(), 0);
    await input.fill('我计划2026年12月20日从香港带一只猫回内地，两人同行，陆路自驾，搬家长住。芯片已经植入，但动物卫生证书还没有办理。');
    const chatResponse = page.waitForResponse(r => r.url().endsWith('/api/pet/readiness/chat') && r.request().postDataJSON()?.message, { timeout: 65000 });
    await page.getByRole('button', { name: '发送回答', exact: true }).click();
    const res = await chatResponse;
    const data = await res.json();
    report.modelStages.push({ stage: 'free_readiness', status: res.status(), model: data.meta?.generatedBy, calls: data.meta?.modelCalls, phase: data.phase });
    assert.equal(res.status(), 200, data.message); assert.equal(data.meta.modelCalls, 1);
    assert.ok(data.missing.some(item => item.field === 'chipId')); assert.ok(!data.missing.some(item => item.field === 'certDate'));
    await closeDrawer();
    pass('最新页面保留真实模型自由对话与缺项补问');
    }

    await bottom().getByRole('button', { name: '小屋', exact: true }).click();
    await page.locator('.room-window-label').click();
    const walk = page.getByRole('dialog', { name: '城市散步', exact: true });
    await walk.locator('.walk-pet[data-moving="true"]').waitFor({ timeout: 12000 });
    const distance = Number(await walk.locator('.walk-world').getAttribute('data-distance'));
    await page.waitForFunction(old => Number(document.querySelector('.walk-world')?.getAttribute('data-distance')) > old + 3, distance);
    await walk.getByRole('button', { name: '暂停散步', exact: true }).click();
    await walk.locator('.walk-turn-stage[data-facing="front"]').waitFor();
    await walk.getByRole('button', { name: '继续散步', exact: true }).click();
    await walk.locator('.walk-turn-stage[data-facing="side"]').waitFor();
    pass('城市散步实际前进、暂停转身和恢复');
    await walk.getByRole('button', { name: '拍照', exact: true }).click();
    await page.getByText('这一刻已收进旅行相册。', { exact: true }).waitFor({ timeout: 20000 });
    await walk.getByRole('button', { name: '打开旅行相册', exact: true }).click();
    const album = page.getByRole('dialog', { name: '旅行相册', exact: true });
    await album.getByRole('button', { name: '查看照片 1', exact: true }).click();
    const downloadPromise = page.waitForEvent('download');
    await album.getByRole('button', { name: '下载原图', exact: true }).click();
    const download = await downloadPromise; await download.saveAs(path.join(output, '散步留影.png'));
    await appBack(); await album.waitFor({ state: 'hidden' }); await walk.waitFor();
    assert.equal(await page.locator('dialog[open]').count(), 1);
    await appBack(); await walk.waitFor({ state: 'hidden' }); assert.equal(new URL(page.url()).hash, '#home');
    pass('相册真实IndexedDB存储与下载，统一返回只关闭顶层');

    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false, `${width}px布局溢出`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: '适老大字', exact: true }).click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
    await page.getByRole('button', { name: '适老大字', exact: true }).click();
    await page.screenshot({ path: path.join(output, '手机小屋.png'), fullPage: true });
    pass('四种宽度及适老大字无横向溢出');

    // 服务工作线程须实际安装完成，之后切断浏览器网络验证真正离线壳与散步图。
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    online = false; await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '打开窗户，出去散步', exact: true }).waitFor();
    await page.locator('.room-window-label').click();
    const offlineWalk = page.getByRole('dialog', { name: '城市散步', exact: true }); await offlineWalk.waitFor();
    const offlineAsset = await page.evaluate(async () => { const r = await fetch('/assets/walk/street-macau-loop.webp'); return { status: r.status, bytes: (await r.blob()).size }; });
    assert.equal(offlineAsset.status, 200); assert.ok(offlineAsset.bytes > 1000);
    await appBack();
    pass('实际断网刷新与城市散步预缓存可用', offlineAsset);
    await context.setOffline(false); online = true;
    assert.equal(report.errors.length, 0); assert.equal(report.resourceErrors.length, 0);
    report.passed = true;
  } catch (error) {
    report.passed = false; report.failure = error instanceof Error ? error.message : String(error);
    await page.screenshot({ path: path.join(output, '失败诊断.png'), fullPage: true }).catch(() => {});
    throw error;
  } finally {
    fs.writeFileSync(path.join(output, `浏览器-${Date.now()}.json`), JSON.stringify(report, null, 2));
    await browser.close();
    console.log(JSON.stringify({ passed: report.passed, checks: report.checks.length, modelStages: report.modelStages, errors: report.errors, failure: report.failure }));
  }
})().catch(error => { console.error(error); process.exit(1); });
