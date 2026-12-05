const { chromium }=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=process.env.JOURNEY_BROWSER_URL || 'http://localhost:5173';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {enterHouse,readJourneys}=require('./入屋验收工具.cjs');
const output=path.resolve('验收记录/窗外画廊与按钮转场-20261205');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
 const errors=[],checks=[];page.on('pageerror',e=>errors.push(e.message));const pass=name=>{checks.push(name);console.log('PASS',name)};
 const button=name=>page.getByRole('button',{name,exact:true});
 const paw=()=>page.locator('.paw-page-transition[data-active]');
 try{
  await page.goto(base);await enterHouse(page,{name:'侧边动效验收猫',route:'mainland-macau'});
  const original=(await readJourneys(page))[0];
  for(const [width,height] of [[390,844],[1280,800]]){
   await page.setViewportSize({width,height});
   for(const name of ['打开宠物和旅行档案','查看办理日程与当前任务','打开材料行李箱','查看待核事项和联系方式','上传照片，打开旅途画册','聊聊出行准备','查看全程路线与阶段要求','查看旅程与设置']){
    await button(name).click();await paw().waitFor();assert.equal(await page.getByRole('dialog').count(),0);
    if(name==='打开宠物和旅行档案'){
     await page.waitForTimeout(260);await page.screenshot({path:path.join(output,width+'-猫爪.png')});
     await button('跳过转场').click();
    }
    await page.getByRole('dialog').waitFor();await paw().waitFor({state:'detached'});
    await page.waitForTimeout(50);assert.ok(await page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),name+' focus');
    await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'detached'});
    assert.notEqual(await page.evaluate(()=>document.body.style.overflow),'hidden');
   }
   pass(width+'宽：六个侧边功能、路线与设置均有猫爪，支持跳过，焦点和关闭正常');
  }
  await button('打开窗户，进入2D城市画廊').click();await page.locator('.fsj-gallery-window[data-phase="opening"]').waitFor();assert.equal(await paw().count(),0);
  await page.locator('.walk-opening .house-window-art[data-room="warm"]').waitFor();assert.equal(await paw().count(),0);
  await page.locator('.walk-pet[data-moving="true"]').waitFor();assert.equal(await paw().count(),0);
  await button('结束散步回小屋').click();await page.locator('.city-walk-dialog').waitFor({state:'detached'});assert.equal(await paw().count(),0);
  pass('开窗保持原地开合和同款窗框推进，进出街景均无猫爪');
  assert.deepEqual((await readJourneys(page))[0],original);pass('按钮浏览和散步不修改旅程资料或阶段');
  await page.emulateMedia({reducedMotion:'reduce'});await button('打开宠物和旅行档案').click();await page.getByRole('dialog').waitFor();assert.equal(await paw().count(),0);
  await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'detached'});pass('减少动态时侧边按钮直接打开面板');
  await page.emulateMedia({reducedMotion:'no-preference'});await button('上传照片，打开旅途画册').click();await paw().waitFor();
  const other=await context.newPage();await other.goto(base);await other.getByRole('button',{name:/游客空间，当前游客/}).click();await other.getByRole('button',{name:'切换为新游客',exact:true}).click();await other.getByRole('button',{name:'确认开始新空间',exact:true}).click();
  await page.locator('.welcome-cover').waitFor();assert.equal(await paw().count(),0);assert.equal(await page.getByRole('dialog').count(),0);pass('切换游客清理未完成转场，不打开旧身份面板');
  assert.deepEqual(errors,[]);
 }catch(e){await page.screenshot({path:path.join(output,'失败.png')});throw e;}
 finally{fs.writeFileSync(path.join(output,'结果.json'),JSON.stringify({checks,errors},null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
