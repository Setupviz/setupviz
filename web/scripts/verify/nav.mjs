import { chromium } from 'playwright';
import { buildWorker, serveWorker } from './serve.mjs';

const PORT = 4313;
const PAGES = ['/', '/builder', '/gear', '/fit/48x24-desk'];

function rowScript() {
  const nav = document.querySelector('nav');
  const items = [...nav.querySelectorAll('a, button')].filter((el) => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
  });
  const tops = items.map((el) => el.getBoundingClientRect().top);
  const sameTop = tops.every((top) => Math.abs(top - tops[0]) < 0.5);
  const row = Math.max(...items.map((el) => el.getBoundingClientRect().bottom)) - Math.min(...tops);
  const bar = nav.getBoundingClientRect();
  const host = nav.querySelector('.sv-nav-in, .navin') || nav;
  const hostStyle = getComputedStyle(host);
  const pad = parseFloat(hostStyle.paddingTop) + parseFloat(hostStyle.paddingBottom);
  const border = parseFloat(getComputedStyle(nav).borderTopWidth) + parseFloat(getComputedStyle(nav).borderBottomWidth);
  const oneRow = bar.height <= row + pad + border + 0.5;
  return {
    sameTop,
    oneRow,
    fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    navHeight: Math.round(bar.height * 10) / 10,
    row: Math.round(row * 10) / 10,
    tops: tops.map((top) => Math.round(top)),
    labels: items.map((el) => el.innerText.replace(/\s+/g, ' ').trim()),
  };
}

await buildWorker();
const server = await serveWorker(PORT);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', headless: true });
let pass = true;
for (const width of [320, 390, 1280]) for (const path of PAGES) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: width === 320 });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'load' });
  const info = await page.evaluate(rowScript);
  const menu = page.getByRole('button', { name: 'More pages' });
  const compact = width < 540;
  if (compact) await menu.click();
  const links = page.locator('.sv-nav a:visible');
  const accessible = await links.count() === 8 && (await menu.isVisible()) === compact;
  if (compact) {
    await page.keyboard.press('Escape');
    await page.locator('#sv-sections').waitFor({ state: 'hidden' });
    await menu.click();
    await page.locator('#sv-sections a[href$="#checks"]').click();
    await page.locator('#checks').waitFor();
  }
  const closed = !compact || (new URL(page.url()).hash === '#checks' && await page.isHidden('#sv-sections'));
  const ok = info.sameTop && info.oneRow && info.fits && accessible && closed;
  if (!ok) pass = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${path} @${width} nav ${info.navHeight}px row ${info.row}px [${info.labels.join(' | ')}] links=${accessible} closed=${closed}`);
  await page.close();
}
await browser.close();
server.close();
console.log(pass ? 'PASS nav' : 'FAIL nav');
process.exit(pass ? 0 : 1);
