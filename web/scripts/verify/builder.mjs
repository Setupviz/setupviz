// Builder behaviour at the edges, in a real browser.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { buildWorker, serveWorker } from './serve.mjs';

const PORT = 4325;
await buildWorker();
const server = await serveWorker(PORT);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
const origin = 'http://127.0.0.1:' + PORT;
const checks = {};
let failed = false;

// A shared link and its "Try this setup on my desk" view (mine=1) keep separate edits:
// moving a piece in one must not change what the other shows.
checks['shared link and mine=1 keep their own edits'] = async (page) => {
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  const token = await page.evaluate(() => {
    const desk = { w: 1800, d: 800 }, pick = SV.recommend({}, desk);
    localStorage.clear();
    localStorage.setItem('sv-desk', JSON.stringify({ w: 1000, d: 500 }));
    return SV.encode({ desk, pick, pos: SV.layout(desk, pick) }, {});
  });
  const open = async (query) => { await page.goto(origin + '/builder?s=' + token + query); await page.locator('#desk .piece-monitor svg').waitFor(); return page.inputValue('#deskW'); };
  const nudge = async () => { await page.focus('#desk .piece-mouse'); await page.keyboard.press('ArrowLeft'); };
  assert.equal(await open(''), '70.9', 'the link opens on the sharer desk');
  await nudge();
  assert.equal(await open('&mine=1'), '39.4', 'mine=1 still opens on my desk after the link was edited');
  await nudge();
  assert.equal(await open(''), '70.9', 'editing on my desk does not move the link to my desk');
};

// On a touch screen the first tap on a product only previews it. "Swap it in" must not
// commit that preview: only a product the person chose is added.
checks['a swap offered during a touch preview does not add the previewed product'] = async (page) => {
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  const token = await page.evaluate(() => {
    localStorage.clear();
    const desk = { w: 400, d: 600 };
    return SV.encode({ desk, pick: { keyboard: 'full' }, pos: { keyboard: { x: 30, y: 300 } } }, {});
  });
  await page.goto(origin + '/builder?s=' + token);
  await page.locator('#vList [data-swap-cat]').waitFor();
  await page.click('.slot[data-id="mouse"] .add');
  await page.click('.slot[data-id="mouse"] .opt >> nth=0');
  assert.equal(await page.locator('.slot[data-id="mouse"] .opt.pre').count(), 1, 'the first tap previews');
  const swap = page.locator('#vList [data-swap-cat]');
  if (await swap.count()) await swap.click();
  assert.equal(await page.locator('.slot[data-id="mouse"].empty').count(), 1, 'the mouse slot is still empty');
};

// Closing a product menu from the keyboard puts focus back on that slot's Change button
// instead of dropping it to the page.
checks['focus returns to the slot when its menu closes'] = async (page) => {
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#desk .piece-monitor svg').waitFor();
  const focused = () => page.evaluate(() => {
    const el = document.activeElement;
    return el.matches('.menu input') ? 'search' : (el.closest('.slot')?.dataset.id || '') + ':' + (el.dataset.act || el.tagName);
  });
  await page.focus('.slot[data-id="mouse"] [data-act="change"]');
  await page.keyboard.press('Enter');
  assert.equal(await focused(), 'search', 'opening the menu focuses its search box');
  await page.keyboard.press('Escape');
  assert.equal(await focused(), 'mouse:change', 'Escape returns focus to Change');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(await focused(), 'mouse:change', 'choosing a product returns focus to Change');
  await page.keyboard.press('Enter');
  await page.focus('.slot[data-id="mouse"] [data-act="change"]');
  await page.keyboard.press('Enter');
  assert.equal(await focused(), 'mouse:change', 'closing with Change keeps focus on it');
};

// Two quick Share clicks reuse the short-link request in flight: one request, one link.
checks['two quick share clicks send one short-link request'] = async (page) => {
  let posts = 0;
  await page.route('**/api/setups', async (route) => {
    posts++;
    await new Promise((done) => setTimeout(done, 400));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'abcdefgh', url: origin + '/s/abcdefgh' }) });
  });
  page.on('dialog', (dialog) => dialog.dismiss());
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  await page.click('#shareBtn');
  await page.click('#shareBtn');
  await page.waitForTimeout(900);
  assert.equal(posts, 1);
};

