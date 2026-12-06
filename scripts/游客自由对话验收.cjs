/** Real configured model through actual authenticated browser request. No mocks. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/12241/mp_env/Lib/site-packages/playwright/driver/package');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { enterHouse, readJourneys } = require('./入屋验收工具.cjs');
const output = path.resolve('验收记录/七阶段画册-20261205'); fs.mkdirSync(output,{recursive:true});
const report = { passed:false, sourceType:'real_browser_local_Hono_configured_remote_model', modelStages:[], checks:[], errors:[] };
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}); const page=await context.newPage();
  try {
    await page.goto(process.env.JOURNEY_BROWSER_URL||'http://localhost:5173',{waitUntil:'networkidle'});
    await enterHouse(page,{name:'对话验收示例猫',route:'hk-mainland'});
    const before=(await readJourneys(page))[0];
    await page.getByRole('button',{name:'聊聊出行准备',exact:true}).click();
    const field=page.getByRole('textbox',{name:'告诉我你的情况',exact:true}); await field.waitFor();
    await page.waitForFunction(()=>!document.querySelector('textarea')?.disabled);
    assert.equal(await page.getByRole('dialog').locator('select').count(),0);
    const response=page.waitForResponse(r=>r.url().endsWith('/api/pet/readiness/chat')&&r.request().postDataJSON()?.message,{timeout:100000});
    await field.fill('这是功能验收用的合成个人情况：我计划2026年12月20日从香港带一只猫回内地，两个人同行，陆路自驾，搬家长住。芯片已经植入但号码我还没带，疫苗已经打过，动物卫生证书还没有办理。请只核对我已明确提供的情况。');
    await page.getByRole('button',{name:'发送',exact:true}).click();
    const result=await response; const data=await result.json();
    report.modelStages.push({stage:'guest_readiness_extract_and_apply',status:result.status(),model:data.meta?.generatedBy,calls:data.meta?.modelCalls,phase:data.phase,source:'user synthetic self-report + configured policy pack; remote model'});
    assert.equal(result.status(),200,data.message); assert.equal(data.meta.modelCalls,1); assert.ok(data.meta.generatedBy&&!/fallback|offline/i.test(data.meta.generatedBy));
    assert.equal(data.confirmedInput.route,'hk-mainland'); assert.equal(data.confirmedInput.partySize,2); assert.equal(data.confirmedInput.chip.id,undefined);
    const applied=page.waitForResponse(r=>r.request().method()==='PATCH'&&new URL(r.url()).pathname==='/api/pet/journeys/'+before.id);
    await page.getByRole('button',{name:'确认存入行程',exact:true}).click();
    assert.equal((await applied).status(),200);
    await page.getByText('资料已存入当前旅程。我们可以接着聊；保存资料不会代你完成阶段或通关。',{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.bb-drawer-root').waitFor({state:'detached'});
    const after=await readJourneys(page);assert.equal(after.length,1);assert.equal(after[0].id,before.id);assert.ok(after[0].revision>before.revision);assert.equal(after[0].currentStage,'profile');assert.deepEqual(after[0].completedStages,[]);
    await page.getByRole('button',{name:'打开宠物和旅行档案',exact:true}).click();
    await page.getByRole('heading',{name:'行程与宠物档案',exact:true}).waitFor();
    assert.equal(await page.getByLabel('路线',{exact:true}).inputValue(),'hk-mainland');
    assert.equal(await page.getByLabel('同行人数',{exact:true}).inputValue(),'2');
    assert.equal(await page.locator('.fsj-scene').getAttribute('data-stage'),'profile');
    report.checks=['真实模型完成自由对话提取并保留未知芯片号','真实入屋建档后，显式PATCH应用到原行程，未新增旅程或推进阶段','游客身份请求认证与页面无表格提问']; report.passed=true;
    await page.screenshot({path:path.join(output,'手机-对话带入资料.png')});
  }catch(e){report.errors.push(e.stack||String(e));console.error(e.message);}
  finally{const record=JSON.stringify(report,null,2);fs.writeFileSync(path.join(output,'联网对话验收.json'),record);fs.writeFileSync(path.join(output,`联网对话验收-${Date.now()}.json`),record);await browser.close();}
  console.log(JSON.stringify({passed:report.passed,modelStages:report.modelStages,checks:report.checks,errors:report.errors})); if(!report.passed)process.exitCode=1;
})();
