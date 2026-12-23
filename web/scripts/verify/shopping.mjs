// Exercise paid links without opening Amazon or sending production events.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import axe from 'axe-core';
import { buildWorker, serveWorker } from './serve.mjs';
import { SV } from '../../src/api.js';
import { examples } from '../../src/examples.js';

await buildWorker();
const events = [];
const referrals = [];
const server = await serveWorker(4342, { CLICKS: { writeDataPoint: p => {
  events.push(p.blobs);
  if (p.blobs[0] !== 'event') referrals.push(p.doubles);
} } });
const origin = 'http://127.0.0.1:4342';
// A native background tab can start loading before a request handler sees
// it. Send non-local traffic to the test server, which never forwards it.
server.on('connect', (_request, socket) => socket.destroy());
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
  proxy: { server: origin, bypass: '127.0.0.1' },
});
const url = async locator => new URL(await locator.getAttribute('href'), origin);

async function checkPaid(link, asins, source, tag) {
  const single = asins.length === 1;
  const dest = await url(link);
  assert.equal(dest.origin, 'https://www.amazon.com');
  assert.equal(dest.pathname, single ? '/dp/' + asins[0] : '/gp/aws/cart/add.html');
  const args = single ? [] : [['AssociateTag', tag], ...asins.flatMap((asin, i) =>
    [['ASIN.' + (i + 1), asin], ['Quantity.' + (i + 1), '1']])];
  assert.deepEqual([...dest.searchParams], [...args, ['tag', tag]]);
  assert.equal(await link.getAttribute('data-referral'), '/e/' + (single ? asins[0] + '?' :
    'cart?a=' + asins.join(',') + '&') + 'from=' + source);
  assert.equal(await link.getAttribute('rel'), 'sponsored nofollow noopener');
  assert.equal(await link.getAttribute('target'), '_blank');
}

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

