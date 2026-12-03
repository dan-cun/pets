const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const errors = [], turns = [], checks = [];
  let completed = false;
  const out = '验收记录/自由对话-20261203'; fs.mkdirSync(out, { recursive: true });
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:5177/');
    await page.getByRole('button', { name: '推门进入', exact: true }).click();
    await page.getByRole('button', { name: '猫咪 好奇心也一起打包' }).click();
    await page.getByRole('button', { name: '收好路线，进入小屋' }).click();
    await page.getByRole('button', { name: '旅行', exact: true }).click();
    await page.getByRole('button', { name: '评估出行准备度', exact: true }).click();
    await page.getByRole('heading', { name: '聊聊出行准备', exact: true }).waitFor();
    const textarea = page.getByRole('textbox', { name: '告诉我你的情况' });
    await textarea.waitFor();
    await page.waitForFunction(() => { const input = document.querySelector('textarea'); return input && !input.disabled; });
    const dialog = page.getByRole('dialog');
    assert.equal(await dialog.locator('select').count(), 0);
    checks.push('自由文本入口，无固定选择表单');
    const send = async (message) => {
      await textarea.fill(message);
      for (let attempt = 0; attempt < 2; attempt++) {
        const responsePromise = page.waitForResponse((r) => r.url().endsWith('/api/pet/readiness/chat') && r.request().method() === 'POST', { timeout: 65000 });
        await page.getByRole('button', { name: attempt === 0 ? '发送回答' : '重试这条回答', exact: true }).click();
        const response = await responsePromise;
        const data = await response.json();
        turns.push({ message, attempt: attempt + 1, status: response.status(), response: data });
        if (response.status() === 503 && data.error === 'EXTRACTION_FAILED' && attempt === 0) {
          await page.getByRole('button', { name: '重试这条回答', exact: true }).waitFor();
          checks.push('真实上游失败后显示重试，未伪装本轮成功');
          continue;
        }
        assert.equal(response.status(), 200, data.message);
        await page.waitForFunction(() => { const el = document.querySelector('textarea'); return el && !el.disabled && el.value === ''; });
        return data;
      }
    };
    const first = await send('我2026年12月18日从香港带一只猫回内地，两人同行，陆路自驾，搬家长住。芯片植入了，喜欢鸡肉，预算5000。');
    assert.ok(first.missing.some((m) => m.field === 'chipId'));
    assert.equal(first.policyChecks.length, 0);
    assert.ok(first.assessment === null || first.assessment.readinessScore === null);
    checks.push('真实模型抽取多项并补问缺项，无关信息不新增要求');
    const second = await send('芯片号156100000000001，ISO11784/11785，2025年1月1日植入，现在能读。动物卫生证书尚未办理。');
    assert.ok(!second.missing.some((m) => m.field === 'certDate'));
    assert.ok(!second.missing.some((m) => m.field === 'chipId'));
    assert.equal(second.facts.find((f) => f.field === 'chipReadable')?.value, 'true');
    assert.ok(!second.missing.some((m) => m.field === 'chipReadable'));
    checks.push('连续对话保留信息，明确未办理不追问证书日期');
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await dialog.evaluate((el) => el.scrollWidth > el.clientWidth + 2), false);
      checks.push(`${width}px无横向溢出`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await textarea.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/对话手机.png` });
    await page.getByRole('button', { name: '开始新对话', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[role="log"]')?.querySelectorAll('article').length === 1);
    checks.push('新对话清空上一轮显示');
    assert.equal(errors.length, 0);
    completed = true;
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    await page.screenshot({ path: `${out}/浏览器失败-${Date.now()}.png` }).catch(() => {});
    throw err;
  } finally {
    const report = { passed: completed && errors.length === 0, at: new Date().toISOString(), source: '真实Chromium + 本地真实HTTP后端 + 配置模型，无拦截/离线替代', checks, errors,
      modelCalls: turns.reduce((n, t) => n + (t.response.meta?.modelCalls || 0), 0),
      modelAttemptsInferredFromApi: turns.reduce((n, t) => n + (t.response.meta?.modelCalls || (t.response.error === 'EXTRACTION_FAILED' ? 1 : 0)), 0), turns };
    fs.writeFileSync(`${out}/浏览器-${Date.now()}.json`, JSON.stringify(report, (key, value) => key === 'sessionId' ? '[REDACTED_SESSION]' : value, 2));
    await browser.close();
    console.log(JSON.stringify({ checks, errors, modelCalls: report.modelCalls }));
  }
})().catch((err) => { console.error(err); process.exit(1); });
