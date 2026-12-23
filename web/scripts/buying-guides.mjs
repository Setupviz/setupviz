// Five worked desk comparisons. Build both examples from the real editor
// code and link to those exact layouts, including each piece's position.
import { examples } from '../src/examples.js';
import { esc } from '../src/html.js';
import { amazonAction } from '../src/affiliate.js';
import { guides } from './guide-data.mjs';
import { head, foot, inch, cm, ogSetup, breadcrumbs, faq } from './gear-pages.mjs';
import { fitDrawing } from './fit-pages.mjs';
import { compareHref } from './comparisons.mjs';

const both = mm => inch(mm) + ' (' + cm(mm) + ')';
const pair = (w,d) => inch(w).replace(' in', '') + ' × ' + inch(d);

function layouts(SV, IMG, g) {
  const { w, d, pick: original } = examples[g.desk];
  const desk = { w, d };
  return g.ids.map((id, index) => {
    const pick = { ...original, [g.cat]: id };
    const item = SV.get(g.cat, id);
    if (!item?.asin || SV.cats.some(c => !SV.forSale(SV.get(c, pick[c]))))
      throw new Error('Update retired gear in ' + g.slug);
    const setup = { desk, pick, pos: SV.layout(desk, pick) };
    const sum = IMG.summary(setup);
    if (sum.fits !== 4) throw new Error('Check comparison layout for ' + id);
    const name = g.short[index];
    const label = name + ' on a ' + pair(w, d) + ' desk, seen from above';
    const art = fitDrawing(SV, IMG, { setup, sum }, label);
    const code = SV.encode(setup, {});
    return { item, name, setup, code, label, art };
  });
}

function card(SV, row) {
  const { item, name, label, art, code } = row;
  const action = amazonAction(item, true);
  return `<section class="guide-choice">
    <h2>${esc(name)}</h2>
    <a class="guide-art" aria-label="Edit ${esc(label)}" href="/builder?s=${code}">${art}</a>
    <span>${pair(item.w,item.d)}${item.g ? ' · ' + item.g + ' g' : ''}</span>
    <a class="pill price-button" ${SV.paidLinkAttrs(item.asin, 'guide')} aria-describedby="guidePaid" aria-label="${action} for ${esc(item.name)} (opens in a new tab)">${action} <span aria-hidden="true">↗</span></a>
    <a href="/builder?s=${code}" aria-label="Edit layout with ${esc(item.name)}">Edit layout →</a>
  </section>`;
}

export function guidePages(SV, IMG) {
  return guides.map(g => {
    const rows = layouts(SV, IMG, g);
    const [a,b] = rows;
    const { desk, pick } = a.setup;
    const path = '/compare/' + g.slug;
    const size = pair(desk.w, desk.d);
    const ld = [breadcrumbs([['Desk gear', '/gear'], [g.title, path]]), faq([[g.question, g.answer]])];
    const tableRow = (title, fn) => `<tr><th scope="row">${esc(title)}</th>${rows.map(r => `<td>${esc(fn(r))}</td>`).join('')}</tr>`;
    const fixed = SV.cats.filter(c => c !== g.cat).map(c => {
      const item = SV.get(c,pick[c]);
      return `<a href="/gear/${item.id}">${esc(item.name)}</a>`;
    });
    const body = head(g.title + ' | Desk size comparison | SetupViz', g.answer, path, {
      image: ogSetup(a.code), imageAlt: a.label, ld
    }) + `
<main class="legal gear buying-guide">
  <p class="crumbs"><a href="/gear">Gear</a> / <a href="/gear#guides">Buying guides</a></p>
  <h1>${esc(g.title)}</h1>
  <h2>${esc(g.question)}</h2>
  <p>${esc(g.answer)}</p>
  <div class="guide-view">
    <p class="guide-caption">Same ${size} desk · Top view to scale</p>
    <div class="guide-pair">${rows.map(r => card(SV,r)).join('')}</div>
    <p class="paid" id="guidePaid">Paid links to Amazon · We may earn a commission.</p>
  </div>
  <h2>What changes on this desk?</h2>
  <table>
    <thead><tr><th scope="col">Measurement</th>${rows.map(r => `<th scope="col"><a href="/gear/${r.item.id}">${esc(r.name)}</a></th>`).join('')}</tr></thead>
    <tbody>
      ${tableRow('Width', r => both(r.item.w))}
      ${tableRow(g.cat === 'monitor' ? 'Depth with stand' : g.cat === 'mouse' ? 'Length' : 'Depth', r => both(r.item.d))}
      ${a.item.g ? tableRow('Weight', r => r.item.g + ' g') : ''}
      ${tableRow(g.measure, r => both(g.value(r.setup, r.item, SV)))}
    </tbody>
  </table>
  <p>${esc(g.takeaway)}</p>
  <h2>Check your own setup</h2>
  <p>${esc(g.try)}</p>
  <p>Both layouts use the same ${fixed.slice(0, -1).join(', ')} and ${fixed.at(-1)}. All four pieces fit in each model.</p>
  <div class="cta"><a class="pill pill-light" href="${compareHref(g.cat, a.item, b.item)}">Compare other models</a><a class="pill pill-dark" href="/desk">Enter my desk size</a></div>
  <h2>Measurement sources</h2>
  <ul>${rows.map(r => `<li><a href="${esc(r.item.dimsSource)}" rel="noopener" target="_blank">${esc(r.item.name)} specs</a></li>`).join('')}</ul>
  <p class="measure-note">Drawings show approximate footprints. Measurements may be rounded. Check your exact model and allow space for cables and movement before buying.</p>
</main>` + foot;
    return { path, name: path.slice(1) + '.html', body };
  });
}
