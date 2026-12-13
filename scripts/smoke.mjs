import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  const engine = process.env.BROWSER ?? 'chromium';
  if (engine === 'firefox') browser = await firefox.launch({ firefoxUserPrefs: { 'webgl.disabled': true } });
  else if (engine === 'webkit') browser = await webkit.launch();
  else if (engine === 'chromium') browser = await chromium.launch({ channel: 'chrome', args: ['--disable-webgl'] });
  else throw new Error('Unknown browser: ' + engine);
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  if (engine === 'webkit') {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        return kind.startsWith('webgl') ? null : getContext.call(this, kind, ...args);
      };
    });
  }
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(10000);
  const button = (name) => page.getByRole('button', { name }).first();
  const click = (name) => button(name).click();
  const slider = page.getByRole('slider', { name: 'Flight time in seconds' });
  const url = server.resolvedUrls.local[0];
  await page.goto(url);
  await click(/generate sample case/i);
  const seed = page.getByLabel('Seed', { exact: true });
  await seed.fill('1.25');
  await seed.blur();
  assert.equal(await button(/open sample brief/i).isDisabled(), true);
  await seed.fill('4821');
  await click(/open sample brief/i);
  await page.waitForURL(/seed=4821/);
  await page.reload();
  await button(/start investigation/i).waitFor();

  for (const [width, height] of [
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
    [844, 390],
  ]) {
    const checkWidth = async (screen) =>
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        `${screen} overflows at ${width}x${height}`,
      );
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await button(/ghost drift/i).waitFor();
    await checkWidth('desk');
    await click(/ghost drift/i);
    await checkWidth('brief');
    await click(/start investigation/i);
    await click(/^telemetry$/i);
    await page.keyboard.press('2');
    await button(/^pin evidence/i).waitFor();
    await checkWidth('telemetry');
    const drawer = await page.locator('.telemetry-drawer').boundingBox();
    const bar = await page.locator('.recorder').boundingBox();
    assert.ok(
      drawer.y + drawer.height <= bar.y || bar.x + bar.width <= drawer.x,
      'Drawer obscures recorder at ' + width,
    );
    if (width === 1440) {
      for (const key of ['1', '3', '4', '5', '2']) {
        await page.keyboard.press(key);
        await page.getByRole('tab', { selected: true, name: new RegExp(key) }).waitFor();
        await page.getByRole('tabpanel').locator('button').first().waitFor();
      }
      await page.keyboard.press('h');
      await click(/close field manual/i);
    }
    await slider.press('End');
    assert.equal(await slider.inputValue(), '30');
    await click(/^replay flight$/i);
    await button(/pause flight/i).waitFor();
    await page.waitForFunction(() => document.querySelector('input[type=range]').valueAsNumber > 0.05);
    await click(/pause flight/i);
    await click(/^pin evidence/i);
    assert.equal(await slider.inputValue(), '19.5');
    if (width === 1440) {
      await slider.press('Home');
      await click(/seek to GPS/i);
      assert.equal(await slider.inputValue(), '19.5');
      await page.getByRole('tabpanel').getByText('10.85 m', {exact:true}).waitFor();
    }
    await click(/^file verdict/i);
    await page.getByText('GPS Spoofing', { exact: true }).first().click();
    if (width === 390)
      await page.evaluate(() => {
        Storage.prototype.setItem = () => {
          throw new Error('Simulated quota failure');
        };
      });
    await click(/submit.*debrief/i);
    await page
      .getByText(/77\s*\/\s*100/)
      .first()
      .waitFor();
    if (width === 390) await button(/retry save/i).waitFor();
    await checkWidth('debrief');
    await click(/jump to onset/i);
    assert.equal(await slider.inputValue(), '14');
    await click(/retry case/i);
    await button(/file verdict\s*0/i).waitFor();
    await checkWidth('retry');
    console.log('Passed', width, height);
  }
  await page.goto(url);
  await page.getByText(/1 \/ 4 solved/i).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
