// Exercise paid links without opening Amazon or sending production events.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import axe from 'axe-core';
import { buildWorker, serveWorker } from './serve.mjs';
import { SV } from '../../src/api.js';
import { examples } from '../../src/examples.js';

await buildWorker();
const events = [];
const server = await serveWorker(4342, { CLICKS: { writeDataPoint: p => events.push(p.blobs) } });
const origin = 'http://127.0.0.1:4342';
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
const url = async locator => new URL(await locator.getAttribute('href'), origin);

async function checkScreen(page) {
  assert.equal(await page.evaluate(() => {
    const elements = [document.documentElement, ...document.querySelectorAll('dialog[open], .navin, .guide-pair')];
    return elements.every(el => el.scrollWidth <= el.clientWidth + 1);
  }), true, 'screen fits without horizontal scrolling');
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ content: axe.source });
  const failures = await page.evaluate(async () => (await axe.run(document)).violations
    .filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => [v.id, v.nodes.map(n => n.target).slice(0, 4)]));
  assert.deepEqual(failures, []);
}

async function compare(page) {
  await page.goto(origin + '/gear');
  await page.selectOption('#productFilter', 'keyboard');
  await page.selectOption('#productSort', 'width');
  const list = page.locator('[data-search]:visible');
  const widths = await list.evaluateAll(rows => rows.map(r => Number(r.dataset.width)));
  assert.ok(widths.length > 1);
  assert.deepEqual(widths, [...widths].sort((a,b) => a-b));
  await page.fill('#productSearch', '920-010388');
  await list.locator('[data-compare]').click();
  const view = page.locator('dialog.comparison');
  await view.waitFor();
  assert.deepEqual(await view.locator('select').evaluateAll(els => els.map(el => el.value)), ['mx-keys-mini', 'full']);
  const summary = await view.locator('.compare-summary').innerText();
  assert.match(summary, /5.3 in/);
  assert.doesNotMatch(summary, /shallower/);
  const [smaller, larger] = await view.locator('.product-art').evaluateAll(els => els.map(el => el.getBoundingClientRect().width));
  assert.ok(Math.abs(smaller / larger - 295.99 / 430.2) < .01);
  assert.equal(await view.locator('#pairGuide').getAttribute('href') !== null, true);
  await checkScreen(page);
  await view.locator('select').last().selectOption('k380s');
  assert.ok(await view.locator('#pairGuide').isHidden());
  assert.equal((await url(view.locator('.compare-price').last())).pathname, '/go/B0BT4DP7SC');
  assert.equal((await url(view.locator('.compare-price').last())).searchParams.get('from'), 'compare');
  await page.click('#copyCompare');
  const link = new URL(await page.evaluate(() => window.copied));
  assert.equal(link.searchParams.get('compare'), 'mx-keys-mini,k380s');
  assert.equal(link.searchParams.has('q'), false);
  await page.keyboard.press('Escape');
  await view.waitFor({ state: 'hidden' });
  assert.equal(await page.inputValue('#productSearch'), '920-010388');
  assert.equal(new URL(page.url()).searchParams.get('compare'), null);
  await page.click('#clearSearch');
  assert.equal(new URL(page.url()).search, '');
  await page.goto(link.href);
  await view.waitFor();
  await page.click('#closeCompare');
  assert.equal(new URL(page.url()).searchParams.get('category'), 'keyboard');
  for (const pair of ['full,g305', 'full,full', 'unknown,k380s', 'full,mx-keys-mini,tkl']) {
    await page.goto(origin + '/gear?compare=' + pair);
    assert.equal(await view.isVisible(), false);
  }
}

async function shop(page) {
  const dialog = page.locator('.shop-dialog');
  const open = () => page.locator('[data-shop]').first().click();
  const close = () => dialog.locator('button').click();
  const cart = dialog.locator('#buyAll');
  await page.goto(origin + '/home');
  await page.locator('#demoBoard .piece.sel').waitFor();
  for (const [id, example] of Object.entries(examples)) {
    await page.click('[data-example=' + id + ']');
    const code = (await url(page.locator('#demoTry'))).searchParams.get('s');
    assert.deepEqual(SV.decode(code).setup.pick, example.pick);
    await open();
    const rows = ['monitor', 'keyboard', 'mouse', 'pad'].map(c => SV.get(c,example.pick[c]).asin);
    const link = await url(cart);
    assert.equal(link.searchParams.get('from'), 'home-cart');
    assert.equal(link.searchParams.get('a'), rows.join(','));
    await close();
  }
  await page.selectOption('#demoKeyboard', 'full');
  await open();
  assert.equal(await dialog.locator('input[value=full]').count(), 1);
  await page.keyboard.press('Escape');
  await page.click('#resetDemo');
  await page.click('#demoTry');
  await page.locator('#desk .piece-monitor svg').waitFor();
  await open();
  await checkScreen(page);
  const boxes = dialog.locator('input');
  await boxes.first().uncheck();
  assert.equal((await url(cart)).searchParams.get('a').split(',').length, 3);
  await boxes.nth(1).uncheck();
  await boxes.nth(3).uncheck();
  const single = await url(cart);
  assert.equal(single.pathname, '/go/B004YAVF8I');
  assert.equal(single.searchParams.get('from'), 'builder-list');
  await boxes.nth(2).uncheck();
  assert.equal(await cart.getAttribute('href'), null);
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('nav [data-shop]').evaluate(el => el === document.activeElement));
  await page.click('.slot[data-id=keyboard] [data-act=remove]');
  await open();
  assert.equal(await boxes.count(), 3);
  assert.equal(await cart.getAttribute('href'), null);
  await close();
  await page.click('#undo');
  await open();
  assert.equal(await boxes.count(), 4);
  await close();

  const { w,d,pick } = examples.compact;
  const desk = { w,d }, pos = SV.layout(desk,pick);
  pos.mouse.x = w - 10;
  await page.goto(origin + '/share?s=' + SV.encode({ desk, pick, pos }, {}));
  await open();
  assert.ok(await dialog.locator('input[value=m185]').isDisabled());
  assert.ok(!(await url(cart)).searchParams.get('a').includes('B004YAVF8I'));
  assert.equal((await url(cart)).searchParams.get('from'), 'share-cart');
  await close();
}

try {
  for (const width of [320,390,1280]) {
    const page = await browser.newPage({ viewport: { width, height: 824 }, isMobile: width < 600, hasTouch: width < 600 });
    const errors = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    await page.context().route('**/*', route => {
      const address = new URL(route.request().url());
      if (address.origin === origin && !address.pathname.startsWith('/go/')) return route.continue();
      errors.push('Unexpected request ' + address.pathname);
      return route.abort();
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text; } } });
    });
    await compare(page);
    await shop(page);
    await page.goto(origin + '/compare/logitech-mx-keys-s-vs-mx-keys-mini');
    await checkScreen(page);
    assert.deepEqual(errors, []);
    console.log('PASS comparisons, examples, selected items and accessibility @' + width);
    await page.close();
  }
  for (const step of ['shop_home', 'shop_builder', 'shop_share', 'compare_open', 'example_work', 'example_gaming', 'example_compact'])
    assert.ok(events.some(([kind,name]) => kind === 'event' && name === step), step);
  assert.ok(events.every(b => b[0] === 'event'));
} finally {
  await browser.close();
  server.close();
}
