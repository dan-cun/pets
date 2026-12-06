/** 真实 Chrome + 本机 HTTP 原素材；不拦截接口、不模拟模型结果。 */
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || 'C:/Users/12241/mp_env/Lib/site-packages/playwright/driver/package');
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { enterHouse, readJourneys } = require('./入屋验收工具.cjs');
const out = path.resolve('验收记录/三端配置-20261206/布局');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const report = { passed: false, source: '真实 Chrome / 本机 HTTP / 原始素材；CDP 真实限速及离线', modelCalls: 0, viewports: [], checks: [], errors: [] };
  page.on('pageerror', error => report.errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const actor = () => page.locator('.fsj-companion .cat-actor');
  const pass = label => { report.checks.push(label); console.log('PASS', label); };
  async function switchTo(name, action, renderer = 'lottie') {
    await button(name).click();
    await page.locator(`.fsj-companion .cat-actor[data-action="${action}"][data-renderer="${renderer}"]`).waitFor({ timeout: 20000 });
    await page.waitForTimeout(100);
  }
  async function startSampling() {
    await page.evaluate(() => {
      window.__layoutFrames = []; window.__layoutRecord = true;
      const rect = selector => {
        const node = document.querySelector(selector); if (!node) return null;
        const r = node.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height, scroll: node.scrollTop };
      };
      const sample = () => {
        if (!window.__layoutRecord) return;
        const actor = document.querySelector('.fsj-companion .cat-actor');
        const visible = [...actor.querySelectorAll('.cat-idle-layer,.cat-animation-layer')]
          .filter(layer => Number(getComputedStyle(layer).opacity) > 0 && layer.querySelector('svg,img')).length;
        window.__layoutFrames.push({ time: performance.now(), action: actor.dataset.action, renderer: actor.dataset.renderer, visible, windowY: scrollY,
          world: rect('.fsj-world'), controls: rect('.fsj-pet-controls'), pet: rect('.fsj-pet-button'), footer: rect('.fsj-footer'), speech: rect('.fsj-speech'), feedback: document.querySelector('.fsj-control-feedback')?.textContent || '' });
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
  }
  async function finishSampling(label) {
    const samples = await page.evaluate(() => { window.__layoutRecord = false; return window.__layoutFrames; });
    assert.ok(samples.length > 10, `${label}: 样本不足`);
    assert.ok(samples.some(frame => frame.renderer === 'loading'), `${label}: 未覆盖加载`);
    const ranges = {};
    for (const key of ['windowY', 'world.y', 'world.height', 'controls.y', 'controls.height', 'pet.y', 'pet.height', 'footer.y', 'speech.y', 'speech.height']) {
      const values = samples.map(frame => key.split('.').reduce((a, k) => a[k], frame));
      const delta = Math.max(...values) - Math.min(...values);
      ranges[key] = delta;
      assert.ok(delta < 0.6, `${label} ${key} 位移 ${delta}px`);
    }
    const bad = samples.filter(frame => frame.visible !== 1);
    assert.equal(bad.length, 0, `${label}: 空白或重影图层 ${JSON.stringify(bad.slice(0, 2))}`);
    fs.writeFileSync(path.join(out, `${label}-逐帧.json`), JSON.stringify(samples, null, 2));
    report.viewports.push({ label, frames: samples.length, ranges, visibleLayers: 1, loadingFrames: samples.filter(frame => frame.renderer === 'loading').length });
    pass(`${label} 加载/动作/快速切换：场景、控件、气泡和页脚无重排，始终仅一层角色可见`);
  }
  try {
    await page.goto(process.env.WEB_URL || 'http://localhost:5173', { waitUntil: 'networkidle' });
    await enterHouse(page, { name: '布局稳定验收示例猫' });
    await page.locator('.cat-expression-frame').waitFor();
    const before = (await readJourneys(page))[0];
    const writes = [];
    page.on('request', request => { if (['POST', 'PATCH', 'DELETE'].includes(request.method())) writes.push(request.url()); });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 160, downloadThroughput: 240000, uploadThroughput: 240000 });
    for (const [width, height] of [[390, 844], [1100, 1360], [1280, 800], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await switchTo('待机', 'idle', 'svg');
      // 横屏页面可滚动；先固定观察位置，避免 Playwright click 自动滚动混入布局值。
      await page.locator('.fsj-pet-controls').scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      await startSampling();
      await switchTo('喂食', 'eat');
      await switchTo('陪玩', 'play');
      await switchTo('待机', 'idle', 'svg');
      for (let i = 0; i < 3; i++) {
        await button('陪玩').click(); await page.waitForTimeout(35);
        await button('喂食').click(); await page.waitForTimeout(35);
        await button('待机').click();
      }
      await page.waitForTimeout(600);
      await finishSampling(`${width}x${height}`);
      assert.equal(await actor().getAttribute('data-action'), 'idle');
      assert.equal(await page.locator('.cat-animation-layer').count(), 0);
      await page.screenshot({ path: path.join(out, `${width}x${height}-待机.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await cdp.detach();
    await context.setOffline(true);
    await switchTo('喂食', 'eat', 'static');
    assert.match(await page.locator('.fsj-control-feedback').innerText(), /动画暂不可用/);
    await context.setOffline(false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await switchTo('陪玩', 'play', 'static');
    assert.match(await page.locator('.fsj-control-feedback').innerText(), /减少动态效果/);
    pass('真实断网与减少动态模式保留静态角色和明确反馈');
    // 适老/长文检查只测排版，不以示例文字替代任何服务端判断。
    const expansion = await page.evaluate(() => {
      document.querySelector('.journey-theme').classList.add('senior-mode');
      const bubble = document.querySelector('.fsj-speech p');
      bubble.textContent = '这是一段仅用于检查适老排版的示例长文字。'.repeat(8);
      const style = getComputedStyle(bubble);
      return { height: bubble.getBoundingClientRect().height, line: parseFloat(style.lineHeight), overflow: bubble.scrollHeight > bubble.clientHeight + 1 };
    });
    assert.ok(expansion.height > expansion.line * 2.5);
    assert.equal(expansion.overflow, false);
    pass('适老字号与示例长文本自然扩展，无裁切');
    assert.deepEqual((await readJourneys(page))[0], before);
    assert.deepEqual(writes, []);
    assert.deepEqual(report.errors, []);
    pass('无业务写入或页面异常，旅程与阶段数据保持一致');
    report.passed = true;
  } catch (error) {
    report.errors.push(error.stack || String(error)); console.error(error);
    await page.screenshot({ path: path.join(out, '失败现场.png') }).catch(() => {});
  } finally {
    fs.writeFileSync(path.join(out, '浏览器验收.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
  if (!report.passed) process.exitCode = 1;
})();
