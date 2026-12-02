/** 对生产页面实际断网验收，仅验证页面离线行为，不作为联网模型验收。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const dir = path.resolve("验收记录/小屋前端");
const report = {
  timestamp: new Date().toISOString(),
  sourceType: "已访问的实际生产页面 + 浏览器离线模式",
  modelCalls: 0,
  scope: "离线页面验收，不替代联网模型验收",
  checks: [],
  errors: [],
};
(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => report.errors.push(e.message));
    await page.goto("http://127.0.0.1:3001/", { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((resolve) =>
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            resolve,
            { once: true },
          ),
        );
    });
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "猫咪去澳门", exact: true }).click();
    await page.getByRole("heading", { name: "一起准备这趟旅行" }).waitFor();
    await page
      .getByText("预置示例 · 仅展示示例档案的规则结果", { exact: false })
      .waitFor();
    assert.equal(await page.locator(".j-timeline > li").count(), 4);
    await page.getByRole("button", { name: "去做一次出发检查" }).click();
    await page
      .getByRole("button", { name: "芯片扫描记录", exact: false })
      .click();
    await page.getByRole("button", { name: "回到完整旅行清单" }).click();
    await page.getByRole("button", { name: "体检一篇攻略" }).click();
    await page.getByText("这个面板暂时打不开", { exact: false }).waitFor();
    await page.getByRole("button", { name: "回小屋", exact: true }).click();
    await page.getByRole("heading", { name: "小橘的小屋" }).waitFor();
    await page.getByRole("button", { name: "春日喵屋" }).click();
    assert.equal(
      await page.locator(".real-room").getAttribute("data-scene"),
      "spring",
    );
    assert.equal(
      await page
        .locator(".real-room-bg")
        .evaluate((img) => img.complete && img.naturalWidth > 0),
      true,
    );
    await page.getByRole("button", { name: "暖黄喵屋" }).click();
    await page.locator(".real-room-bg").evaluate((img) => img.decode());
    assert.equal(
      await page
        .locator(".real-room-bg")
        .evaluate((img) => img.naturalWidth > 0),
      true,
    );
    report.checks.push("两套本地场景在断网下均可切换");
    report.checks.push(
      "断网刷新封面",
      "首次离线打开澳门预置示例",
      "材料核对可用",
      "缺失懒加载资源局部降级",
      "回小屋主界面保留",
    );
    await page.screenshot({
      path: path.join(dir, "06-离线小屋.png"),
      fullPage: true,
    });
    report.passed = report.errors.length === 0;
    assert.equal(report.passed, true);
    await context.close();
  } catch (error) {
    report.passed = false;
    report.failure = error.message;
    process.exitCode = 1;
    console.error(error.stack);
  } finally {
    await browser.close();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "离线验收.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(JSON.stringify(report));
  }
})();
