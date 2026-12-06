const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/12241/mp_env/Lib/site-packages/playwright/driver/package');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { enterHouse, readJourneys } = require('./入屋验收工具.cjs');
const output = path.resolve('验收记录/纯对话界面-20261206'); fs.mkdirSync(output, { recursive: true });
const layoutOnly = process.argv.includes('--layout-only');
const report = { passed: false, source: '真实Chrome、本地真实HTTP、项目配置远端模型；合成个人情况；无拦截或mock', modelStages: [], checks: [], errors: [], limitations: ['非Android实机或手机软键盘验收', '未重新核准政策时效', '未故障注入网络或替代模型；失败重试分支另以静态复核为界限'] };
(async () => {
 const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
 const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const page = await context.newPage();
 const pass = name => { report.checks.push(name); console.log('PASS', name); };
 const button = name => page.getByRole('button', { name, exact: true });
 const field = () => page.getByRole('textbox', { name: '告诉我你的情况', exact: true });
 page.on('pageerror', e => report.errors.push(e.message));
 const snapshots = [];
 page.on('request', req => { if (req.method() === 'PATCH' && /\/api\/pet\/journeys\//.test(req.url())) snapshots.push(req.postDataJSON()); });
 async function send(message, stage) {
  const response = page.waitForResponse(r => r.url().endsWith('/api/pet/readiness/chat') && r.request().postDataJSON()?.message === message, { timeout: 100000 });
  await field().fill(message); await button('发送').click();
  await page.locator('.readiness-message[data-role="user"]').last().getByText(message, { exact: true }).waitFor();
  const res = await response, data = await res.json();
  report.modelStages.push({ stage, status: res.status(), model: data.meta?.generatedBy ?? null, calls: data.meta?.modelCalls ?? null, failure: res.ok ? null : data.error ?? data.message, source: '合成用户自报＋已加载规则包＋配置真实模型' });
  assert.equal(res.status(), 200, data.message); assert.equal(data.meta.modelCalls, 1); assert.ok(!/offline|fallback|deterministic/.test(data.meta.generatedBy));
  await page.waitForFunction(() => !document.querySelector('textarea')?.disabled); return data;
 }
 async function geometry() {
  return page.getByRole('dialog').evaluate(el => {
   const log = el.querySelector('[role="log"]'), form = el.querySelector('form'), rect = el.getBoundingClientRect(), f = form.getBoundingClientRect();
   return { overflow: el.scrollWidth > el.clientWidth + 2, outerScroll: el.scrollHeight > el.clientHeight + 2, bottom: f.bottom, top: f.top, dialogBottom: rect.bottom, logHeight: log.clientHeight, viewport: innerHeight };
  });
 }
 try {
  await page.goto(process.env.JOURNEY_BROWSER_URL || 'http://localhost:5173', { waitUntil: 'networkidle' });
  await enterHouse(page, { name: '纯对话验收示例猫', route: 'hk-mainland' }); const before = (await readJourneys(page))[0];
  await button('聊聊出行准备').click(); await field().waitFor(); await page.waitForFunction(() => !document.querySelector('textarea')?.disabled);
  const dialog = page.getByRole('dialog');
  assert.equal(await dialog.locator('select,details,.j-card,.j-notice').count(), 0);
  for (const text of ['必需信息已明确', '把聊过的资料收进行程', '查看已记录的信息与待办', '辅助工具：核对一篇攻略', '档案提示：']) assert.ok(!(await dialog.innerText()).includes(text));
  assert.equal(await page.getByRole('log').locator('article').count(), 1); pass('首次打开仅助手消息、输入框、发送和小新对话入口，无原说明/表格/结果卡');
  for (const [width, height] of [[320,740],[390,844],[768,1024],[1280,800],[844,390]]) {
   await page.setViewportSize({ width, height }); const g = await geometry(); assert.equal(g.overflow, false, JSON.stringify(g)); assert.equal(g.outerScroll, false, JSON.stringify(g)); assert.ok(g.bottom <= g.viewport && g.top >= 0 && g.logHeight > 30, JSON.stringify(g));
   if (width === 390 || width === 1280) await page.screenshot({ path: path.join(output, `${width}-初始纯对话.png`) });
  } pass('五种屏幕及横屏无横向溢出，消息独立滚动，底部输入可见');
  assert.equal(await field().evaluate(el => getComputedStyle(el).resize), 'none');
  if (layoutOnly) { pass('最终输入框禁止拖拽，保持自适应高度'); report.passed = true; return; }
  await page.setViewportSize({ width: 390, height: 844 });
  const first = await send('以下是功能验收的合成个人情况：我计划2026年12月20日从内地带一只猫去香港，两个人同行，陆路自驾，搬家长住。芯片尚未植入。我计划提前12小时通知香港渔护署。宠物喜欢鸡肉，预算5000元。', '首轮条目抽取与政策检查');
  assert.equal(first.confirmedInput.route, 'mainland-hk'); assert.equal(first.confirmedInput.partySize, 2); assert.equal(first.assessment.readinessScore, null);
  assert.ok(first.missing.length > 0); const policy = first.policyChecks.find(p => p.id === 'hk-notice-hours'); assert.ok(policy); assert.equal(policy.resolution, 'not_met');
  const bubble = page.locator('.readiness-message[data-role="assistant"]').last().locator('.readiness-message-bubble');
  assert.ok((await bubble.innerText()).includes(policy.detail)); assert.equal(await bubble.getByRole('link', { name: '查看政策来源' }).count(), first.policyChecks.filter(p => p.url).length);
  assert.ok(!first.missing.some(q => /预算|食物|鸡肉/.test(q.question))); assert.equal(snapshots.length, 0); assert.deepEqual((await readJourneys(page))[0], before);
  pass('真实模型多项理解、缺项追问和明文核验在同一气泡，无关偏好不加要求，未确认不写档');
  const second = await send('更正刚才的安排：同行人数改为3人，我会提前48小时通知香港渔护署。其余行程安排不变。', '连续更正与政策回核');
  assert.equal(second.sessionId, first.sessionId); assert.equal(second.confirmedInput.partySize, 3); assert.equal(second.policyChecks.find(p => p.id === 'hk-notice-hours').resolution, 'met');
  assert.equal(await button('确认存入行程').count(), 1); await button('确认存入行程').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, '390-气泡内确认.png') });
  const applied = page.waitForResponse(r => r.request().method() === 'PATCH' && new URL(r.url()).pathname === '/api/pet/journeys/' + before.id);
  await button('确认存入行程').click(); assert.equal((await applied).status(), 200);
  await page.getByText('资料已存入当前旅程。我们可以接着聊；保存资料不会代你完成阶段或通关。', { exact: true }).waitFor();
  const saved = (await readJourneys(page))[0]; assert.equal(saved.id, before.id); assert.equal(saved.input.route, 'mainland-hk'); assert.equal(saved.input.partySize, 3); assert.equal(saved.input.chip.id, undefined); assert.equal(saved.currentStage, 'profile'); assert.deepEqual(saved.completedStages, []); assert.deepEqual(saved.records, before.records); assert.equal((await readJourneys(page)).length, 1); assert.equal(snapshots.length, 1);
  assert.equal(await page.getByRole('log').locator('article').count(), 6); assert.ok(await dialog.isVisible()); pass('气泡显式确认PATCH原旅程一次，保留未知/办理记录/阶段，保存后聊天及历史保留');
  const third = await send('芯片还没有植入，狂犬疫苗尚未接种，全面免疫记录尚未准备，动物卫生证书没有办理。', '保存后同会话继续追问');
  assert.equal(third.sessionId, first.sessionId); assert.ok(!third.missing.some(q => ['chipId','chipDate','firstShot','certDate'].includes(q.field))); assert.equal(third.assessment.readinessScore, null); assert.equal(snapshots.length, 1);
  pass('保存更新input后仍沿用同一服务端会话，明确未办不追问不存在的材料日期');
  for (const width of [320,390,1280]) { await page.setViewportSize({width,height:844}); const g=await geometry(); assert.equal(g.overflow,false);assert.equal(g.outerScroll,false);assert.ok(g.bottom<=g.viewport); if(width!==320)await page.screenshot({path:path.join(output,`${width}-连续对话.png`)}); }
  await page.getByRole('log').evaluate(el => el.scrollTop = 0); await page.screenshot({ path: path.join(output,'1280-聊天记录顶部.png') }); pass('长对话后输入区保持可见，消息可独立回看');
  await button('开始新对话').click(); await page.waitForFunction(()=>document.querySelector('[role="log"]')?.querySelectorAll('article').length===1 && !document.querySelector('textarea')?.disabled); assert.equal(await button('确认存入行程').count(),0); assert.equal(snapshots.length,1); pass('小入口新对话清空历史和旧确认，不改已保存旅程');
  await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({state:'detached'}); await button('聊聊出行准备').click(); await page.waitForFunction(()=>!document.querySelector('textarea')?.disabled); assert.equal(await page.getByRole('log').locator('article').count(),1); pass('关闭返回主场景，再打开是新的干净对话');
  const other=await context.newPage(); await other.goto(process.env.JOURNEY_BROWSER_URL||'http://localhost:5173',{waitUntil:'networkidle'});await other.locator('.fsj-scene').waitFor();await other.getByRole('button',{name:/游客空间，当前游客/}).click();await other.getByRole('button',{name:'切换为新游客',exact:true}).click();await other.getByRole('button',{name:'确认开始新空间',exact:true}).click();await page.locator('.welcome-cover').waitFor();assert.equal(await page.getByRole('dialog').count(),0);assert.equal(await page.getByRole('log').count(),0);assert.notEqual(await page.evaluate(()=>document.body.style.overflow),'hidden');await other.close();pass('跨标签换游客立即清理旧聊天、弹层与滚动锁');
  assert.deepEqual(report.errors, []); report.passed=true;
 } catch(e) { report.errors.push(e.stack||String(e)); console.error(e.message); await page.screenshot({path:path.join(output,`失败-${Date.now()}.png`)}).catch(()=>{}); }
 finally {report.modelCalls=report.modelStages.reduce((sum,s)=>sum+(s.calls||0),0);const record=JSON.stringify(report,null,2);const name=layoutOnly?'布局验收':'浏览器验收';fs.writeFileSync(path.join(output,name+'.json'),record);fs.writeFileSync(path.join(output,`${name}-${Date.now()}.json`),record);await browser.close();}
 console.log(JSON.stringify(report));if(!report.passed)process.exitCode=1;
})();
