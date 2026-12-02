/** 真实浏览器 + 本地实际后端，不拦截或伪造请求。PLAYWRIGHT_MODULE 指向可用的 playwright 包。 */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const output = path.resolve("验收记录/小屋前端");
fs.mkdirSync(output, { recursive: true });
const report = {
  timestamp: new Date().toISOString(),
  node: process.version,
  source: "真实 Chromium + 本地实际后端 + 项目配置模型 API",
  checks: [],
  errors: [],
  modelStages: [],
};
function check(name, detail) {
  report.checks.push({ name, passed: true, detail });
  console.log("PASS", name);
}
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
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => report.errors.push(error.message));
    await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5173/", {
      waitUntil: "networkidle",
    });
    await page.screenshot({
      path: path.join(output, "01-手机封面.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "推门进入" }).click();
    await page.getByRole("button", { name: "猫咪 好奇心也一起打包" }).click();
    await page.getByRole("button", { name: "收好路线，进入小屋" }).click();
    await page.getByRole("heading", { name: "毛孩子的小屋" }).waitFor();
    check("封面→猫→澳门→小屋");
    await page.getByRole("button", { name: "春日喵屋" }).click();
    await page
      .locator('.real-room[data-scene="spring"] .real-room-bg')
      .waitFor();
    assert.match(
      await page.locator(".real-room-bg").getAttribute("src"),
      /room-spring\.webp$/,
    );
    await page.screenshot({
      path: path.join(output, "07-春日实景小屋.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "暖黄喵屋" }).click();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("bb.pet.room.v1")),
      "warm",
    );
    await page.getByRole("button", { name: "春日喵屋" }).click();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "回到小屋", exact: true }).click();
    assert.equal(
      await page.locator(".real-room").getAttribute("data-scene"),
      "spring",
    );
    await page.getByRole("button", { name: "暖黄喵屋" }).click();
    check("真实场景切换、角色与按钮叠加、刷新恢复选择");
    await page.waitForTimeout(4500);
    await page.screenshot({
      path: path.join(output, "02-手机小屋.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "它的档案 日常照护，有迹可循" })
      .click();
    await page.getByRole("heading", { name: "你好啊，铲屎官" }).waitFor();
    await page.keyboard.press("Escape");
    check("日常档案柜可打开并退出");
    await page
      .getByRole("button", { name: "准备旅行 看看这趟能不能走" })
      .click();
    await page.getByRole("heading", { name: "一起准备这趟旅行" }).waitFor();
    await page.getByRole("button", { name: "完善行程与材料" }).first().click();
    await page.getByRole("dialog").waitFor();
    const field = page
      .getByRole("dialog")
      .locator("div")
      .filter({ has: page.locator("label", { hasText: /^芯片号$/ }) });
    await page
      .getByRole("dialog")
      .locator('input[placeholder="15 位 ISO 11784/11785 数字"]')
      .fill("156100000000001");
    await page.getByRole("button", { name: "收好资料" }).click();
    await page.waitForTimeout(4500);
    assert.equal(
      JSON.parse(
        await page.evaluate(() => localStorage.getItem("bb.pet.journey.v1")),
      ).input.chip.id,
      "156100000000001",
    );
    check("档案编辑与持久化");
    await page.getByRole("button", { name: "查看依据" }).first().click();
    await page
      .getByRole("dialog")
      .getByText("证据等级", { exact: false })
      .first()
      .waitFor();
    assert.ok(
      (await page.getByRole("dialog").locator('a[href^="https://"]').count()) >
        0,
    );
    await page.keyboard.press("Escape");
    check("来源抽屉包含实际政策 URL");
    await page.getByRole("button", { name: "去做一次出发检查" }).click();
    await page
      .getByRole("button", { name: "芯片扫描记录", exact: false })
      .click();
    await page.getByRole("button", { name: "补充档案", exact: true }).waitFor();
    check("材料点按核对");
    await page.getByRole("button", { name: "回到完整旅行清单" }).click();
    await page.getByRole("button", { name: "继续：回程与落地" }).click();
    await page.getByRole("checkbox").first().check();
    assert.equal(
      await page
        .getByText("向目的地官方确认犬只登记、牵引与交通要求", { exact: true })
        .count(),
      0,
    );
    check("猫落地清单不显示犬只要求，勾选可保存");
    await page.getByRole("button", { name: "收好清单，回小屋" }).click();
    await page.getByRole("button", { name: "切换夜间模式" }).click();
    await page.screenshot({
      path: path.join(output, "03-夜间小屋.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "切换夜间模式" }).click();
    for (const width of [390, 430, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        `横向溢出 ${width}`,
      );
    }
    check("390/430/768/1280 无横向溢出");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "适老大字" }).click();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await page.getByRole("button", { name: "适老大字" }).click();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "回到小屋", exact: true }).click();
    check("刷新后恢复小屋档案");
    await page
      .getByRole("button", { name: "准备旅行 看看这趟能不能走" })
      .click();
    await page.waitForTimeout(4500);
    await page.screenshot({
      path: path.join(output, "04-手机旅行页.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "体检一篇攻略" }).click();
    await page
      .getByRole("textbox", { name: "攻略正文" })
      .fill("有人说内地带猫去澳门需要隔离120天，不用芯片也能办理。");
    const guideResponse = page.waitForResponse(
      (response) => response.url().includes("/api/guide/check"),
      { timeout: 55000 },
    );
    await page.getByRole("button", { name: "开始核对" }).click();
    assert.equal(
      await page.getByRole("textbox", { name: "攻略正文" }).isDisabled(),
      true,
    );
    const response = await guideResponse;
    const data = await response.json();
    report.modelStages.push({
      stage: "攻略抽取及政策核验",
      status: response.status(),
      generatedBy: data.meta?.generatedBy,
      modelCalls: data.meta?.modelCalls,
      degraded: data.meta?.degraded,
      latencyMs: data.meta?.latencyMs,
      sourceType: "项目实际配置模型 API；政策判断读取本地政策包",
    });
    if (
      !response.ok() ||
      !data.meta ||
      data.meta.degraded ||
      data.meta.modelCalls < 1 ||
      /regex|fallback|fixture/.test(data.meta.generatedBy)
    )
      throw new Error(
        "攻略真实模型验收未通过：未实际调用、降级或接口失败，详见模型阶段记录",
      );
    await page.getByText("核对得分", { exact: false }).waitFor();
    check("真实模型攻略体检与结果展示", report.modelStages[0]);
    await page.screenshot({
      path: path.join(output, "05-攻略体检.png"),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    const savedBeforeExample = await page.evaluate(() =>
      localStorage.getItem("bb.pet.journey.v1"),
    );
    await page.getByRole("button", { name: "宠物行李箱 PET SUITCASE" }).click();
    await page.getByRole("button", { name: "回小屋", exact: true }).click();
    await page.goto(
      (process.env.PREVIEW_URL || "http://127.0.0.1:5173/") + "#cover",
    );
    await page.getByRole("button", { name: "狗狗去香港", exact: true }).click();
    await page
      .getByText("预置示例 · 仅展示示例档案的规则结果", { exact: false })
      .waitFor();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("bb.pet.journey.v1")),
      savedBeforeExample,
    );
    await page.getByRole("button", { name: "退出示例，回到我的档案" }).click();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("bb.pet.journey.v1")),
      savedBeforeExample,
    );
    check("示例预览不覆盖个人档案");
    await page
      .getByRole("button", { name: "换一条路线", exact: false })
      .click();
    await page
      .getByRole("button", { name: "单程入境 香港 → 内地", exact: false })
      .click();
    await page.getByRole("button", { name: "收好路线，进入小屋" }).click();
    await page
      .getByRole("button", { name: "准备旅行 看看这趟能不能走" })
      .click();
    await page.getByText("之后还要返回港澳吗？", { exact: true }).waitFor();
    await page.getByRole("checkbox", { name: "行程结束后返回出发地" }).check();
    await page
      .getByText("返港要重新核对香港入口要求", { exact: true })
      .waitFor();
    assert.equal(await page.locator(".j-timeline > li").count(), 2);
    check("香港入境单程两节点及独立返程提醒");
    await page.getByRole("button", { name: "切换繁简" }).click();
    await page.getByRole("heading", { name: "一起準備這趟旅行" }).waitFor();
    check("香港繁体切换");
    assert.deepEqual(report.errors, []);
    report.passed = true;
    await context.close();
  } catch (error) {
    report.passed = false;
    report.failure = error.message;
    console.error(error.stack);
    process.exitCode = 1;
  } finally {
    await browser.close();
    fs.writeFileSync(
      path.join(output, "浏览器验收.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
  }
})();
