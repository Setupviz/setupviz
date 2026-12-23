// Product comparisons use exactly the footprints the builder places on a desk.
import { esc } from '../src/html.js';
import { monitorPlan } from '../src/draw.js';

// Pairs with a useful tradeoff even where the two footprints are identical.
// The remaining suggestions are the closest footprint and an alternative size.
const pairs = [
  ['mon27', 'mon34'], ['mon24', 'mon27'], ['s2725qs', 's2725qc'],
  ['full', 'mx-keys-mini'], ['k75', 'mx-keys-mini'], ['k380s', 'mx-keys-mini'], ['k860', 'wave-keys'],
  ['k120', 'k650'], ['tkl', 'k75'], ['g305', 'g203'], ['g502-hero', 'g502xp'],
  ['mxm3s', 'mxmaster4'], ['lift', 'mxmaster4'], ['m650', 'mx-anywhere-3s'], ['da3', 'deathadder-essential'],
  ['bv3', 'bv3p35'], ['cloth', 'qckl'], ['qckm', 'qcks'], ['studio-mat', 'mat'], ['g240', 'clothm']
];

export function alternatives(item, items) {
  const others = items.filter(o => o.id !== item.id);
  const pair = pairs.find(ids => ids.includes(item.id) && others.some(o => ids.includes(o.id)));
  const distance = o => Math.abs(o.w - item.w) / item.w + Math.abs(o.d - item.d) / item.d;
  others.sort((a, b) => distance(a) - distance(b));
  return [...new Set([
    pair && others.find(o => pair.includes(o.id)),
    others[0],
    others.find(o => o.w <= item.w * .95),
    others.find(o => o.w >= item.w * 1.05),
    ...others
  ].filter(Boolean))].slice(0, 3);
}

export function compareHref(cat, a, b) {
  return '/gear?category=' + cat + '&amp;compare=' + a.id + ',' + b.id;
}

export function planArt(cat, item) {
  return '<span aria-hidden="true" class="product-art p-' + cat + (item.kind === 'glass' ? ' glass' : '') +
    '" style="aspect-ratio:' + item.w + '/' + item.d + '">' +
    (cat === 'monitor' ? monitorPlan(item) : '') + '</span>';
}

// Leave the catalog and the complete dimensions pages useful without scripts.
// The comparison reads this small snapshot, without loading the editor bundle.
export function compareControl(cat, item, other, SV) {
  if (!other) return '';
  // Older editor footprints were rounded to whole mm. Use the published
  // measurements when comparing sizes. A monitor's cabinet excludes the stand.
  const { id, g, diagonalIn, base } = item;
  const w = item.dims.w, d = cat === 'monitor' ? item.d : item.dims.d;
  const info = { id, w, d, g, diagonalIn, base, h: item.dims?.h, type: SV.padLabels[item.kind],
    against: other.id, asin: item.asin, checkAvailability: item.checkAvailability };
  return `<button type="button" data-compare="${esc(JSON.stringify(info))}" aria-haspopup="dialog" aria-label="Compare ${esc(item.name)}" hidden>Compare</button>
    <template>${planArt(cat, item)}</template>`;
}

export const comparisonDialog = `
<dialog class="comparison" aria-labelledby="compareTitle">
  <div class="compare-body">
    <div class="compare-top"><h2 id="compareTitle">Compare sizes</h2>
      <button type="button" aria-label="Close comparison" id="closeCompare" autofocus>×</button></div>
    <p class="compare-help">Choose a model on either side. Both footprints use the same scale.</p>
    <div class="compare-pair">${['A','B'].map(letter => `
      <label class="model-switch"><span>${letter}</span><strong></strong>
        <select aria-label="Model ${letter}"></select></label>`).join('')}
    </div>
    <div class="compare-pair compare-visual desk-dots" aria-hidden="true"></div>
    <p class="compare-summary" role="status"></p>
    <dl class="compare-facts"></dl>
    <p class="compare-note">Estimated footprints. Check the exact model and measurements before buying.</p>
    <div class="compare-pair compare-actions"></div>
    <p class="compare-note" id="comparePaid">Paid links to Amazon · We may earn a commission.</p>
    <div class="compare-links"><a id="pairGuide" hidden>See both on a desk</a>
      <button type="button" id="copyCompare">Copy comparison link</button></div>
  </div>
</dialog>`;
