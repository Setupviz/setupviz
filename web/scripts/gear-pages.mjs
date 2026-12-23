// Build one indexable page per product in the catalog, plus a /gear index.
// Each page shows the sourced measurements in inches and centimetres and links
// into the builder with that product already on the desk.
import { esc } from '../src/html.js';
import { amazonAction } from '../src/affiliate.js';
import { productTerms } from '../src/search.js';
import { FIT_DESKS } from './desk-sizes.mjs';
import { browseTools } from './browse.mjs';
import { alternatives, compareControl, compareHref, comparisonDialog, planArt } from './comparisons.mjs';
import { guides, matchingGuide } from './guide-data.mjs';
import { availabilityNote, referenceMonitor } from './retired-monitors.mjs';
import { sizeAdvice } from './size-links.mjs';

const SITE = 'https://setupviz.com';
export const inch = (mm) => (mm / 25.4).toFixed(1).replace(/\.0$/, '') + ' in';
export const cm = (mm) => (mm / 10).toFixed(1).replace(/\.0$/, '') + ' cm';
const both = (mm) => inch(mm) + ' (' + cm(mm) + ')';
const units = (text) => String(text || '').replace(/\{(\d+(?:\.\d+)?)\}/g, (_, mm) => inch(+mm));

const NONE = { grip: '', hand: '', use: '' };
const plural = { monitor: 'Monitors', keyboard: 'Keyboards', pad: 'Mouse pads and desk mats', mouse: 'Mice' };

