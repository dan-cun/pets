/** 真实生产构建HTTP + Chromium Service Worker缓存；无请求拦截，不调用模型，不代表业务联网验收。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/12241/mp_env/Lib/site-packages/playwright/driver/package');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.resolve('验收记录/PR4同步-20261205');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const report = { passed:false, source:'actual_production_HTTP_Chromium_ServiceWorker_cache', modelCalls:0, model:null, checks:[], errors:[], scope:'静态图片缓存验收，不替代业务联网模型验收' };
(async () => {
  fs.mkdirSync(output, { recursive:true });
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROMIUM_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(process.env.SCENE_PREVIEW_URL || 'http://localhost:4174/', { waitUntil:'networkidle' });
    await page.waitForFunction(async () => Boolean(navigator.serviceWorker.controller) && (await caches.keys()).includes('bb-shell-v34-seven-stage-scenes'));
    const entries = [
      ...read('web/public/assets/scenes/素材台账.json').entries.map(item => ({ url:`assets/scenes/${item.file}`, hash:item.sha256 })),
      ...read('web/public/assets/rooms/素材台账.json').entries.filter(item => /room-(warm|spring)\.webp$/.test(item.output)).map(item => ({ url:item.output.replace('web/public/', ''), hash:item.outputSha256 })),
    ];
    assert.equal(entries.length, 8);
    const actual = await page.evaluate(async entries => {
      const cache = await caches.open('bb-shell-v34-seven-stage-scenes');
      const results = [];
      for (const item of entries) {
        const response = await cache.match(new URL(item.url, location.href).href, { ignoreVary:true });
        if (!response?.ok) throw new Error('未预缓存图片: ' + item.url);
        const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
        const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        results.push({ url:item.url, hash, expected:item.hash });
      }
      return results;
    }, entries);
    for (const item of actual) assert.equal(item.hash, item.expected, item.url);
    report.checks = actual.map(({ url, hash }) => ({ url, hash, passed:true }));
    report.browser = browser.version();
    report.node = process.version;
    report.passed = true;
  } catch (error) { report.errors.push(error.stack || String(error)); process.exitCode=1; }
  finally { await browser.close(); fs.writeFileSync(path.join(output,'场景缓存验收.json'),JSON.stringify(report,null,2)); console.log(JSON.stringify(report)); }
})();
