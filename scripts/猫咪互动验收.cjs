/** 实际 Chromium、生产构建和原始素材；不伪造网络响应，不代替联网模型验收。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fingerprint = () => {
  const files = ["web/dist/index.html", ...fs.readdirSync("web/dist/assets").filter((name) => /\.(js|css)$/.test(name)).sort().map((name) => `web/dist/assets/${name}`)];
  return createHash("sha256").update(files.map((file) => `${file}:${createHash("sha256").update(fs.readFileSync(file)).digest("hex")}`).join("\n")).digest("hex");
};
const dir = path.resolve("验收记录/猫咪互动");
fs.mkdirSync(dir, { recursive: true });
const report = { timestamp: new Date().toISOString(), sourceType: "真实 Chromium + Vite 生产预览 + 用户本地素材", node: process.version, modelCalls: 0, scope: "前端资源及互动，不涉及模型判断；示例档案明确标为预置示例", checks: [], errors: [] };
report.buildSha256 = fingerprint();
const check = (name) => { report.checks.push(name); console.log("PASS", name); };
const base = process.env.PREVIEW_URL || "http://127.0.0.1:4173/";
async function home(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "猫咪去澳门", exact: true }).click();
  await page.getByRole("button", { name: "回小屋", exact: true }).click();
  await page.locator(".cat-actor").waitFor();
}
async function ready(page, skin, action = "idle") {
  await page.locator(`.cat-actor[data-skin="${skin}"][data-action="${action}"][data-renderer="lottie"] svg`).waitFor({ timeout: 16000 });
}
async function waitForMotion(page) {
  const firstFrame = await page.locator(".cat-animation svg").innerHTML();
  // 最长待机为5秒；覆盖完整循环，不能以某一瞬间恰好相同认定静止。
  await page.waitForFunction((first) => {
    const svg = document.querySelector(".cat-animation svg");
    return svg && svg.innerHTML !== first;
  }, firstFrame, { timeout: 6500, polling: "raf" });
  report.motionEvidence ??= [];
  report.motionEvidence.push({ skin: await page.locator(".cat-actor").getAttribute("data-skin"), changed: true, method: "实际SVG渲染DOM与首帧不同，最长等待6500ms" });
}
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    page.on("pageerror", (error) => report.errors.push(error.message));
    await home(page);
    await ready(page, "black");
    const before = await page.evaluate(() => localStorage.getItem("bb.pet.journey.v1"));
    await page.getByRole("button", { name: /猫外观 ·/ }).click();
    for (const [skin, name] of [["black", "黑猫"], ["calico", "三花猫"], ["tuxedo", "奶牛猫"], ["fluffy", "绵绵猫"], ["blue", "蓝眼猫"]]) {
      await page.getByRole("button", { name, exact: true }).click();
      await ready(page, skin);
      await waitForMotion(page);
      for (const [action, label] of [["eat", "喂食"], ["play", "陪玩"]]) {
        await page.getByRole("button", { name: label, exact: true }).click();
        await ready(page, skin, action);
        await ready(page, skin, "idle");
      }
      check(`${name}：实际待机、喂食、陪玩播放及自动恢复`);
    }
    await page.getByRole("button", { name: "三花猫", exact: true }).click();
    await page.getByRole("button", { name: "陪玩", exact: true }).click();
    await ready(page, "calico", "play");
    await page.getByRole("button", { name: "奶牛猫", exact: true }).click();
    await ready(page, "tuxedo");
    await page.waitForTimeout(9500);
    assert.equal(await page.locator(".cat-actor").getAttribute("data-skin"), "tuxedo");
    for (const label of ["喂食", "陪玩", "待机"]) await page.getByRole("button", { name: label, exact: true }).click();
    await ready(page, "tuxedo");
    await page.getByRole("button", { name: "春日喵屋", exact: true }).click();
    await ready(page, "tuxedo");
    assert.equal(await page.evaluate(() => localStorage.getItem("bb.pet.skin.v1")), "tuxedo");
    assert.equal(await page.evaluate(() => localStorage.getItem("bb.pet.journey.v1")), before);
    check("中断动作、连续操作、换景保留外观且旅行档案不变");
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      for (const button of await page.locator(".cat-actions button, .cat-skins button").all()) {
        const box = await button.boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44);
      }
      await page.screenshot({ path: path.join(dir, `小屋-${width}.png`), fullPage: true });
    }
    check("320/390/768/1280宽度无横向溢出，互动按钮至少44px");
    await home(page);
    await ready(page, "tuxedo");
    check("刷新后恢复已选外观");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator('.cat-actor[data-renderer="static"]').waitFor();
    await page.getByRole("button", { name: "喂食", exact: true }).click();
    await page.locator('.cat-actor[data-action="eat"]').waitFor();
    await page.locator('.cat-actor[data-action="idle"]').waitFor();
    check("减少动态效果使用静态图，互动可结束");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
    });
    // 删除尚未加载的动作缓存，测试真实断网下的加载失败。
    await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) if (request.url.includes("/assets/cats/blue/")) {
          if (request.url.endsWith(".json")) await cache.delete(request);
        }
      }
    });
    await context.setOffline(true);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByRole("button", { name: /猫外观 ·/ }).click();
    await page.getByRole("button", { name: "蓝眼猫", exact: true }).click();
    await page.getByText("动画暂不可用，已使用静态展示。", { exact: false }).waitFor();
    await page.locator(".cat-static img").evaluate((img) => img.decode());
    await page.getByRole("button", { name: "喂食", exact: true }).click();
    await page.locator('.cat-actor[data-action="idle"]').waitFor();
    await page.getByRole("button", { name: "暖黄喵屋", exact: true }).click();
    await page.locator(".real-room-bg").evaluate((img) => img.decode());
    check("真实断网：未缓存动画静态回退，互动结束，背景可切换");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "猫咪去澳门", exact: true }).click();
    await page.getByRole("button", { name: "回小屋", exact: true }).click();
    await page.locator(".cat-static img").evaluate((img) => img.decode());
    assert.equal(await page.locator(".cat-actor").getAttribute("data-skin"), "blue");
    check("真实断网刷新后保留外观及静态形象");
    await context.setOffline(false);
    const fresh = await browser.newContext({ serviceWorkers: "block" });
    const dog = await fresh.newPage();
    await dog.goto(base, { waitUntil: "networkidle" });
    await dog.getByRole("button", { name: "狗狗去香港", exact: true }).click();
    await dog.getByRole("button", { name: "回小屋", exact: true }).click();
    assert.equal(await dog.locator(".cat-companion").count(), 0);
    await dog.locator(".real-room-pet > svg").waitFor();
    check("狗保留原形象，不显示猫外观与互动");
    assert.equal(report.errors.length, 0);
    assert.equal(fingerprint(), report.buildSha256, "验收期间生产构建不能发生变化");
    report.passed = true;
    report.browser = browser.version();
  } catch (error) {
    report.passed = false;
    report.failure = String(error.stack || error);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(dir, "浏览器验收.json"), JSON.stringify(report, null, 2) + "\n");
    await browser.close();
  }
})();