// Publishing says what actually went wrong: a short-link clash or an outage is not
// "the gallery isn't open yet".
checks['publishing explains why it failed'] = async (page) => {
  let answer;
  await page.route('**/api/setups', (route) => route.fulfill({ status: answer[0], contentType: 'application/json', body: JSON.stringify({ error: answer[1] }) }));
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  const publish = async (status, error) => {
    answer = [status, error];
    await page.evaluate(() => { document.getElementById('publishNote').textContent = ''; });
    await page.click('#publishBtn');
    await page.waitForFunction(() => !document.getElementById('publishBtn').disabled);
    return page.textContent('#publishNote');
  };
  assert.match(await publish(409, 'taken'), /can't be published right now\. Your share link still works/);
  assert.match(await publish(503, 'off'), /gallery isn't open yet/);
  assert.match(await publish(503, 'unavailable'), /Couldn't publish right now/);
  assert.match(await publish(429, 'slow down'), /Wait a minute/);
};

// "Published" describes the setup as it was published, so it clears once the setup changes.
checks['the publish note clears when the setup changes'] = async (page) => {
  await page.route('**/api/setups', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'abcdefgh', url: origin + '/s/abcdefgh' }) }));
  await page.route('**/api/setups/abcdefgh/publish', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'abcdefgh' }) }));
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  await page.click('#publishBtn');
  await page.waitForFunction(() => /Published/.test(document.getElementById('publishNote').textContent));
  await page.focus('#desk .piece-mouse');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.textContent('#publishNote'), '');
};

// A saved unit other than in or cm (an old version, a hand edit) falls back to inches on
// every page instead of printing it as the unit.
checks['an unknown saved unit falls back to inches'] = async (page) => {
  await page.goto(origin + '/builder');
  await page.evaluate(() => localStorage.setItem('sv-unit', 'furlongs'));
  await page.reload();
  await page.locator('#desk .piece-monitor svg').waitFor();
  assert.equal(await page.textContent('.size .unit'), 'in', 'builder');
  assert.equal(await page.getAttribute('#units button[data-unit="in"]', 'aria-pressed'), 'true', 'builder unit button');
  await page.goto(origin + '/share');
  await page.locator('#items .item').first().waitFor();
  assert.match(await page.textContent('#deskLine'), / in$/, 'share');
  await page.goto(origin + '/desk');
  await page.waitForFunction(() => !document.getElementById('w').disabled);
  assert.match(await page.textContent('#wLabel'), / in$/, 'desk');
};

// The price widget only uses a response shaped like the Worker's: { asOf, prices: { ASIN: cents } }.
// Anything else shows no prices and breaks nothing; a good response still shows them.
checks['the price widget ignores a malformed /api/prices response'] = async (page) => {
  let body;
  await page.route('**/api/prices', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }));
  const asin = await (async () => { await page.goto(origin + '/builder'); await page.locator('#desk .piece-monitor svg').waitFor(); return page.evaluate(() => SV.get('monitor', 'mon27').asin); })();
  const shown = async (value) => {
    body = value;
    await page.reload();
    await page.locator('#desk .piece-monitor svg').waitFor();
    await page.waitForTimeout(300);
    return page.evaluate(() => [...document.querySelectorAll('[data-price]')].filter((el) => !el.hidden).map((el) => el.textContent));
  };
  const now = Date.now();
  for (const bad of [{ asOf: now }, { asOf: now, prices: { [asin]: '19999' } }, { asOf: now, prices: { [asin]: -5 } }, { asOf: 'today', prices: { [asin]: 19999 } }, [], 'prices']) {
    assert.deepEqual(await shown(bad), [], JSON.stringify(bad));
  }
  const good = await shown({ asOf: now, prices: { [asin]: 19999 } });
  assert.equal(good.length, 1);
  assert.match(good[0], /^\$199\.99 on Amazon/);
};

// Undo the exact resize or move, including after following a link, without
// putting previews or display-unit changes in the edit stack.
checks['moves, resizes and removals undo to the exact previous share link'] = async (page) => {
  await page.goto(origin + '/builder');
  const piece = page.locator('#desk .piece-keyboard');
  await piece.waitFor();
  const link = () => page.getAttribute('#navShare', 'href');
  const start = await link();
  assert.equal(await page.isDisabled('#undo'), true);
  await piece.press('ArrowLeft');
  const moved = await link();
  assert.notEqual(moved, start);
  await page.keyboard.press('Meta+z');
  assert.equal(await link(), start);
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await link(), moved);
  await page.click('#units [data-unit="cm"]');
  await page.fill('#deskW', '120');
  await page.press('#deskW', 'Enter');
  const resized = await link();
  assert.notEqual(resized, moved);
  await page.click('.slot[data-id=keyboard] [data-act=remove]');
  await page.click('#undo');
  assert.equal(await link(), resized);
  await page.click('#undo');
  assert.equal(await link(), moved);
  assert.equal(await page.inputValue('#deskW'), '140');
  await page.click('#redo');
  assert.equal(await link(), resized);
  await piece.press('ArrowUp');
  assert.equal(await page.isDisabled('#redo'), true);
  const last = await link();
  await page.reload();
  await piece.waitFor();
  assert.equal(await link(), last);
};

