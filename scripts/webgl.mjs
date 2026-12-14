import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  const button = name => page.getByRole('button', { name }).first();
  const click = name => button(name).click();
  const canvas = page.locator('canvas[data-engine]');
  async function checkScene() {
    await canvas.waitFor();
    await page.waitForFunction(() => {
      const gl = document.querySelector('canvas[data-engine]')?.getContext('webgl2');
      return gl && !gl.isContextLost() && gl.getParameter(gl.CURRENT_PROGRAM);
    });
    assert.equal(await canvas.count(), 1);
  }
  await page.goto(server.resolvedUrls.local[0]);
  for (const title of [/ghost drift/i, /blade shear/i, /ghost drift/i]) {
    await click(title);
    await click(/start investigation/i);
    await checkScene();
    await click(/^x-ray$/i);
    assert.equal(await button(/^x-ray$/i).getAttribute('aria-pressed'), 'true');
    await click(/^replay$/i);
    await click(/^follow$/i);
    await click(/^play flight$/i);
    await page.waitForFunction(() => document.querySelector('input[type=range]').valueAsNumber > 0.3);
    await click(/^pause flight$/i);
    assert.equal(await button(/^follow$/i).getAttribute('aria-pressed'), 'true');
    await click(/^reset$/i);
    assert.equal(await button(/^follow$/i).getAttribute('aria-pressed'), 'false');
    await click(/^file verdict/i);
    await page.getByText('GPS Spoofing', { exact: true }).first().click();
    await click(/submit.*debrief/i);
    await page.getByText('REVIEW REQUIRED', {exact: true}).waitFor();
    await checkScene();
    await click(/jump to impact/i);
    const slider = page.getByRole('slider', {name: /flight time/i});
    assert.equal(await slider.inputValue(), await slider.getAttribute('max'));
    await click(/back to desk/i);
    await checkScene();
    console.log('WebGL cycle passed', title);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
