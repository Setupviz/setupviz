// With browser storage blocked (Safari private mode, cookies disabled), every page still works:
// no page errors, the builder and share pages show a setup, the desk fields are usable and an
// answer can still be picked. A temporary desk survives the question flow and a reload.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { buildWorker, serveWorker } from './serve.mjs';

const PORT = 4324;
await buildWorker();
const server = await serveWorker(PORT);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
const origin = 'http://127.0.0.1:' + PORT;
let failed = false;
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(new URL(page.url()).pathname + ': ' + err.message));
  const checks = {
    '/builder': async () => {
      await page.locator('#desk .piece-monitor svg').waitFor();
      assert.equal(await page.locator('#setupError').isHidden(), true, 'builder shows no load error');
      await page.click('#units button[data-unit="cm"]');
      assert.match(await page.inputValue('#deskW'), /^\d/, 'builder switches units');
      // Both a fresh desk and an edited shared copy must survive a refresh.
      for (const shared of [false, true]) {
        const initial = await page.getAttribute('#navShare', 'href');
        if (shared) {
          await page.goto(origin + '/builder' + new URL(initial, origin).search);
          await page.locator('#desk .piece-monitor svg').waitFor();
          await page.click('#units button[data-unit="cm"]');
        }
        await page.locator('#desk .piece-mouse').press('ArrowLeft');
        const moved = await page.getAttribute('#navShare', 'href');
        assert.notEqual(moved, initial);
        await page.reload();
        await page.locator('#desk .piece-monitor svg').waitFor();
        assert.equal(await page.getAttribute('#navShare', 'href'), moved);
        assert.equal(await page.getAttribute('#units button[data-unit=cm]', 'aria-pressed'), 'true');
        assert.equal(await page.isVisible('#sharedBanner'), shared);
        assert.match(await page.innerText('#planNote'), /temporary/);
      }
    },
    '/share': async () => {
      await page.locator('#items .item').first().waitFor();
    },
    '/desk': async () => {
      await page.waitForFunction(() => !document.getElementById('w').disabled);
      await page.click('[data-unit=cm]');
      await page.fill('#w', '160');
      await page.fill('#d', '75');
      await page.click('[data-next].btn-ghost');
      await page.check('[value=large]');
      await page.click('footer .btn-primary');
      await page.click('#skip');
      await page.check('[value=gaming]');
      await page.click('footer .btn-primary');
      await page.locator('#desk .piece-monitor svg').waitFor();
      assert.equal(await page.inputValue('#deskW'), '160');
      assert.equal(await page.inputValue('#deskD'), '75');
      assert.match(await page.innerText('#answers'), /large hands · gaming/);
      assert.match(await page.innerText('#planNote'), /temporary/);
      await page.locator('#desk .piece-keyboard').press('ArrowLeft');
      const link = await page.getAttribute('#navShare', 'href');
      await page.reload();
      await page.locator('#desk .piece-monitor svg').waitFor();
      assert.equal(await page.getAttribute('#navShare', 'href'), link);
    },
    '/grip': async () => {
      await page.check('input[type="radio"] >> nth=0');
      await page.click('#skip');
    },
    '/hand': async () => { await page.check('input[type="radio"] >> nth=0'); },
    '/use': async () => { await page.check('input[type="radio"] >> nth=0'); },
    '/home': async () => { await page.locator('#demoBoard [data-cat="monitor"] svg').waitFor(); },
  };
  for (const [path, check] of Object.entries(checks)) {
    try {
      await page.goto(origin + path, { waitUntil: 'load' });
      await check();
      await page.waitForTimeout(100);
      console.log('PASS ' + path);
    } catch (err) {
      failed = true;
      console.log('FAIL ' + path + ': ' + err.message.split('\n')[0]);
    }
  }
  if (errors.length) { failed = true; console.log('FAIL page errors: ' + JSON.stringify(errors)); }
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? 'FAIL storage' : 'PASS storage');
process.exit(failed ? 1 : 0);
