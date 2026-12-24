// Build the production Worker from the site in this folder. Writes a module whose fetch
// handler serves every file below at the same URL. Does not deploy.
//
//   pages/    the hand-written pages, served at /<name>.html
//   styles/   stylesheets, served at the root (/sv.css)
//   public/   images, fonts, robots.txt and sitemap.xml, served at the same path
//   src/      shared code, bundled into /data.js, /desk-size.js and /prices.js
//   worker/   the Worker's own code: routing (router.js), setups and prices
//
// The routing in worker/router.js is the Worker deployed on 2026-10-21: www to apex,
// / and /index to /home, extensionless paths, /preview, security headers, the public
// Cloudflare Web Analytics beacon on setupviz.com, and the 404 page.
// Since then the content security policy is enforced instead of report-only.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gearPages } from './gear-pages.mjs';
import { sizePages } from './size-pages.mjs';
import { sizeLinks } from './size-links.mjs';
import { fitPages } from './fit-pages.mjs';
import { guidePages } from './buying-guides.mjs';
import { galleryPage } from './gallery-page.mjs';
import { bundle, runSite } from './bundle.mjs';
import { assemblePage } from './assemble-page.mjs';
import { isAsin } from '../src/affiliate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, 'dist', 'worker.js');

// Every file under a folder, as [served path, file on disk], served at the same path below
// the site root. A file name that two folders both serve is an error.
function folder(dir) {
  const base = join(root, dir);
  return readdirSync(base, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => { const file = join(entry.parentPath, entry.name); return [relative(base, file).split(sep).join('/'), file]; });
}
const sources = new Map();
for (const [name, file] of ['pages', 'styles', 'public'].flatMap(folder)) {
  if (sources.has(name)) throw new Error(name + ' is served from two folders');
  sources.set(name, file);
}

const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
};

const sharedStyles = readFileSync(sources.get('sv.css'), 'utf8');
const shoppingStyles = readFileSync(sources.get('shopping.css'), 'utf8');
const sizeLinkStyles = readFileSync(sources.get('size-links.css'), 'utf8');
const digest = body => createHash('sha256').update(body).digest('hex').slice(0, 24);

// The shared code in src/, bundled. Keep /desk-size.js for cached desk pages.
// The price widget loads separately. The site bundle also runs in the Worker and
// here to generate pages.
const siteBundle = bundle('entry-site.js', { expose: true });
const site = runSite(siteBundle);
const catalog = site.SV;
const asins = Object.values(catalog.catalog).flat().filter(catalog.forSale).map(item => item.asin);
if (!asins.every(isAsin) || new Set(asins).size !== asins.length)
  throw new Error('Each active product must have a valid, distinct Amazon ASIN');
const pagesBuilt = [...gearPages(catalog), ...sizePages(catalog), ...fitPages(catalog, site.SVImage), ...guidePages(catalog, site.SVImage), galleryPage()];
// Keep the renderer and Three.js in one optional, same-origin ES module. It is
// neither in /data.js nor executed by the Worker, even on a shared setup page.
const viewer = buildSync({
  entryPoints: [join(root, 'src/viewer/index.js')], bundle: true, write: false,
  platform: 'browser', target: 'es2020', format: 'esm', minify: true, legalComments: 'eof',
  loader: { '.css': 'text' },
  footer: { js: '/* ' + readFileSync(join(root, 'node_modules/three/LICENSE'), 'utf8') + ' */' },
}).outputFiles[0].contents;
const viewerStyles = readFileSync(sources.get('viewer.css'), 'utf8');
const generated = new Map([
  ['desk-3d.js', Buffer.from(viewer)],
  ['data.js', Buffer.from(siteBundle)],
  ['desk-size.js', Buffer.from(bundle('entry-desk.js', { expose: true }))],
  ['prices.js', Buffer.from(bundle('entry-prices.js', { expose: true }))],
  ['referrals.js', Buffer.from(bundle('pages/referrals.js'))],
  ...pagesBuilt.map((page) => [page.name, Buffer.from(page.body)]),
]);
const gearUrls = pagesBuilt.map((page) => '  <url><loc>https://setupviz.com' + page.path + '</loc></url>').join('\n');

for (const name of generated.keys()) if (sources.has(name)) throw new Error(name + ' is both a file and generated');
// Browsers may still have individual scripts or styles cached from the last
// release. Reuse a URL only while that dependency's content is unchanged.
const assetUrls = new Map();
for (const name of ['data.js', 'prices.js', 'desk-3d.js', 'referrals.js', 'questions.css', 'browse.css', 'product.css', 'sizing.css']) {
  const hash = digest(generated.get(name) || readFileSync(sources.get(name)));
  assetUrls.set('/' + name, '/' + name + '?v=' + hash);
}
const served = new Map();
function serve(name, body) {
  if (served.has(name)) throw new Error(name + ' is served twice');
  served.set(name, body);
}
for (const name of [...sources.keys(), ...generated.keys()]) {
  let body = generated.get(name) || readFileSync(sources.get(name));
  if (name === 'sitemap.xml') body = Buffer.from(body.toString().replace('</urlset>', gearUrls + '\n</urlset>'));
  if (name.endsWith('.html')) {
    const html = body.toString().replace(/(src|href)="(\/[^"]+)"/g, (match, attr, url) =>
      assetUrls.has(url) ? `${attr}="${assetUrls.get(url)}"` : match);
    const hasSizerLinks = html.includes('<nav data-size-links></nav>');
    const styles = sharedStyles + (html.includes('data-desk-view') ? viewerStyles : '') + (html.includes('data-shop') ? shoppingStyles : '') + (hasSizerLinks ? sizeLinkStyles : '');
    const content = hasSizerLinks ? html.replace('<nav data-size-links></nav>', sizeLinks()) : html;
    const page = assemblePage(name, content, styles, assetUrls.get('/desk-3d.js'));
    // Interactive pages register the listener with their existing script,
    // after first paint. Only static articles need a separate script.
    body = Buffer.from(html.includes('data-referral=') ? page.html.replace('</body>',
      `<script defer src="${assetUrls.get('/referrals.js')}"></script></body>`) : page.html);
    for (const [file, code] of page.files) serve(file, Buffer.from(code));
  }
  serve(name, body);
}

const entries = [...served].map(([name, body]) => {
  const type = mime[extname(name)];
  if (!type) throw new Error('no content type for ' + name);
  const text = type.startsWith('text/') || type === 'application/javascript' || type === 'image/svg+xml';
  const etag = digest(body);
  return JSON.stringify('/' + name) + ': ' + JSON.stringify({
    type, text, etag, body: body.toString(text ? 'utf8' : 'base64'),
  });
});


const runtime = readFileSync(join(root, 'worker/router.js'), 'utf8');
const setupsRuntime = readFileSync(join(root, 'worker/setups.js'), 'utf8');

const priceWorker = readFileSync(join(root, 'worker/prices.js'), 'utf8');
const source = `const F={
${entries.join(',\n')}
};
const PRICE_ASINS=${JSON.stringify(asins)};
const PRICE_TAG=${JSON.stringify(catalog.amazonTag)};
${priceWorker}
const SVW=(function(){var window={};
${siteBundle}
return window;})();
${setupsRuntime}
${runtime.endsWith('\n') ? runtime : runtime + '\n'}`;

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, source);
console.log('wrote ' + out + ' (' + served.size + ' files)');
