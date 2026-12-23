// Short links, gallery, link-preview images, step counts and fit pages, run
// against the built Worker with an in-memory SQLite database standing in for D1.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { localDatabase } from '../local-db.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runSite } from '../bundle.mjs';
import { deskField } from '../../src/desk.js';
import { examples } from '../../src/examples.js';
import { guides } from '../guide-data.mjs';
import { FIT_DESKS } from '../desk-sizes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'dist', 'worker-setups-test.js');
let worker, SV;

function env(extra = {}) {
  const points = [];
  return { DB: localDatabase(), CLICKS: { writeDataPoint: (p) => points.push(p) }, points, ...extra };
}
const call = (e, path, init = {}) => worker.fetch(new Request('https://setupviz.com' + path, init), e);
const post = (e, path, body, headers = {}) => call(e, path, { method: 'POST', body: body == null ? undefined : JSON.stringify(body), headers: { origin: 'https://setupviz.com', ...headers } });

let code;
before(async () => {
  const built = spawnSync(process.execPath, [join(root, 'scripts', 'build-worker.mjs'), out], { stdio: 'inherit' });
  assert.equal(built.status, 0);
  worker = (await import(pathToFileURL(out).href)).default;
  SV = runSite().SV;
  const desk = { w: 1200, d: 600 }, a = { grip: '', hand: '', use: '' }, pick = SV.recommend(a, desk);
  code = SV.encode({ desk, pick, pos: SV.layout(desk, pick) }, a);
});

test('short link: same setup gives the same id, and it opens the share page', async () => {
  const e = env();
  const one = await (await post(e, '/api/setups', { s: code })).json();
  const two = await (await post(e, '/api/setups', { s: code })).json();
  assert.match(one.id, /^[a-z2-9]{8}$/);
  assert.equal(one.id, two.id);
  assert.equal(one.url, 'https://setupviz.com/s/' + one.id);
  const open = await call(e, '/s/' + one.id);
  assert.equal(open.status, 302);
  assert.equal(open.headers.get('location'), '/share?s=' + code + '&id=' + one.id);
  assert.equal((await call(e, '/s/zzzzzzzz')).status, 404);
  assert.ok(e.points.some((p) => p.blobs[1] === 'short_link'));
});

test('short link: refuses bad setups, other sites and oversized bodies', async () => {
  const e = env();
  assert.equal((await post(e, '/api/setups', { s: 'bm90IGEgc2V0dXA' })).status, 400);
  assert.equal((await post(e, '/api/setups', { s: code }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(e, '/api/setups', { s: 'a'.repeat(7000) })).status, 413);
  assert.equal((await post(env({ DB: undefined }), '/api/setups', { s: code })).status, 503);
});

test('gallery: publish, list, vote; unpublished setups cannot be voted on', async () => {
  const e = env();
  const { id } = await (await post(e, '/api/setups', { s: code })).json();
  assert.equal((await post(e, '/api/setups/' + id + '/vote')).status, 404);
  let html = await (await call(e, '/setups')).text();
  assert.match(html, /No setups here yet/);
  assert.equal((await post(e, '/api/setups/' + id + '/publish')).status, 200);
  html = await (await call(e, '/setups')).text();
  assert.match(html, new RegExp('href="/s/' + id + '"'));
  assert.match(html, /<svg class="desk-svg"/);
  assert.match(html, /47\.2 × 23\.6 in desk/);
  const voted = await (await post(e, '/api/setups/' + id + '/vote')).json();
  assert.equal(voted.votes, 1);
  const small = await (await call(e, '/setups?desk=large')).text();
  assert.doesNotMatch(small, new RegExp('/s/' + id));
  const filtered = await call(e, '/setups?sort=new&desk=medium');
  assert.equal(filtered.headers.get('x-robots-tag'), 'noindex, follow');
  assert.match(await filtered.text(), new RegExp('/s/' + id));
  for (const n of ['publish', 'vote']) assert.ok(e.points.some((p) => p.blobs[1] === n), n);
});

test('gallery filters use the same 47 and 59 inch boundaries as the labels', async () => {
  const e = env(), setupIds = [];
  for (const [inches, group] of [[46.9, 'small'], [47, 'medium'], [58.9, 'medium'], [59, 'large']]) {
    const desk = { w: inches * 25.4, d: 600 };
    const pick = SV.recommend({}, desk);
    const s = SV.encode({ desk, pick, pos: SV.layout(desk, pick) }, {});
    const { id } = await (await post(e, '/api/setups', { s })).json();
    assert.equal((await post(e, '/api/setups/' + id + '/publish')).status, 200);
    setupIds.push({ id, inches, group });
  }
  for (const filter of ['small', 'medium', 'large']) {
    const html = await (await call(e, '/setups?desk=' + filter)).text();
    for (const { id, inches, group } of setupIds) {
      assert.equal(html.includes('href="/s/' + id + '"'), filter === group, inches + ' under ' + filter);
    }
  }
  const empty = await (await call(e, '/setups?desk=small&sort=new&page=2')).text();
  assert.match(empty, /href="\/setups\?sort=new">Show all desks/);
});

test('gallery without a database still renders', async () => {
  const res = await call(env({ DB: undefined }), '/setups');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /The gallery opens soon/);
});

