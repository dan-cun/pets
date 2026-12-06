/** Shared real-UI first-entry helpers. No interception, stage writes or model calls. */
const button = (page, name) => page.getByRole('button', { name, exact: true });
async function waitCover(page) {
  await button(page, '推门进入').waitFor();
  await page.waitForFunction(() => {
    const entry = document.querySelector('.welcome-enter');
    return entry && !entry.disabled;
  });
}
async function skipTour(page) {
  await page.locator('.journey-tour').waitFor();
  await button(page, '跳过引导').click();
  await page.locator('.journey-tour').waitFor({ state: 'detached' });
}
async function waitScene(page) {
  await page.locator('.fsj-scene').waitFor();
  await page.waitForFunction(() => document.querySelector('.fsj-scene')?.getAttribute('aria-busy') === 'false');
}
async function enterHouse(page, { name = '入屋验收示例猫', species = 'cat', route = 'hk-mainland' } = {}) {
  const routes = { 'hk-mainland': '香港 内地', 'mainland-hk': '内地 香港', 'mainland-macau': '内地 澳门', 'macau-mainland': '澳门 内地' };
  if (!routes[route]) throw new Error('未知验收路线：' + route);
  await waitCover(page);
  await button(page, '推门进入').click();
  await button(page, species === 'dog' ? '选择狗狗' : '选择猫咪').click();
  await button(page, '认识这位小旅伴').click();
  await page.getByLabel('小旅伴的名字', { exact: true }).fill(name);
  await button(page, '一起选下一站').click();
  await page.getByRole('group', { name: '选择旅行路线', exact: true }).getByRole('button', { name: routes[route], exact: true }).click();
  await button(page, '确认，进入小屋').click();
  await skipTour(page);
  await waitScene(page);
}
async function readJourneys(page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/pet/journeys', { cache: 'no-store' });
    if (!response.ok) throw new Error('验收读取旅程失败：HTTP ' + response.status);
    return (await response.json()).journeys;
  });
}
module.exports = { button, waitCover, skipTour, waitScene, enterHouse, readJourneys };