async function sizing(page) {
  await page.goto(origin + '/home');
  await page.click('.size-links a[href="/mouse-pad-size"]');
  const paid = page.locator('#size-choices .price-button:visible');
  const fields = page.locator('.size-inputs input');
  const lead = page.locator('[data-match="first"] h2');
  assert.equal(await lead.innerText(), 'SteelSeries QcK Medium');
  await checkPaid(paid.first(), ['B000UEZ36W'], 'size-pad', 'setupvizgear-20');
  await checkScreen(page);
  await page.click('[data-unit="cm"]');
  await fields.first().fill('25,0');
  await fields.last().fill('21');
  assert.equal(await paid.count(), 1);
  await checkPaid(paid.first(), ['B000UEZ37G'], 'size-pad', 'setupvizgear-20');
  await page.click('[data-unit="in"]');
  await page.click('[data-unit="cm"]');
  assert.equal(await fields.first().inputValue(), '25');
  await page.click('.size-copy');
  const shared = await page.evaluate(() => window.copied);
  assert.equal(shared, origin + '/mouse-pad-size#mm=250,210&unit=cm');
  await fields.first().fill('24.9999');
  assert.equal(await paid.count(), 0);
  assert.match(await page.locator('.size-summary').innerText(), /None of these/);
  await checkScreen(page);
  await fields.first().fill('not a size');
  assert.ok(await page.locator('#size-error').isVisible());
  assert.equal(await paid.count(), 0);
  assert.ok(await page.locator('.size-copy').isHidden());
  await page.goto(origin + '/gear');
  await page.goto(shared);
  assert.equal(await fields.first().inputValue(), '25');
  assert.equal(await lead.innerText(), 'SteelSeries QcK Small');
  await page.goto(origin + '/mouse-pad-size#mm=-1,210&unit=cm');
  assert.equal(await lead.innerText(), 'SteelSeries QcK Medium');
  await page.goto(origin + '/gear');
  await page.click('.size-links a[href="/keyboard-size"]');
  await checkPaid(paid.first(), ['B0BT4DP7SC'], 'size-keyboard', 'setupvizgear-20');
  await page.click('[data-preset="2"]');
  assert.equal(await paid.count(), 3);
  await checkPaid(paid.first(), ['B003ELVLKU'], 'size-keyboard', 'setupvizgear-20');
  await checkScreen(page);
  await fields.last().fill('33');
  assert.equal(await paid.count(), 0);
  assert.match(await page.locator('#size-error').innerText(), /smaller/);
  await page.goto(origin + '/mouse-size');
  await checkPaid(paid.first(), [SV.get('mouse','mxm3s').asin], 'size-mouse', 'setupvizgear-20');
  await checkPaid(paid.last(), ['B09NQNWT76'], 'size-mouse', 'setupvizgear-20');
  assert.match(await paid.last().innerText(), /See offers on Amazon/);
  // Use real keyboard changes. selectOption dispatches synthetic events
  // which must not be counted as engagement.
  await page.selectOption('#hand-size', 'large');
  assert.equal(await page.locator('[data-edited]').count(), 0);
  await page.locator('#hand-size').press('u'); // Under 17 cm
  await page.locator('#mouse-use').press('g'); // Gaming
  assert.equal(await page.locator('[data-edited]').count(), 1);
  assert.equal(await paid.count(), 2);
  await checkPaid(paid.first(), [SV.get('mouse','g203').asin], 'size-mouse', 'setupvizgear-20');
  await checkPaid(paid.last(), ['B07CMS5Q6P'], 'size-mouse', 'setupvizgear-20');
  await page.click('.size-copy');
  assert.equal(await page.evaluate(() => window.copied), origin + '/mouse-size');
  await checkScreen(page);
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
  await checkPaid(view.locator('.compare-price').last(), ['B0BT4DP7SC'], 'compare', 'setupvizgear-20');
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
    await checkPaid(cart, rows, 'home-cart', 'setupvizcart-20');
    for (const [i, asin] of rows.entries())
      await checkPaid(dialog.locator('.shop-price').nth(i), [asin], 'home', 'setupvizbuilder-20');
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
  await checkPaid(cart, ['B0BT4DP7SC', 'B004YAVF8I', 'B000UEZ37G'], 'builder-cart', 'setupvizcart-20');
  assert.match(await dialog.locator('#shopHint').innerText(), /Add to Cart/);
  await boxes.nth(1).uncheck();
  await checkPaid(cart, ['B004YAVF8I', 'B000UEZ37G'], 'builder-cart', 'setupvizcart-20');
  await boxes.nth(3).uncheck();
  await checkPaid(cart, ['B004YAVF8I'], 'builder-list', 'setupvizbuilder-20');
  assert.doesNotMatch(await dialog.locator('#shopHint').innerText(), /Add to Cart/);
  await boxes.nth(2).uncheck();
  assert.equal(await cart.getAttribute('href'), null);
  assert.equal(await cart.getAttribute('data-referral'), null);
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
  await checkPaid(cart, ['B0G49SZ24N', 'B0BT4DP7SC', 'B000UEZ37G'], 'share-cart', 'setupvizcart-20');
  await checkPaid(dialog.locator('.shop-price').first(), ['B0G49SZ24N'], 'share-list', 'setupvizshare-20');
  await close();

  // Exercise the opt-in state without depending on live stock or any
  // particular item staying flagged after a future inventory check.
  const roomy = { w: 1600, d: 800 };
  const offer = { ...examples.work.pick, mouse: 'm650' };
  await page.goto(origin + '/share?s=' + SV.encode({ desk: roomy, pick: offer, pos: SV.layout(roomy, offer) }, {}));
  await open();
  const seller = dialog.locator('input[value=m650]');
  assert.ok(await seller.isEnabled());
  assert.equal(await seller.isChecked(), false);
  assert.ok(!(await cart.getAttribute('href')).includes('B09NQNWT76'));
  await seller.check();
  for (const box of await dialog.locator('input:not([value=m650])').all()) await box.uncheck();
  await checkPaid(cart, ['B09NQNWT76'], 'share-list', 'setupvizshare-20');
  assert.match(await cart.innerText(), /See offers on Amazon/);
  await close();

  const picks = { ...examples.work.pick, monitor: 'msimpg272qrfx36', mouse: 'beastxpro' };
  const code = SV.encode({ desk: roomy, pick: picks, pos: SV.layout(roomy, picks) }, {});
  await page.goto(origin + '/share?s=' + code);
  await page.evaluate(() => {
    for (const cat of ['monitor', 'mouse']) {
      for (const item of window.SV.catalog[cat]) item.checkAvailability = true;
    }
  });
  await open();
  assert.equal(await dialog.locator('.shop-row .shop-warning').count(), 2);
  await checkPaid(cart, ['B098JPSVKY', 'B09DV8WKK8'], 'share-cart', 'setupvizcart-20');
  await checkPaid(dialog.locator('.shop-price').first(), ['B0GHQWM3QD'], 'share-list', 'setupvizshare-20');
  await boxes.first().check();
  await close();
  await open();
  await checkPaid(cart, ['B0GHQWM3QD', 'B098JPSVKY', 'B09DV8WKK8'], 'share-cart', 'setupvizcart-20');
  await close();
}