// A page's own link-preview picture and structured data are optional: without them the
// page keeps the site-wide picture and has no JSON-LD.
// image: a path on the site (e.g. /og/setup.png?s=...). ld: one or more schema.org objects.
export function ogSetup(code) { return '/og/setup.png?s=' + code; }
function jsonLd(ld) {
  const list = (Array.isArray(ld) ? ld : [ld]).filter(Boolean);
  if (!list.length) return '';
  const data = list.length === 1 ? { '@context': 'https://schema.org', ...list[0] } : { '@context': 'https://schema.org', '@graph': list };
  // JSON inside <script>: '<' can't start a closing tag once escaped.
  return '\n<script type="application/ld+json">' + JSON.stringify(data).replace(/</g, '\\u003c') + '</script>';
}
export function breadcrumbs(trail) {
  return { '@type': 'BreadcrumbList', itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) };
}
export function faq(pairs) {
  return { '@type': 'FAQPage', mainEntity: pairs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
}

export function head(title, description, path, extra = {}) {
  const image = SITE + (extra.image || '/og-launch-v1.png');
  const alt = extra.imageAlt || 'SetupViz desk setup planner';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:site_name" content="SetupViz">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(image)}">
<meta name="twitter:image:alt" content="${esc(alt)}">${jsonLd(extra.ld)}
<link rel="icon" href="/favicon-rounded.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2">
<link rel="stylesheet" href="/sv.css">
${path.startsWith('/gear') || path.startsWith('/compare/') || path.endsWith('-size') || /^\/fit\/.+-on-/.test(path) ? '<link rel="stylesheet" href="/product.css">' : ''}
${path.endsWith('-size') ? '<link rel="stylesheet" href="/sizing.css">' : ''}
${path === '/gear' || path === '/fit' || /^\/fit\/\d+x\d+-desk$/.test(path) ? '<link rel="stylesheet" href="/browse.css">' : ''}
<style>
main.gear table{border-collapse:collapse;width:100%;font-size:15px}
main.gear th,main.gear td{text-align:left;padding:10px 0;border-bottom:1px solid #2A2A2A;vertical-align:top}
main.gear th{font-weight:500}
main.gear th[scope=row]{width:42%;padding-right:16px}
main.gear :where(h1,th,td,li){overflow-wrap:anywhere}
main.gear .cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}
main.gear .cta .pill{max-width:100%;height:auto;min-height:44px;box-sizing:border-box;white-space:normal;line-height:20px;text-align:center;padding-block:8px}
main.gear ul{margin:0;padding-left:20px;line-height:28px}
main.gear .paid{font-size:13px;color:#8F8F8F;margin:0}
main.gear .sizes{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;padding:0}
.sizes a{display:flex;align-items:center;justify-content:center;min-height:44px;background:var(--panel-2);border:1px solid var(--line);border-radius:8px;font-size:14px}
.sizes a:hover{background:var(--raise)}
</style>
</head>
<body>

<nav data-main-nav></nav>
`;
}

export const foot = `
<footer><div style="display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:center;padding:16px 24px 0"><a href="/gear" class="sv-legal-link">All gear</a><a href="/fit" class="sv-legal-link">Will it fit?</a><a href="/setups" class="sv-legal-link">Setups gallery</a><a href="/privacy" class="sv-legal-link">Privacy</a><a href="/terms" class="sv-legal-link">Terms</a><a href="/disclosure" class="sv-legal-link">Affiliate disclosure</a></div>
<p class="sv-disclosure">As an Amazon Associate I earn from qualifying purchases.</p></footer>
</body>
</html>
`;

function rows(cat, item, SV) {
  const r = [];
  if (cat === 'monitor') {
    if (item.diagonalIn) r.push(['Screen size', item.diagonalIn + ' in diagonal']);
    r.push(['Width', both(item.dims?.w ?? item.w)]);
    if (item.dims?.h) r.push([item.dims.d < item.d - 1 ? 'Height without stand' : 'Height with stand', both(item.dims.h)]);
    r.push(['Depth with stand', both(item.d)]);
    if (item.base) r.push(['Stand footprint on the desk', both(item.base[0]) + ' wide × ' + both(item.base[1]) + ' deep']);
  } else {
    r.push(['Width', both(item.dims?.w ?? item.w)]);
    r.push([cat === 'mouse' ? 'Length' : 'Depth', both(item.dims?.d ?? item.d)]);
    if (item.dims?.h) r.push([cat === 'pad' ? 'Thickness' : 'Height', cat === 'pad' ? (item.dims.h + ' mm') : both(item.dims.h)]);
    if (item.g) r.push(['Weight', item.g + ' g']);
    if (item.kind) r.push(['Type', SV.padLabels[item.kind]]);
    if (item.grips?.length) r.push(['Grips', item.grips.join(', ')]);
    if (item.hands?.length) r.push(['Hand sizes', item.hands.join(', ')]);
  }
  return r;
}

function catalogRow(cat, item, other, SV) {
  const pair = (format) => format(item.w).split(' ')[0] + ' × ' + format(item.d);
  return `<li data-filter="${cat}" data-width="${item.w}" data-depth="${item.d}" data-search="${esc(productTerms(cat, item))}">
    <a class="product-name" href="/gear/${esc(item.id)}">${esc(item.name)}</a>
    <span class="product-size">${pair(inch)}<span>${pair(cm)}</span></span>
    ${compareControl(cat, item, other, SV)}
    <a class="try-product" aria-label="Try on desk, ${esc(item.name)}" href="/builder?try=${cat}:${esc(item.id)}">Try on desk <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
  </li>`;
}

function drawing(cat, item) {
  const depth = cat === 'monitor' ? 'depth with stand' : cat === 'mouse' ? 'length' : 'depth';
  const width = 84 * item.w / Math.max(item.w, item.d * 2);
  return `<figure class="model-drawing desk-dots">
    <div class="model-scale"><div style="width:${width}%">${planArt(cat, item)}</div></div>
    <figcaption><span>${inch(item.w)} wide</span><span>${inch(item.d)} ${depth}</span></figcaption>
  </figure>`;
}

// Give people a reason to open a comparison, including equal footprints.
function otherSizes(cat, item, related) {
  const measure = (n) => Math.abs(n) < 2.54 ? Number(Math.abs(n).toFixed(2)) + ' mm' : inch(Math.abs(n));
  return related.map(other => {
    const guide = matchingGuide(item, other);
    const w = other.w - item.w, d = other.d - item.d;
    const diff = Math.abs(w) >= Math.abs(d) && w ? measure(w) + (w < 0 ? ' narrower' : ' wider') :
      d ? measure(d) + (cat === 'mouse' ? (d < 0 ? ' shorter' : ' longer') : (d < 0 ? ' shallower' : ' deeper')) :
      'Same width and depth';
    return `<li><a href="/gear/${esc(other.id)}">${esc(other.name)}</a>
      <span>${diff}</span><a class="pair-link" href="${guide ? '/compare/' + guide.slug : compareHref(cat, item, other)}" aria-label="Compare with ${esc(other.name)}">Compare <span aria-hidden="true">→</span></a></li>`;
  }).join('\n');
}

function monitorGuides(item) {
  return `<h2 id="desk-sizes">Check this monitor on a common desk size</h2>
  <ul class="sizes">${FIT_DESKS.map(d => `<li><a href="/fit/${esc(item.id)}-on-${d.slug}-desk">${esc(d.name)}</a></li>`).join('')}</ul>`;
}

export function gearPages(SV) {
  const pages = [];
  const index = [];
  for (const cat of SV.cats) {
    const items = SV.catalog[cat].filter(SV.forSale);
    const related = new Map(items.map(item => [item.id, alternatives(item, items)]));
    index.push(`<section class="catalog-group" data-results>
  <div class="catalog-head"><h2>${esc(plural[cat])}</h2><span>Width × ${cat === 'mouse' ? 'length' : 'depth'}</span></div>
  <ul>${items.map(item => catalogRow(cat, item, related.get(item.id)[0], SV)).join('\n')}</ul>
</section>`);
    const articles = cat === 'monitor' ? items.concat(SV.catalog.monitor.filter(referenceMonitor)) : items;
    for (const item of articles) {
      const path = '/gear/' + item.id;
      const label = cat === 'pad' ? (item.kind === 'mat' ? 'desk mat' : 'mouse pad') : SV.labels[cat].toLowerCase();
      const subject = cat === 'monitor' && item.model && item.name.includes('(' + item.model + ')')
        ? item.brand + ' ' + item.model : item.name;
      const topic = cat === 'monitor' ? 'dimensions & stand depth' :
        cat === 'mouse' && item.g ? 'weight & dimensions' : 'dimensions';
      const title = `${subject} ${topic} | SetupViz`;
      const size = cat === 'monitor' ? `${inch(item.w)} wide and ${inch(item.d)} deep with the stand` : `${inch(item.w)} × ${inch(item.d)}`;
      const description = cat === 'mouse' && item.g
        ? `The ${item.name} weighs ${item.g} g and measures ${item.d} mm long by ${item.w} mm wide. Compare grip, mouse pad travel and dimensions in inches.`
        : `${item.name} measurements: ${size}. Check whether this ${label} fits on your desk before you buy.`;
      const table = rows(cat, item, SV).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('\n');
      const source = /^https:\/\//.test(item.dimsSource || '')
        ? `<p style="font-size:14px;color:#8F8F8F">Measurements from the <a href="${esc(item.dimsSource)}" rel="noopener" target="_blank">manufacturer's published specs</a>. Dimensions may be rounded. Confirm the exact model before buying.${item.base ? ' Stand outlines are estimates from drawings and product photos.' : ''}</p>`
        : '<p style="font-size:14px;color:#8F8F8F">Measurement source not recorded. Confirm the dimensions with the manufacturer before buying.</p>';
      const buyLabel = amazonAction(item);
      const buy = SV.forSale(item) && item.asin
        ? `<a class="pill price-button" ${SV.paidLinkAttrs(item.asin, 'product')} aria-describedby="product-paid">${buyLabel} <span aria-hidden="true">↗</span></a>` : '';
      const others = related.get(item.id) || [];
      // Link preview: this product on a 55 × 28 in desk with our picks for the rest, to scale.
      const desk = { w: 1400, d: 700 };
      const pick = { ...SV.recommend(NONE, desk), [cat]: item.id };
      const preview = { desk, pick, pos: SV.layout(desk, pick) };
      const dimsLine = rows(cat, item, SV).map(([k, v]) => k + ': ' + v).join('. ') + '.';
      const ld = [
        breadcrumbs([['All gear', '/gear'], [item.name, path]]),
        faq([[`What are the dimensions of the ${item.name}?`, dimsLine]]),
      ];
      const body = head(title, description, path, { image: ogSetup(SV.encode(preview, NONE)), imageAlt: `${item.name} on a 55 × 28 in desk, to scale, from above`, ld }) + `
<main class="legal gear product">
  <p class="crumbs"><a href="/gear">All gear</a> / <a href="/gear?category=${cat}">${esc(plural[cat])}</a></p>
  <div class="product-overview">
    <h1>${esc(item.name)}</h1>
    ${drawing(cat, item)}
    ${item.why ? `<p class="product-why">${esc(units(item.why))}</p>` : ''}
    <div class="cta">${buy}${item.retired ? '<a class="pill pill-dark" href="#desk-sizes">Check a desk size ↓</a>' :
      `<a class="pill pill-dark" href="/builder?try=${cat}:${esc(item.id)}">Try on desk</a>`}
      ${buy ? '<p class="paid" id="product-paid">Paid link to Amazon.com (US) · We may earn a commission.</p>' : ''}</div>
  </div>
  ${availabilityNote(SV, item)}
  <h2>Dimensions</h2>
  <table>
${table}
<tr><th scope="row">Model</th><td>${esc(item.model)}</td></tr>
  </table>
  ${item.tagsSource === 'editorial' ? '<p class="measure-note">Grip and hand size suggestions are our estimates.</p>' : ''}
  ${source}
  ${sizeAdvice(cat, item, SV)}
  ${others.length ? `<h2>Compare ${esc(plural[cat].toLowerCase())}</h2>
  <ul class="matchups">${otherSizes(cat, item, others)}</ul>` : ''}
  <p><a href="/gear?category=${cat}">Browse all ${esc(plural[cat].toLowerCase())}</a></p>
  ${cat === 'monitor' ? monitorGuides(item) : ''}
</main>
` + foot;
      pages.push({ name: 'gear/' + item.id + '.html', path, body });
    }
  }
  const indexBody = head('Desk gear dimensions | SetupViz', 'Measurements for every monitor, keyboard, mouse pad and mouse in SetupViz, with links to check each one on your desk.', '/gear') + `
<main class="legal gear catalog">
  <h1>Desk gear dimensions</h1>
  <nav data-size-links></nav>
  <p>Or search by model to compare sizes. Monitor depth includes the stand.</p>
  <details class="guide-links" id="guides">
    <summary>Side-by-side buying guides</summary>
    <ul>${guides.map(g => `<li><a data-pair="${g.ids.join(',')}" href="/compare/${g.slug}">${esc(g.title)} →</a></li>`).join('')}</ul>
  </details>
  ${browseTools('Search gear', 'category', [['', 'All categories'], ...SV.cats.map(c => [c, plural[c]])])}
${index.join('\n')}
  <p>Shopping for a monitor? <a href="/fit">Compare by desk size</a>.</p>
</main>
${comparisonDialog}
<script data-page-script></script>
` + foot;
  pages.push({ name: 'gear.html', path: '/gear', body: indexBody });
  return pages;
}