checks['touch trial desk keeps measurements, gear and preferences separate'] = async (page) => {
  await page.goto(origin + '/builder');
  const snapshot = () => page.evaluate(() => ['sv-desk','sv-setup','sv-shared','sv-hand','sv-grip','sv-unit','sv-use'].map(k => localStorage.getItem(k)));
  await page.locator('#desk .piece-keyboard').press('ArrowRight');
  const mine = await snapshot();
  await page.goto(origin + '/desk');
  await page.click('[data-which=buy]');
  await page.click('[data-unit=cm]');
  await page.fill('#w', '0');
  await page.click('[data-next].btn-primary');
  assert.equal(new URL(page.url()).pathname, '/desk');
  assert.equal(await page.getAttribute('#w', 'aria-invalid'), 'true');
  await page.fill('#w', '135,5');
  await page.fill('#d', '73');
  await page.click('[data-next].btn-ghost');
  await page.check('[value=small]');
  await page.click('footer .btn-primary');
  await page.check('[value=claw]');
  await page.click('#skip');
  await page.check('[value=work]');
  await page.click('footer .btn-primary');
  await page.locator('#desk .piece-monitor svg').waitFor();
  assert.equal(await page.inputValue('#deskW'), '135.5');
  assert.equal(await page.inputValue('#deskD'), '73');
  assert.match(await page.innerText('#answers'), /small hands · work/);
  await page.click('.jumps [href="#parts"]');
  await page.click('.jumps [href="#drawing"]');
  await page.locator('#desk .piece-mouse').press('ArrowLeft');
  const trialLink = await page.getAttribute('#navShare', 'href');
  await page.reload();
  await page.locator('#desk .piece-monitor svg').waitFor();
  assert.equal(await page.getAttribute('#navShare', 'href'), trialLink);
  await page.click('#planNote a');
  await page.locator('#desk .piece-monitor svg').waitFor();
  assert.equal(await page.inputValue('#deskW'), '55.1');
  assert.deepEqual(await snapshot(), mine);
};

checks['editing an unreadable share link never replaces the saved desk or gear'] = async (page) => {
  const ready = () => page.locator('#desk .piece-monitor svg').waitFor();
  const link = () => page.getAttribute('#navShare', 'href');
  await page.goto(origin + '/builder');
  await ready();
  await page.fill('#deskW', '60');
  await page.press('#deskW', 'Enter');
  await page.locator('#desk .piece-keyboard').press('ArrowRight');
  const mine = await link();
  await page.goto(origin + '/builder?s=broken');
  await ready();
  assert.match(await page.innerText('#planNote'), /example desk/);
  await page.locator('#desk .piece-keyboard').press('ArrowLeft');
  const example = await link();
  assert.notEqual(example, mine);
  await page.reload();
  await ready();
  assert.equal(await link(), example);
  await page.click('#planNote a');
  await ready();
  assert.equal(await link(), mine);
};

checks['incomplete stored gear falls back to working picks on the saved desk'] = async (page) => {
  await page.goto(origin + '/desk');
  await page.evaluate(() => {
    localStorage.setItem('sv-desk', '{"w":1524,"d":762}');
    localStorage.setItem('sv-setup', '{"sig":"1524|762|||","pick":{"keyboard":"tkl"},"pos":{}}');
  });
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-keyboard').waitFor();
  assert.equal(await page.inputValue('#deskW'), '60');
  assert.ok(await page.isHidden('#setupError'));
  await page.goto(origin + '/share');
  assert.match(await page.innerText('#deskLine'), /60 × 30 in/);
  assert.ok(await page.locator('#items .item').count() > 0);
};

checks['a late publish response cannot mark a different layout as published'] = async (page) => {
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route('**/api/setups', route => route.fulfill({ json: { id: 'abcdefgh', url: origin + '/s/abcdefgh' } }));
  await page.route('**/api/setups/abcdefgh/publish', async route => {
    await hold;
    await route.fulfill({ json: { id: 'abcdefgh' } });
  });
  await page.goto(origin + '/builder');
  await page.locator('#desk .piece-monitor svg').waitFor();
  await page.click('#publishBtn');
  await page.locator('#desk .piece-mouse').press('ArrowLeft');
  release();
  await page.waitForFunction(() => !document.getElementById('publishBtn').disabled);
  assert.equal(await page.textContent('#publishNote'), '');
};

try {
  for (const [name, check] of Object.entries(checks)) {
    const touch = name.includes('touch');
    const context = await browser.newContext(touch ? { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    try {
      await check(page);
      assert.deepEqual(errors, [], 'no page errors');
      console.log('PASS ' + name);
    } catch (err) {
      failed = true;
      console.log('FAIL ' + name + ': ' + err.message.split('\n')[0]);
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? 'FAIL builder' : 'PASS builder');
process.exit(failed ? 1 : 0);
