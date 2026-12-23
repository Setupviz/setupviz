// "Swap it in" must leave the desk in the state the suggestion promised.
// Regression: the swap was scored at a repositioned spot but applied in place,
// so the new keyboard still hung off the desk after "Everything fits".
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { buildWorker, serveWorker } from './serve.mjs';
await buildWorker();
const server = await serveWorker(4331);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const origin = 'http://127.0.0.1:4331';
    await page.goto(origin + '/builder');
    await page.locator('.piece-monitor svg').waitFor();
    const token = await page.evaluate(() => {
      const desk = { w: 1200, d: 600 }, pick = { monitor: null, keyboard: 'tkl', pad: null, mouse: null };
      const pos = SV.layout(desk, pick); pos.keyboard = { x: 1100, y: 500 };
      return SV.encode({ desk, pick, pos }, {});
    });
    await page.goto(origin + '/builder?s=' + token);
    await page.locator('[data-arrange]').waitFor();
    assert.equal(await page.locator('[data-swap-cat]').count(), 0, 'moving the same keyboard solves the problem');
    await page.click('[data-arrange]');
    assert.doesNotMatch(await page.innerText('#vTitle'), /won't fit/);
    const after = await page.locator('#navShare').evaluate(a => SV.decode(new URL(a.href).searchParams.get('s')).setup);
    assert.equal(after.pick.keyboard, 'tkl', 'rearrange keeps the same keyboard');
    assert.ok(after.pos.keyboard.x < 1100, 'the keyboard moved onto the desk');
    await page.click('#undo');
    assert.equal(new URL(await page.getAttribute('#navShare', 'href')).searchParams.get('s'), token);
    // On a narrower desk the keyboard and pad compete for space. Applying
    // the promised fix must move the keyboard fully onto the desk as well.
    const crowded = await page.evaluate(() => {
      const desk = { w: 1016, d: 700 };
      const pick = { monitor: 'mon27', keyboard: 'full', mouse: 'gpx2', pad: 'cloth' };
      const pos = SV.layout(desk, pick);
      pos.keyboard = { x: 940, y: 450 };
      return SV.encode({ desk, pick, pos }, {});
    });
    await page.goto(origin + '/builder?s=' + crowded);
    const promise = await page.locator('.swap-fix').innerText();
    assert.match(promise, /fits/i, 'expected an everything-fits suggestion: ' + promise);
    assert.equal(await page.getAttribute('[data-swap-cat]', 'data-swap-cat'), 'keyboard');
    await page.locator('[data-swap-cat]').click();
    await page.waitForTimeout(300);
    const title = await page.locator('#vTitle').innerText();
    assert.equal(title, 'No overlaps detected');
    const hangs = await page.locator('#vList').innerText();
    assert.doesNotMatch(hangs, /hangs/, 'after the swap: ' + hangs);
    assert.deepEqual(errors, []);
    console.log(`PASS swap @${width}: "${promise.trim()}" -> "${title}"`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
