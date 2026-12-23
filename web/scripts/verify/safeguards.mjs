import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { localDatabase } from '../local-db.mjs';
import { buildWorker, serveWorker } from './serve.mjs';
const live = process.argv[2];
if (!live) await buildWorker();
const localOrigin = 'http://127.0.0.1:4330';
const server = live ? null : await serveWorker(4330, { DB: localDatabase() });
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });

// Every result is a normal link. Filtering should survive visiting the specs
// and going Back, and the product in the builder must match the result.
async function checkBrowse(page, origin) {
  await page.goto(origin + '/gear');
  const search = page.locator('#productSearch'), filter = page.locator('#productFilter');
  const results = page.locator('[data-search]:visible');
  await filter.selectOption('monitor');
  await search.fill('Dell S27-25 QC');
  assert.equal(await results.count(), 1);
  await results.locator('.product-name').click();
  assert.match(await page.innerText('h1'), /S2725QC/);
  assert.ok(await page.locator('.sizes a').count() > 1);
  await page.goBack();
  assert.equal(await search.inputValue(), 'Dell S27-25 QC');
  assert.equal(await filter.inputValue(), 'monitor');
  await search.fill('920-010550');
  assert.ok(await page.isVisible('#emptyResults'));
  await filter.selectOption('keyboard');
  assert.equal(await results.count(), 1);
  await results.locator('.try-product').click();
  assert.match(await page.innerText('.slot[data-id=keyboard] .name'), /MX Mechanical Mini/);
  const preview = await page.getAttribute('#navShare', 'href');
  await page.click('#undo');
  assert.notEqual(await page.getAttribute('#navShare', 'href'), preview);
  await page.click('#redo');
  assert.equal(await page.getAttribute('#navShare', 'href'), preview);
  await page.click('.slot[data-id=keyboard] [data-act=remove]');
  await page.reload();
  await page.locator('.slot[data-id=keyboard].empty').waitFor();
  await page.goBack();
  await page.click('#clearSearch');
  assert.equal(await search.inputValue(), '');
  assert.equal(await filter.inputValue(), '');
  assert.equal(new URL(page.url()).search, '');

  await page.goto(origin + '/desk');
  await page.getByRole('button', { name: '48 × 24', exact: true }).click();
  await page.click('#sizeGuide');
  assert.equal(new URL(page.url()).pathname, '/fit/48x24-desk');
  await filter.selectOption('partial');
  assert.match(await results.first().innerText(), /No pad/);
  await results.first().locator('a').click();
  assert.match(await page.innerText('.verdict'), /without a mouse pad/);
  await page.click('.cta a[href^="/builder?s="]');
  await page.locator('.slot[data-id=pad].empty').waitFor();
}

try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const origin = live || localOrigin;
    await page.goto(origin + '/builder');
    await page.locator('.piece-monitor svg').waitFor();
    assert.equal(await page.locator('.fit-estimate').innerText(), 'Estimated fit—verify measurements before buying');
    assert.ok(await page.locator('.measurement-info').count() > 0);
    await page.locator('.measurement-info summary').first().click();
    assert.equal(await page.locator('.measurement-info').first().getAttribute('open'), '');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const snapshot = () => page.locator('#desk .piece').evaluateAll(nodes => nodes.filter(n => !n.classList.contains('piece-monitor')).map(n => [[...n.classList].find(c => c.startsWith('piece-')), n.style.left, n.style.top]));
    const before = await snapshot();
    await page.locator('.slot[data-id="monitor"] [data-act="change"]').click();
    const options = page.locator('.slot[data-id="monitor"] .opt');
    await options.nth(1).click();
    assert.deepEqual(await snapshot(), before, 'switching monitor must leave other gear stationary');
    for (const link of await page.locator('a[rel~="sponsored"]').all()) {
      const text = await link.evaluate(el => el.parentElement.textContent);
      assert.match(text, /commission|Amazon Associate/);
    }
    const url = await page.locator('#navShare').getAttribute('href');
    await page.goto(new URL(url, origin).href);
    assert.equal(await page.locator('.fit-estimate').innerText(), 'Estimated fit—verify measurements before buying');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: `/tmp/setupviz-share-${width}.png`, fullPage: true });
    console.log(`PASS safeguards @${width}: estimate, sources, disclosures, stationary gear, no JS errors or horizontal overflow`);
    const overlap = await page.evaluate(() => {
      const monitor = SV.catalog.monitor[0], mat = SV.catalog.pad.find(SV.isMat), mouse = SV.catalog.mouse[0];
      return SV.encode({ desk: { w: 1800, d: 800 },
        pick: { monitor: monitor.id, pad: mat.id, mouse: mouse.id },
        pos: { monitor: { x: 400, y: 100 }, pad: { x: 400, y: 100 }, mouse: { x: 1795, y: 600 } } }, {});
    });
    await page.goto(origin + '/share?s=' + overlap);
    await page.locator('.pad-contact').waitFor();
    assert.ok(await page.locator('use[href="#stand-pad-contact"]').count() > 0, 'stand/mat overlap retains stripes');
    assert.ok(await page.locator('.p-mouse.hang').count() > 0, 'off-desk mouse retains warning styling');
    assert.match(await page.locator('#items').innerText(), /stand overlaps the desk mat/i);
    console.log(`PASS overlap stripes and off-desk warning @${width}`);
    await checkBrowse(page, origin);
    assert.deepEqual(errors, []);
    console.log(`PASS catalog and fit guide handoff @${width}`);
    await page.close();
  }
  const page = await browser.newPage({ javaScriptEnabled: false });
  for (const path of ['/gear', '/fit/48x24-desk']) {
    await page.goto((live || localOrigin) + path);
    assert.ok(await page.isHidden('.browse-tools'));
    const links = page.locator('[data-search]:visible a');
    assert.ok(await links.count() > 1, 'the unfiltered list is available without scripts');
    await links.first().click();
    assert.ok(await page.innerText('h1'));
  }
  await page.close();

  // Only the local preview has this disposable database. Never publish or
  // vote on a site supplied on the command line.
  if (server) {
    const trial = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await trial.goto(localOrigin + '/builder');
    await trial.locator('.piece-monitor svg').waitFor();
    const code = new URL(await trial.getAttribute('#navShare', 'href')).searchParams.get('s');
    await trial.click('#publishBtn');
    await trial.locator('#publishNote a[href^="/setups"]').click();
    const vote = trial.locator('.vote');
    await trial.route('**/vote', route => route.fulfill({ status: 429 }), { times: 1 });
    await vote.click();
    await trial.locator('.vote-note').waitFor({ state: 'visible' });
    assert.match(await trial.innerText('.vote-note'), /try again/i);
    assert.equal(await vote.getAttribute('aria-pressed'), 'false');
    await vote.click();
    await trial.locator('.vote[aria-pressed=true]').waitFor();
    assert.equal(await vote.locator('span').innerText(), '1');
    assert.ok(await trial.isHidden('.vote-note'));
    await trial.reload();
    assert.equal(await vote.getAttribute('aria-disabled'), 'true');
    await trial.click('.setup-pic');
    await trial.locator('#items .item').first().waitFor();
    assert.equal(new URL(trial.url()).searchParams.get('s'), code);
    await trial.close();
    console.log('PASS local gallery publish, vote retry, reload and short link');
  }
} finally { await browser.close(); server?.close(); }