// During a release an older shared registry can load before a new initializer.
// Emulate its export list and check both the cart and the single-item path.
async function cachedCatalog(page) {
  await page.route(origin + '/data.js*', async route => {
    const response = await route.fetch();
    const body = await response.text() + '\ndelete window.SVModules["affiliate.js"].amazonAction;';
    await route.fulfill({ response, body });
  });
  await page.goto(origin + '/home');
  await page.locator('#demoBoard .piece.sel').waitFor();
  await page.locator('[data-shop]').first().click();
  const items = ['monitor','keyboard','mouse','pad'].map(c => SV.get(c, examples.everyday.pick[c]).asin);
  const cart = page.locator('#buyAll');
  await checkPaid(cart, items, 'home-cart', 'setupvizcart-20');
  for (const box of (await page.locator('.shop-dialog input').all()).slice(1)) await box.uncheck();
  await checkPaid(cart, [items[0]], 'home', 'setupvizbuilder-20');
  assert.match(await cart.innerText(), /View on Amazon/);
}

// Intercept at the browser context, including the first request in each new
// tab. Never navigate to Amazon or create artificial affiliate traffic.
async function handoff() {
  const page = await browser.newPage();
  const context = page.context();
  const destinations = [];
  context.setDefaultTimeout(10000);
  await context.route('**/*', route => {
    const dest = new URL(route.request().url());
    if (dest.origin === origin && !dest.pathname.startsWith('/go/')) return route.continue();
    destinations.push(dest.href);
    return route.fulfill({ contentType: 'text/html', body: '<title>Offline destination</title>' });
  });
  async function activate(link, keyboard = false) {
    const href = (await url(link)).href;
    const popup = context.waitForEvent('page');
    if (keyboard) await link.press('Enter');
    else await link.click();
    const tab = await popup;
    await tab.waitForLoadState();
    assert.equal(tab.url(), href);
    assert.deepEqual(destinations.splice(0), [href]);
    await tab.close();
  }
  await page.goto(origin + '/gear/g305');
  const product = page.locator('a.price-button');
  await checkPaid(product, ['B07CMS5Q6P'], 'product', 'setupvizgear-20');
  await activate(product, true);
  await page.goto(origin + '/mouse-pad-size');
  await page.click('[data-preset="0"]');
  const pad = page.locator('#size-choices .price-button:visible');
  await activate(pad);
  await activate(pad, true);
  await page.goto(origin + '/home');
  await page.locator('[data-shop]').first().click();
  await activate(page.locator('#buyAll'));
  // Even with analytics unavailable the link must open the same destination.
  await page.evaluate(() => { navigator.sendBeacon = () => { throw new Error('blocked'); }; });
  await activate(page.locator('.shop-price').first());
  await context.close();
  const refs = events.filter(([kind]) => kind !== 'event');
  assert.deepEqual(refs, [['item', 'product', 'B07CMS5Q6P'],
    ['item', 'size-pad', 'B000UEZ37G'], ['item', 'size-pad', 'B000UEZ37G'], ['cart', 'home-cart',
    ['monitor','keyboard','mouse','pad'].map(c => SV.get(c, examples.everyday.pick[c]).asin).join(',')]]);
  assert.deepEqual(referrals, [[1,0,0,1,1,0], [1,0,0,1,1,1], [1,0,0,1,0,1], [4,0,0,1,1,0]]);
  console.log('PASS direct item and cart handoff, click counts and blocked analytics');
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
    await sizing(page);
    await compare(page);
    await shop(page);
    await page.goto(origin + '/compare/logitech-mx-keys-s-vs-mx-keys-mini');
    await checkScreen(page);
    if (width === 390) await cachedCatalog(page);
    assert.deepEqual(errors, []);
    console.log('PASS size guides, comparisons, examples, selected items and accessibility @' + width);
    await page.close();
  }
  for (const step of ['shop_home', 'shop_builder', 'shop_share', 'compare_open', 'example_work', 'example_gaming', 'example_compact'])
    assert.ok(events.some(([kind,name]) => kind === 'event' && name === step), step);
  assert.ok(events.every(b => b[0] === 'event'));
  for (const step of ['size_view_pad','size_edit_pad','size_copy_pad','size_edit_keyboard','size_edit_mouse','size_copy_mouse'])
    assert.ok(events.some(b => b[1] === step && b.length === 2), step);
  await handoff();
} finally {
  await browser.close();
  server.close();
}