test('link preview: shared setups get their own picture and title', async () => {
  const e = env();
  const html = await (await call(e, '/share?s=' + code)).text();
  assert.ok(html.includes('content="https://setupviz.com/og/setup.png?s=' + code + '"'));
  assert.match(html, /<meta property="og:title" content="A desk setup: [^"]+\| SetupViz">/);
  const plain = await (await call(e, '/share?s=bad')).text();
  assert.ok(plain.includes('og-launch-v1.png'));
  const t0 = performance.now();
  const png = new Uint8Array(await (await call(e, '/og/setup.png?s=' + code)).arrayBuffer());
  const ms = performance.now() - t0;
  assert.deepEqual([...png.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(png.buffer);
  assert.equal(view.getUint32(16), 1200);
  assert.equal(view.getUint32(20), 630);
  // Find IDAT and check it inflates to one filter byte plus 1200 pixels per row.
  let at = 8, idat;
  while (at < png.length) { const len = view.getUint32(at), type = String.fromCharCode(...png.slice(at + 4, at + 8)); if (type === 'IDAT') idat = png.slice(at + 8, at + 8 + len); at += 12 + len; }
  assert.equal(inflateSync(idat).length, 1201 * 630);
  console.log('og png ' + png.length + ' bytes in ' + ms.toFixed(1) + ' ms');
  const bad = await call(e, '/og/setup.png?s=nope');
  assert.equal(bad.status, 302);
});

test('step counts: known steps are counted, others refused', async () => {
  const e = env();
  assert.equal((await call(e, '/e?n=save_image', { method: 'POST' })).status, 204);
  assert.equal((await call(e, '/e?n=whatever', { method: 'POST' })).status, 400);
  assert.deepEqual(e.points.map((p) => p.blobs), [['event', 'save_image']]);
  assert.equal((await call(env({ CLICKS: undefined }), '/e?n=save_image', { method: 'POST' })).status, 204);
});

test('demo counts accept only known audiences and preserve normal affiliate attribution', async () => {
  const e = env();
  assert.equal((await call(e, '/e?n=demo_open&demo=gaming', { method: 'POST' })).status, 204);
  assert.equal((await call(e, '/e?n=setup_changed&demo=remote-work', { method: 'POST' })).status, 204);
  assert.equal((await call(e, '/e?n=demo_return_edit&demo=first-setup', { method: 'POST' })).status, 204);
  assert.equal((await call(e, '/e?n=demo_open&demo=arbitrary', { method: 'POST' })).status, 400);
  const redirect = await call(e, '/go/B0F1H325FN?from=builder&demo=gaming');
  assert.equal(redirect.status, 302);
  assert.match(redirect.headers.get('location'), /tag=setupvizbuilder-20$/);
  await call(e, '/go/B0F1H325FN?from=builder&demo=arbitrary');
  assert.deepEqual(e.points.map((p) => p.blobs), [
    ['event', 'demo_open', 'gaming'], ['event', 'setup_changed', 'remote-work'],
    ['event', 'demo_return_edit', 'first-setup'], ['item', 'builder', 'B0F1H325FN', 'gaming'],
    ['item', 'builder', 'B0F1H325FN'],
  ]);
});

test('cached share pages can still build their cart using the latest site bundle', async () => {
  const script = await (await call(env(), '/data.js?v=previous')).text();
  const { showBuyAll } = runSite(script).SVModules['client.js'];
  const link = {
    setAttribute(k, v) { this[k] = v; },
    removeAttribute(k) { delete this[k]; }
  };
  showBuyAll(link, [SV.get('keyboard', 'full'), SV.get('mouse', 'da3')], 'share-cart');
  assert.equal(link.href, 'https://www.amazon.com/gp/aws/cart/add.html?AssociateTag=setupvizcart-20&ASIN.1=B0BKW3LB2B&Quantity.1=1&ASIN.2=B0B6XTDJS1&Quantity.2=1&tag=setupvizcart-20');
  assert.equal(link['data-referral'], '/e/cart?a=B0BKW3LB2B,B0B6XTDJS1&from=share-cart');
  showBuyAll(link, [{}], 'share-cart');
  assert.equal(link.href, undefined);
  assert.equal(link['data-referral'], undefined);
  assert.equal(link['aria-disabled'], 'true');
});

test('each featured layout clears all fit checks with four distinct, sourced products', () => {
  for (const { w, d, pick } of Object.values(examples)) {
    const desk = { w, d };
    const items = SV.cats.map(c => SV.get(c, pick[c]));
    assert.ok(items.every(item => SV.forSale(item) && item.asin && item.dimsSource));
    assert.equal(new Set(items.map(item => item.asin)).size, 4);
    const fit = SV.check({ desk, pick, pos: SV.layout(desk, pick) }, String);
    assert.ok(SV.cats.every(c => fit[c].lvl === 0));
  }
});

function paidLinks(html) {
  const anchors = [...html.matchAll(/<a [^>]*href="(https:\/\/www\.amazon\.com\/[^"]+)"[^>]*>/g)];
  assert.doesNotMatch(html, /href="\/go\//);
  assert.equal(anchors.length, (html.match(/rel="sponsored/g) || []).length);
  assert.equal((html.match(/src="\/referrals\.js\?v=/g) || []).length, 1);
  return anchors.map(([anchor, href]) => {
    const [, asin, source] = anchor.match(/data-referral="\/e\/([A-Z0-9]{10})\?from=([a-z-]+)"/);
    assert.match(anchor, /rel="sponsored nofollow noopener" target="_blank"/);
    assert.equal(href, 'https://www.amazon.com/dp/' + asin + '?tag=setupvizgear-20');
    return asin + '?from=' + source;
  });
}

test('catalog pages and redirects match their exact product, without contacting Amazon', async () => {
  const e = env();
  const active = Object.values(SV.catalog).flat().filter(SV.forSale);
  assert.equal(new Set(active.map(p => p.id)).size, active.length);
  assert.equal(new Set(active.map(p => p.asin)).size, active.length);
  assert.deepEqual([...SV.padTry].sort(), [...SV.catalog.pad].filter(SV.forSale).map(p => p.id).sort());
  for (const item of active) {
    assert.match(item.asin, /^[A-Z0-9]{10}$/);
    assert.match(item.dimsSource, /^https:\/\//);
    assert.ok(item.w > 0 && item.d > 0 && item.dims.w > 0 && item.dims.d > 0);
    const html = await (await call(e, '/gear/' + item.id)).text();
    const link = '/go/' + item.asin + '?from=product';
    assert.deepEqual(paidLinks(html), [item.asin + '?from=product'], item.name);
    const redirect = await call(e, link);
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), 'https://www.amazon.com/dp/' + item.asin + '?tag=setupvizgear-20');
    assert.equal(redirect.headers.get('cache-control'), 'no-store');
  }
});

test('size guide pages have direct model-specific US links, first-party counts and canonical routes', async () => {
  const e = env();
  const map = await (await call(e, '/sitemap.xml')).text();
  const start = await (await call(e, '/home')).text();
  const browse = await (await call(e, '/gear')).text();
  for (const [cat, path, ids] of [
    ['pad','/mouse-pad-size',['qcks','qckm','qckl']],
    ['keyboard','/keyboard-size',['k380s','epf75','k120']],
    ['mouse','/mouse-size',['m185','m650','mxm3s','mxmaster4','g203','g305','gpx2','da3','vv3p']],
  ]) {
    const route = await call(e, path);
    assert.equal(route.status, 200);
    const page = await route.text();
    assert.ok(page.includes('rel="canonical" href="https://setupviz.com' + path + '"'));
    const image = '/og-size-' + cat + '-v1.png';
    assert.ok(page.includes('property="og:image" content="https://setupviz.com' + image + '"'));
    assert.ok(page.includes('name="twitter:image" content="https://setupviz.com' + image + '"'));
    const preview = await call(e, image);
    assert.equal(preview.headers.get('content-type'), 'image/png');
    const png = Buffer.from(await preview.arrayBuffer());
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.ok(map.includes(path + '</loc>'));
    for (const hub of [start, browse]) assert.ok(hub.includes('href="' + path + '"'));
    const expected = ids.map(id => SV.get(cat,id).asin + '?from=size-' + cat);
    assert.deepEqual(paidLinks(page).sort(), expected.sort());
    assert.match(page, /As an Amazon Associate I earn from qualifying purchases/);
    for (const link of expected) assert.equal((await post(e, '/e/' + link)).status, 204);
    for (const step of ['view','edit','copy']) {
      const key = 'size_' + step + '_' + cat;
      assert.equal((await post(e, '/e?n=' + key)).status, 204);
      assert.deepEqual(e.points.at(-1).blobs, ['event', key]);
    }
  }
  assert.equal((await post(e, '/e?n=size_view_mouse', null, {origin:'https://external.test'})).status, 403);
  assert.equal((await post(e, '/e?n=size_edit_free_text')).status, 400);
});

test('old MSI links answer for the original monitor without offering it for sale', async () => {
  const e = env();
  const sitemap = await (await call(e, '/sitemap.xml')).text();
  const catalog = await (await call(e, '/gear')).text();
  for (const [id, other] of Object.entries({
    msig32c4xs: 'msig32c4x', msimag255pxf: 'msimag255xf', msimegx: 'msimag341cqpqdoledx28',
  })) {
    const retired = SV.get('monitor', id);
    const alternative = SV.get('monitor', other);
    assert.ok(!SV.forSale(retired) && SV.forSale(alternative));
    assert.equal(retired.w, alternative.w);
    assert.ok(!catalog.includes('href="/gear/' + id + '"'));
    const path = '/gear/' + id;
    const page = await call(e, path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.ok(sitemap.includes(path + '</loc>'));
    assert.ok(html.includes('<h1>' + retired.name + '</h1>'));
    assert.ok(html.includes('href="/gear/' + other + '"'));
    assert.doesNotMatch(html, /data-referral=|href="\/builder\?try=/);
    for (const d of FIT_DESKS) {
      const tail = '-on-' + d.slug + '-desk';
      const fit = '/fit/' + id + tail;
      assert.ok(sitemap.includes(fit + '</loc>') && html.includes('href="' + fit + '"'));
      const guide = await call(e, fit);
      assert.equal(guide.status, 200);
      const view = await guide.text();
      assert.ok(view.includes('href="/fit/' + other + tail + '"'));
      assert.ok(view.includes('Reference only') && !view.includes('try=monitor:' + id));
      const layout = SV.decode(view.match(/href="\/builder\?s=([^"]+)"/)[1]).setup;
      assert.equal(layout.pick.monitor, id);
      assert.equal(layout.desk.w, d.w);
      const status = SV.check(layout, String);
      const permitted = ['keyboard','mouse','pad'].filter(c => layout.pick[c] && status[c].lvl < 2);
      assert.deepEqual(paidLinks(view).sort(), permitted.map(c => SV.get(c, layout.pick[c]).asin + '?from=fit-gear').sort());
      const list = await (await call(e, '/fit/' + d.slug + '-desk')).text();
      assert.ok(!list.includes('href="' + fit + '"'));
    }
  }
  assert.equal((await call(e, '/gear/old-unknown-model')).status, 404);
});

test('each fit list matches the committed gear and every smaller-pad option fits', async () => {
  const e = env();
  let options = 0;
  for (const desk of FIT_DESKS) for (const item of SV.catalog.monitor.filter(SV.forSale)) {
    const path = '/fit/' + item.id + '-on-' + desk.slug + '-desk';
    const html = await (await call(e, path)).text();
    const [original, alternative] = [...html.matchAll(/href="\/builder\?s=([^"]+)"/g)].map(m => SV.decode(m[1]).setup);
    const st = SV.check(original, String);
    assert.equal(original.pick.monitor, item.id);
    const expected = [...SV.cats].filter(c => original.pick[c] && st[c].lvl < 2)
      .map(c => SV.get(c, original.pick[c]).asin + '?from=' + (c === 'monitor' ? 'fit' : 'fit-gear'));
    assert.deepEqual(paidLinks(html).sort(), expected.sort(), path);
    if (!alternative) continue;
    options++;
    for (const cat of ['monitor', 'keyboard', 'mouse']) assert.equal(alternative.pick[cat], original.pick[cat]);
    assert.deepEqual(alternative.desk, original.desk);
    assert.notEqual(alternative.pick.pad, original.pick.pad);
    const result = SV.check(alternative, String);
    assert.ok(SV.cats.every(c => result[c].lvl === 0), path);
  }
  assert.ok(options > 0);
});

test('buying guides compare one changed model and list both on the same desk', async () => {
  const e = env();
  const sitemap = await (await call(e, '/sitemap.xml')).text();
  for (const g of guides) {
    const path = '/compare/' + g.slug;
    assert.ok(sitemap.includes('https://setupviz.com' + path + '</loc>'));
    const html = await (await call(e, path)).text();
    const tokens = new Set([...html.matchAll(/href="\/builder\?s=([^"]+)"/g)].map(m => m[1]));
    const setups = [...tokens].map(code => SV.decode(code).setup);
    assert.equal(setups.length, 2);
    assert.deepEqual(setups[0].desk, setups[1].desk);
    assert.deepEqual([...SV.cats].filter(c => setups[0].pick[c] !== setups[1].pick[c]), [g.cat]);
    assert.deepEqual(setups.map(s => s.pick[g.cat]), g.ids);
    assert.deepEqual(paidLinks(html), g.ids.map(id => SV.get(g.cat, id).asin + '?from=guide'));
  }
});

test('only the configured tracking IDs reach Amazon for every active item and placement', async () => {
  const e = env();
  const groups = {
    'setupvizgear-20': ['fit', 'fit-gear', 'product', 'product-cart', 'compare', 'guide',
      'size-pad', 'size-keyboard', 'size-mouse'],
    'setupvizbuilder-20': ['home', 'builder', 'builder-list', 'fix'],
    'setupvizshare-20': ['share', 'share-list'],
    'setupvizcart-20': ['builder-cart', 'home-cart', 'share-cart'],
  };
  assert.deepEqual(Object.keys(SV.amazonTags).sort(), Object.values(groups).flat().sort());
  for (const { asin } of Object.values(SV.catalog).flat().filter(SV.forSale)) {
    for (const [tag, places] of Object.entries(groups)) for (const place of places) {
      const target = 'https://www.amazon.com/dp/' + asin + '?tag=' + tag;
      assert.equal(SV.amazonLink(asin, place, 'gaming'), target);
      const legacy = await call(e, '/go/' + asin + '?from=' + place + '&tag=untrusted-20', { method: 'HEAD' });
      assert.equal(legacy.headers.get('location'), target);
    }
  }
  for (const from of ['other', 'constructor', '__proto__', 'unknown&tag=bad-20', undefined])
    assert.equal(SV.amazonLink('B07CMS5Q6P', from), 'https://www.amazon.com/dp/B07CMS5Q6P?tag=setupviz-20');
  for (const asin of [undefined, '', 'B07CMS5Q6P?tag=other-20', 'invalid', 'a'.repeat(10)]) {
    assert.equal(SV.amazonLink(asin, 'builder'), '');
    assert.doesNotMatch(SV.buyLine({ asin, name: 'Bad model' }, 'builder'), /<a /);
  }
  for (const ids of [[], ['B07CMS5Q6P', 'B07CMS5Q6P'], ['B07CMS5Q6P', 'invalid'],
    Object.values(SV.catalog).flat().filter(SV.forSale).slice(0, 11).map(i => i.asin)]) {
    assert.equal(SV.cartLink(ids, 'builder-cart'), '');
  }
  assert.equal(e.points.length, 0);
});

test('direct referral counts are same-origin, allowlisted, optional and never redirect', async () => {
  const e = env();
  const item = '/e/B07CMS5Q6P?from=share-list&demo=remote-work';
  const cart = '/e/cart?a=B07CMS5Q6P,B098JPSVKY&from=builder-cart';
  assert.equal((await call(e, item)).status, 405);
  assert.equal((await call(e, cart, { method: 'POST' })).status, 403);
  assert.equal((await post(e, item, null, { origin: 'https://other.test' })).status, 403);
  for (const path of ['/e/1234567890?from=builder', '/e/B07CMS5Q6P?from=unknown',
    '/e/B07CMS5Q6P?from=builder-cart', '/e/B07CMS5Q6P?from=share&demo=other',
    '/e/cart?a=B07CMS5Q6P&from=home-cart', '/e/cart?a=B07CMS5Q6P,B07CMS5Q6P&from=home-cart',
    '/e/cart?a=B07CMS5Q6P,B098JPSVKY&from=share']) assert.equal((await post(e, path)).status, 400);
  assert.equal(e.points.length, 0);
  for (const link of [item, cart]) {
    const result = await post(e, link);
    assert.equal(result.status, 204);
    assert.equal(result.headers.has('location'), false);
  }
  assert.deepEqual(e.points.map(p => p.blobs), [
    ['item', 'share-list', 'B07CMS5Q6P', 'remote-work'],
    ['cart', 'builder-cart', 'B07CMS5Q6P,B098JPSVKY']
  ]);
  assert.deepEqual(e.points.map(p => p.doubles), [[1,0,0,1,0,0],[2,0,0,1,0,0]]);
  const guide = '/e/B07CMS5Q6P?from=size-mouse';
  await post(e, guide + '&first=1&edited=1');
  await post(e, guide + '&edited=1');
  await post(e, cart + '&first=1&edited=1');
  assert.deepEqual(e.points.slice(2).map(p => p.doubles), [[1,0,0,1,1,1],[1,0,0,1,0,1],[2,0,0,1,1,0]]);
  assert.deepEqual(e.points[2].blobs, ['item', 'size-mouse', 'B07CMS5Q6P']);
  assert.equal((await post({}, item)).status, 204);
  assert.equal((await post({ CLICKS: { writeDataPoint() { throw new Error('offline'); } } }, cart)).status, 204);
});

test('a user-activated referral is distinct from a raw request or a preload', async () => {
  const e = env();
  const url = '/go/B07CMS5Q6P?from=compare';
  const headers = { 'sec-fetch-user': '?1', 'sec-fetch-mode': 'navigate', 'sec-fetch-site': 'same-origin' };
  await call(e, url, { method: 'HEAD' });
  for (const header of ['purpose', 'sec-purpose', 'x-moz'])
    await call(e, url, { headers: { ...headers, [header]: 'prefetch' } });
  assert.equal((await call(e, url, { method: 'POST' })).status, 405);
  assert.equal(e.points.length, 0);
  await call(e, url);
  await call(e, url, { headers: { ...headers, 'sec-fetch-site': 'cross-site' } });
  const active = await call(e, url, { headers });
  assert.match(active.headers.get('location'), /tag=setupvizgear-20$/);
  await call(e, url, { headers: { 'sec-fetch-mode': 'navigate', 'sec-fetch-site': 'same-origin' } });
  assert.deepEqual(e.points.map(p => p.doubles), [[1,0,0],[1,0,0],[1,1,1],[1,0,1]]);
  assert.deepEqual(e.points[2].blobs, ['item', 'compare', 'B07CMS5Q6P']);
});

test('shopping lists preserve placement, exact selection and approved demo audience', async () => {
  const e = env();
  for (const from of ['home', 'builder', 'share']) {
    const event = await post(e, '/e?n=shop_' + from);
    assert.equal(event.status, 204);
    const direct = SV.cartLink(['B07CMS5Q6P', 'B098JPSVKY'], from + '-cart', 'gaming');
    const route = '/go/cart?a=B07CMS5Q6P,B098JPSVKY&from=' + from + '-cart&demo=gaming';
    const result = await call(e, route);
    assert.equal(result.headers.get('location'), direct);
    const url = new URL(result.headers.get('location'));
    assert.equal(url.origin, 'https://www.amazon.com');
    assert.equal(url.pathname, '/gp/aws/cart/add.html');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      AssociateTag: 'setupvizcart-20', 'ASIN.1': 'B07CMS5Q6P', 'Quantity.1': '1',
      'ASIN.2': 'B098JPSVKY', 'Quantity.2': '1', tag: 'setupvizcart-20'
    });
    assert.deepEqual(e.points.at(-1).blobs, ['cart', from + '-cart', 'B07CMS5Q6P,B098JPSVKY', 'gaming']);
  }
  const before = e.points.length;
  for (const bad of ['', 'B07CMS5Q6P,', 'unknown', 'B07CMS5Q6P,B07CMS5Q6P', 'B098JPSVKY,bad'])
    assert.equal((await call(e, '/go/cart?a=' + bad)).status, 404);
  assert.equal(e.points.length, before);
  const single = await call(e, '/go/B07CMS5Q6P?from=share-list');
  assert.equal(single.headers.get('location'), 'https://www.amazon.com/dp/B07CMS5Q6P?tag=setupvizshare-20');
});

test('fit pages exist, answer the question, and are in the sitemap', async () => {
  const e = env();
  const page = await call(e, '/fit/mon34-on-40x20-desk');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<h1>Will the Dell 34 Plus USB-C curved \(S3425DW\) fit on a 40 × 20 in desk\?<\/h1>/);
  assert.match(html, /class="verdict"/);
  assert.ok(paidLinks(html).includes('B0F1H325FN?from=fit'));
  const hub = await (await call(e, '/fit/47x24-desk')).text();
  assert.match(hub, /monitors we checked/);
  const go = await call(e, '/go/B0F1H325FN?from=fit');
  assert.match(go.headers.get('location'), /tag=setupvizgear-20/);
  const map = await (await call(e, '/sitemap.xml')).text();
  for (const p of ['/fit', '/fit/47x24-desk', '/fit/mon27-on-55x28-desk', '/setups']) assert.ok(map.includes('https://setupviz.com' + p + '</loc>'), p);
});

test('the 48 × 24 guide uses the same exact dimensions and clearance as the builder', async () => {
  const e = env();
  const page = await (await call(e, '/fit/s3225qs-on-48x24-desk')).text();
  const token = page.match(/href="\/builder\?s=([^"]+)"/)[1];
  const { setup } = SV.decode(token);
  assert.equal(setup.desk.w, deskField('48', 'in', 'w').mm);
  assert.equal(setup.desk.d, deskField('24', 'in', 'd').mm);
  assert.equal(setup.pick.monitor, 's3225qs');
  const hub = await (await call(e, '/fit/48x24-desk')).text();
  const row = hub.split('</tr>').find(r => r.includes('href="/fit/s3225qs-on-48x24-desk"'));
  assert.match(row, /data-filter="fits"/);
});

// D1 can fail (an outage, the free plan's daily limits): each route answers as it would without a
// database instead of throwing. Both a call that throws and one that rejects are covered.
const brokenDbs = {
  throws: { prepare() { throw new Error('D1_ERROR: limit'); } },
  rejects: { prepare() { const stmt = { bind: () => stmt, run: () => Promise.reject(new Error('D1_ERROR')), first: () => Promise.reject(new Error('D1_ERROR')), all: () => Promise.reject(new Error('D1_ERROR')) }; return stmt; } },
};
for (const [kind, DB] of Object.entries(brokenDbs)) {
  test('database failure (' + kind + '): routes answer instead of throwing', async () => {
    const e = env({ DB });
    const page = await call(e, '/setups');
    assert.equal(page.status, 503);
    assert.match(await page.text(), /can't load the gallery right now/);
    const link = await call(e, '/s/abcdefgh');
    assert.equal(link.status, 503);
    for (const path of ['/api/setups', '/api/setups/abcdefgh/publish', '/api/setups/abcdefgh/vote']) {
      const res = await post(e, path, path === '/api/setups' ? { s: code } : null);
      assert.equal(res.status, 503, path);
      assert.equal((await res.json()).error, 'unavailable', path);
    }
  });
}

test('short link: an id already used by another setup is never handed out', async () => {
  // Ids are 40 bits of the code's hash, so two setups can share one. Store a different setup
  // under this setup's id first; sharing must not return a link that opens the other setup.
  const { id } = await (await post(env(), '/api/setups', { s: code })).json();
  const desk = { w: 1600, d: 800 }, a = { grip: '', hand: '', use: '' }, pick = SV.recommend(a, desk);
  const other = SV.encode({ desk, pick, pos: SV.layout(desk, pick) }, a);
  const e = env();
  await e.DB.prepare('INSERT INTO setups (id, code, desk_w, desk_d, created) VALUES (?1, ?2, ?3, ?4, ?5)').bind(id, other, 1600, 800, 1).run();
  const res = await post(e, '/api/setups', { s: code });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, 'taken');
  assert.equal((await call(e, '/s/' + id)).headers.get('location'), '/share?s=' + other + '&id=' + id, 'the stored setup keeps its link');
});

test('www: every page, dynamic ones included, moves to setupviz.com with its query', async () => {
  const e = env();
  const www = (path, init) => worker.fetch(new Request('https://www.setupviz.com' + path, init), e);
  for (const path of ['/setups?sort=new', '/share?s=' + code, '/s/abcdefgh', '/builder?x=1', '/fit/47x24-desk', '/og/setup.png?s=' + code]) {
    const res = await www(path);
    assert.equal(res.status, 301, path);
    assert.equal(res.headers.get('location'), 'https://setupviz.com' + path, path);
  }
  const head = await www('/setups', { method: 'HEAD' });
  assert.equal(head.headers.get('location'), 'https://setupviz.com/setups');
  // A redirect would turn a POST into a GET, so API calls on www are answered where they are.
  assert.notEqual((await www('/api/setups', { method: 'POST', body: JSON.stringify({ s: code }), headers: { origin: 'https://www.setupviz.com' } })).status, 301);
});

test('a browser cache header for a page template never empties a rendered page', async () => {
  // The gallery and a shared setup's page are rendered from the setups.html and share.html
  // templates. A conditional request carrying a template's ETag must still get the full page.
  const built = readFileSync(out, 'utf8');
  const etag = (key) => '"' + built.match(new RegExp('^"' + key + '": \\{[^\\n]*?"etag":"([0-9a-f]+)"', 'm'))[1] + '-a"';
  const e = env();
  const gallery = await call(e, '/setups', { headers: { 'if-none-match': etag('/setups.html') } });
  assert.equal(gallery.status, 200);
  assert.match(await gallery.text(), /The gallery|No setups here yet|setup-grid/);
  const shared = await call(e, '/share?s=' + code, { headers: { 'if-none-match': etag('/share.html') } });
  assert.equal(shared.status, 200);
  assert.ok((await shared.text()).includes('/og/setup.png?s=' + code));
  const head = await call(e, '/share?s=' + code, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('etag'), null, 'the rendered page has no static ETag');
});

test('/preview serves the gallery and shared setups the way the site does', async () => {
  const e = env();
  const gallery = await (await call(e, '/preview/setups')).text();
  assert.ok(!gallery.includes('<!--SETUPS-->'), 'the gallery template is filled in');
  assert.match(gallery, /No setups here yet/);
  const shared = await (await call(e, '/preview/share?s=' + code)).text();
  assert.ok(shared.includes('/og/setup.png?s=' + code), 'a shared setup gets its own link preview');
});

test('fit pages never promise a piece the checked setup left out', async () => {
  // On a 40 x 20 in desk the MSI G27C4X leaves no room for a mouse pad, so the setup we check
  // drops it. The page must not say it fits "with a keyboard, mouse pad and mouse".
  const e = env();
  const html = await (await call(e, '/fit/msig27c4x-on-40x20-desk')).text();
  assert.doesNotMatch(html, /fits on a 40 × 20 in desk with a keyboard, mouse pad and mouse/);
  assert.match(html, /class="verdict"><span class="lvl" style="background:#F5C542"[^>]*><\/span>Yes, without a mouse pad\./);
  const hub = await (await call(e, '/fit/40x20-desk')).text();
  const row = hub.split('</tr>').find(r => r.includes('href="/fit/msig27c4x-on-40x20-desk"'));
  assert.match(row, /data-filter="partial"/, 'incomplete setups are separate from full setups');
  assert.match(row, /class="lvl" style="background:#F5C542"[^>]*><\/span>No pad<\/td>/, 'keep the caution level and name the missing piece');
  assert.doesNotMatch(html, /aria-label="[^"]*with a keyboard, mouse pad and mouse/);
});

test('/setups/ redirects to /setups like every other trailing-slash URL', async () => {
  const e = env();
  for (const [from, to] of [['/setups/?sort=new', '/setups?sort=new'], ['/preview/setups/', '/preview/setups']]) {
    const res = await call(e, from);
    assert.equal(res.status, 301, from);
    assert.equal(res.headers.get('location'), 'https://setupviz.com' + to, from);
  }
});
