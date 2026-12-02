/** 真实浏览器布局验收，使用明确标注的预置示例；不调用或替代联网模型验收。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = path.resolve('验收记录/长场景');
fs.mkdirSync(dir, { recursive: true });
const report = { timestamp: new Date().toISOString(), sourceType: '本地生产构建 + 真实Chromium + 原有素材；预置示例仅用于布局', modelCalls: 0, model: null, checks: [], errors: [], versions: { node: process.version } };
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  try {
    report.versions.browser = browser.version();
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    page.on('pageerror', e => report.errors.push(e.message));
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4175/');
    await page.getByRole('button', { name: '猫咪去澳门', exact: true }).click();
    await page.getByRole('button', { name: '回小屋', exact: true }).click();
    const original = await page.evaluate(() => localStorage.getItem('bb.pet.journey.v1'));
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const senior of [false, true]) {
        if (await page.getByRole('button', { name: '适老大字', exact: true }).getAttribute('aria-pressed') !== String(senior)) await page.getByRole('button', { name: '适老大字', exact: true }).click();
        for (const room of ['暖黄喵屋', '春日喵屋']) {
          await page.getByRole('button', { name: room, exact: true }).click();
          await page.locator('.real-room-bg').evaluate(img => img.decode());
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          const stage = await page.locator('.real-room').boundingBox();
          assert.ok(stage.height > 844);
          for (const button of await page.locator('.real-room button, .real-room-switch button').all()) {
            await button.scrollIntoViewIfNeeded();
            const box = await button.boundingBox();
            assert.ok(box.width >= 44 && box.height >= 44, '44px触控区');
            assert.ok(await button.evaluate(el => {
              const r = el.getBoundingClientRect();
              return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }), `按钮被遮挡: ${await button.innerText()}`);
          }
          await page.getByRole('button', { name: /猫外观 ·/ }).click();
          for (const option of await page.locator('.cat-skins button').all()) {
            await option.scrollIntoViewIfNeeded();
            const box = await option.boundingBox();
            assert.ok(box.width >= 44 && box.height >= 44);
            assert.ok(await option.evaluate(el => {
              const r = el.getBoundingClientRect();
              return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }), '外观选项被遮挡');
          }
          await page.getByRole('button', { name: /猫外观 ·/ }).click();
          report.checks.push(`${width}px ${senior ? '大字' : '常规'} ${room}：长场景、无横溢出、全部热区和外观选项可命中`);
        }
      }
    }
    await page.getByRole('button', { name: '适老大字', exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: '摸摸宠物', exact: true }).click();
    await page.getByText('收到你的摸摸啦！', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('bb.pet.journey.v1')), original);
    await page.getByRole('button', { name: '切换夜间模式', exact: true }).click();
    await page.screenshot({ path: path.join(dir, '春日夜间-390.png'), fullPage: true });
    await page.getByRole('button', { name: '切换夜间模式', exact: true }).click();
    await page.screenshot({ path: path.join(dir, '春日长场景-390.png'), fullPage: true });
    await page.getByRole('button', { name: '暖黄喵屋', exact: true }).click();
    await page.screenshot({ path: path.join(dir, '暖黄长场景-390.png'), fullPage: true });
    await page.getByRole('button', { name: '旅行', exact: true }).click();
    assert.equal(await page.evaluate(() => location.hash), '#travel');
    await page.getByRole('button', { name: '回小屋', exact: true }).click();
    await page.getByRole('button', { name: '检查', exact: true }).click();
    assert.equal(await page.evaluate(() => location.hash), '#customs');
    await page.getByRole('button', { name: '回小屋', exact: true }).click();
    await page.getByRole('button', { name: '档案', exact: true }).click();
    await page.locator('.cabinet-page').waitFor();
    report.checks.push('实际点按宠物反馈、档案、旅行、检查；换景不改旅行档案；夜间截图');
    assert.equal(report.errors.length, 0);
    report.passed = true;
  } catch (e) { report.passed = false; report.failure = String(e.stack || e); process.exitCode = 1; }
  finally { fs.writeFileSync(path.join(dir, '浏览器验收.json'), JSON.stringify(report, null, 2) + '\n'); await browser.close(); }
})();
