// Exercise the actual self-hosted renderer against the production Worker.
// Tests deliberately stay on loopback, including all shopping actions.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import axe from 'axe-core';
import { buildWorker, serveWorker } from './serve.mjs';
import { encode } from '../../src/share.js';
import { layout, previewSetup } from '../../src/layout.js';
import { recommend } from '../../src/recommend.js';

const port = 4328;
const origin = 'http://127.0.0.1:' + port;
await buildWorker();
const server = await serveWorker(port);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', args: ['--use-angle=swiftshader'] });
const errors = [];
const scene = '.desk-studio canvas';
const open = '[data-view="3d"]';
const back = '[data-view="plan"]';

async function tab(mobile = false){
  const page = await browser.newPage({
    viewport: mobile ? { width: 320, height: 740 } : { width: 1360, height: 930 },
    reducedMotion: 'reduce', isMobile: mobile, hasTouch: mobile,
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  return page;
}
async function loaded(page){
  await page.waitForFunction(sel => {
    const el = document.querySelector(sel);
    return el && el.width === el.offsetWidth && el.height === el.offsetHeight && el.width > 0;
  }, scene);
  assert.equal(await page.getAttribute(open,'aria-pressed'),'true');
}
// Exclude overlays and focus rings so that a button hover alone cannot
// satisfy the camera check.
async function photo(page){
  const { x, y, width, height } = await page.locator(scene).boundingBox();
  return page.screenshot({ clip: { x: x + 8, y: y + 66, width: width - 16, height: height - 132 } });
}
async function accessibility(page){
  await page.addScriptTag({ content: axe.source });
  const bugs = await page.evaluate(async () => (await axe.run(document)).violations
    .filter(v => ['critical','serious'].includes(v.impact)).map(v => [v.id,v.nodes.map(n => n.target)]));
  assert.deepEqual(bugs,[]);
}

try {
  const page = await tab();
  const desk = { w: 1016, d: 508 };
  const pick = recommend({},desk);
  const trial = previewSetup(desk,pick,layout(desk,pick),'monitor','msimag321upde14');
  const token = encode({ desk,...trial },{});
  const requests = [];
  page.on('request', r => { if (r.url().includes('/desk-3d.js')) requests.push(r.url()); });
  await page.goto(origin + '/builder?s=' + token);
  await page.waitForSelector('#desk .piece-monitor');
  assert.deepEqual(requests,[], 'top view never loads Three.js');
  await page.click(open);
  await loaded(page);
  assert.equal(requests.length,1);
  assert.match(requests[0],/desk-3d\.js\?v=[a-f0-9]{24}$/);
  assert.match(await page.getAttribute(scene,'aria-label'), /40 × 20 in.*MSI MAG/);
  assert.equal(await page.innerText('.studio-warning'), "3 won't fit");
  await page.click('[data-arrange]');
  assert.ok(await page.isHidden('.studio-warning'));
  assert.match(await page.getAttribute(scene,'aria-label'),/4 of 4 fit/);
  const before = await page.getAttribute('#navShare','href');
  const angle = await photo(page);
  await page.locator(scene).press('ArrowRight');
  await page.click('[data-tool="in"]');
  assert.ok(!(await photo(page)).equals(angle),'camera changes the rendered pixels');
  await page.click('[data-tool="reset"]');
  assert.ok((await photo(page)).equals(angle),'reset restores the original camera');
  await page.click('[data-tool="expand"]');
  await page.waitForSelector('dialog[open] canvas');
  await accessibility(page);
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog canvas',{ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tool),'expand');
  assert.equal(await page.getAttribute('#navShare','href'),before,'camera does not edit the plan');
  await page.click('[data-finish="walnut"]');
  const link = await page.getAttribute('#navShare','href');
  assert.equal(link,before + '-walnut');
  assert.equal(new URL(page.url()).hash,'#3d-walnut');
  const [file] = await Promise.all([page.waitForEvent('download'),page.click('[data-tool="save"]')]);
  const png = await readFile(await file.path());
  assert.equal(file.suggestedFilename(),'setupviz-3d.png');
  assert.equal(png.readUInt32BE(16),2160);
  assert.ok(png.length > 40000);
  await page.click('[data-id="mouse"] [data-act="remove"]');
  assert.doesNotMatch(await page.getAttribute(scene,'aria-label'),/Superlight/);
  await page.click('#undo');
  assert.equal(await page.getAttribute('#navShare','href'),link);
  await page.click('.setup-actions [data-shop]');
  assert.deepEqual((await page.locator('.shop-row input').evaluateAll(a => a.map(el => el.value))).sort(),Object.values(trial.pick).sort());
  await page.keyboard.press('Escape');
  await page.click(back);
  assert.ok(await page.isVisible('#desk .piece-monitor'));
  assert.equal(await page.locator(scene).count(),0);
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await page.getAttribute('#navShare','href'),before.split('#')[0]);
  await page.click(open);
  await loaded(page);
  await page.click('[data-unit="cm"]');
  assert.match(await page.getAttribute(scene,'aria-label'),/101.6 × 50.8 cm/);
  await page.close();
  console.log('PASS 3D lazy loading, fit, placement, controls, expansion, download, undo and shopping');

  const phone = await tab(true);
  await phone.goto(link);
  await loaded(phone);
  assert.equal(await phone.getAttribute('[data-finish="walnut"]','aria-pressed'),'true');
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  const palette = await phone.locator('.studio-finishes').boundingBox();
  const actions = await phone.locator('.studio-tools').boundingBox();
  assert.ok(palette.x + palette.width < actions.x,'mobile controls do not overlap');
  await accessibility(phone);
  await phone.click('#open');
  await loaded(phone);
  assert.match(await phone.getAttribute(scene,'aria-label'),/40 × 20 in.*MSI MAG/);
  await phone.goto(origin + '/home');
  await phone.tap(open);
  await loaded(phone);
  await phone.tap('[data-example="gaming"]');
  assert.match(await phone.getAttribute(scene,'aria-label'),/Samsung Odyssey/);
  assert.match(await phone.getAttribute('#demoTry','href'),/#3d$/);
  await phone.tap('.hero a[href="/builder#3d"]');
  await loaded(phone);
  assert.match(phone.url(),/\/builder#3d$/);
  await phone.close();
  console.log('PASS 3D mobile share, retained finish, examples and accessibility');

  const fallback = await tab();
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(kind,...args){
      return kind === 'webgl2' ? null : get.call(this,kind,...args);
    };
  });
  await fallback.goto(origin + '/builder');
  await fallback.click(open);
  await fallback.waitForSelector('.desk-view-note:has-text("unavailable")');
  assert.ok(await fallback.isVisible('#desk .piece-keyboard'));
  assert.ok(await fallback.isEnabled('.setup-actions [data-shop]'));
  assert.equal(await fallback.getAttribute(back,'aria-pressed'),'true');
  await fallback.close();
  assert.deepEqual(errors,[]);
  console.log('PASS unsupported graphics keeps the editable plan available');
} finally {
  await browser.close();
  server.close();
}
