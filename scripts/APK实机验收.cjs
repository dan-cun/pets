// adb forward tcp:9223 localabstract:webview_devtools_remote_<pid> 后执行。
// 直接检查已安装APK的WebView，使用真实公网后端，不伪造请求。
const fs = require('node:fs');
(async () => {
  const target = (await (await fetch('http://127.0.0.1:9223/json/list')).json()).find(t => t.type === 'page');
  if (!target) throw Error('未找到已运行的 APK WebView');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0; const pending = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); const p = pending.get(m.id); if (p) { pending.delete(m.id); m.error ? p.reject(Error(JSON.stringify(m.error))) : p.resolve(m.result); } };
  const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, {resolve,reject}); ws.send(JSON.stringify({id,method,params})); });
  const evaluate = async expression => { const r = await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true}); if(r.exceptionDetails) throw Error(r.exceptionDetails.text); return r.result.value; };
  const wait = async expression => { for(let i=0;i<60;i++) { if(await evaluate(expression)) return; await new Promise(r=>setTimeout(r,500)); } throw Error(`Timeout: ${expression}`); };
  const click = async text => { const found = await evaluate(`(()=>{const e=[...document.querySelectorAll('button')].find(e=>e.innerText.replace(/\\s/g,'').includes(${JSON.stringify(text)}));if(e){e.click();return true}return false})()`); if(!found) throw Error('缺少按钮：'+text); };
  const report = {timestamp:new Date().toISOString(),sourceType:'已安装Android13模拟器APK，通过真实WebView CDP检查',modelCalls:0,checks:[]};
  try {
    await call('Page.navigate',{url:'https://localhost/'});
    await wait(`document.body?.innerText.includes('推门进入')`);
    await click('推门进入'); await click('猫咪'); await click('收好路线');
    await wait(`!!document.querySelector('.real-room')`);
    report.checks.push('APK安装启动与进入小屋');
    await click('春日喵屋');
    await wait(`document.querySelector('.real-room')?.dataset.scene==='spring'&&document.querySelector('.real-room-bg').complete&&document.querySelector('.real-room-bg').naturalWidth>0`);
    report.checks.push('APK春日场景与角色资源正常');
    const screen=await call('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync('验收记录/发布-20261202/APK春日场景.png',Buffer.from(screen.data,'base64'));
    await click('暖黄喵屋'); await click('准备旅行');
    await wait(`!!document.querySelector('.j-verdict')`);
    const data=await evaluate(`({title:document.querySelector('.j-verdict')?.innerText,errors:[...document.querySelectorAll('[role=alert]')].map(e=>e.innerText),apiResources:performance.getEntriesByType('resource').filter(e=>e.name.includes('/api/calculate')).map(e=>({url:e.name,duration:e.duration}))})`);
    if(!data.apiResources.length||data.errors.length) throw Error(JSON.stringify(data));
    report.checks.push('APK通过公网后端获取实际测算结果');report.api=data;
    const screen2=await call('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync('验收记录/发布-20261202/APK旅行页面.png',Buffer.from(screen2.data,'base64'));report.passed=true;
  } catch(e) {report.passed=false;report.failure=e.message;process.exitCode=1;}
  finally { fs.writeFileSync('验收记录/发布-20261202/APK安装验收.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));ws.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
