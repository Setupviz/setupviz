import { esc } from '../src/html.js';

// Keep old search results useful without substituting a different model
// under a shopper's link. These monitors are still valid in saved layouts.
const comparisons = {
  msig32c4xs: 'msig32c4x',
  msimag255pxf: 'msimag255xf',
  msimegx: 'msimag341cqpqdoledx28',
};

export function referenceMonitor(m) {
  return m.retired && Object.hasOwn(comparisons, m.id);
}

export function availabilityNote(SV, m, desk) {
  if (!referenceMonitor(m)) return '';
  const other = SV.get('monitor', comparisons[m.id]);
  const opening = `The ${esc(m.name)} is no longer in our shopping catalog. The measurements here are for the original model.`;
  let next = '';
  if (SV.forSale(other) && !other.checkAvailability && m.w === other.w) {
    const diff = Math.round((m.d - other.d) * 10) / 10;
    const size = diff ? `the same width and needs ${Math.abs(diff)} mm ${diff > 0 ? 'less' : 'more'} depth with its stand` : 'the same width and depth with its stand';
    const url = desk ? '/fit/' + other.id + '-on-' + desk.slug + '-desk' : '/gear/' + other.id;
    next = `<p>The ${esc(other.name)} has ${size}. Check its features separately.</p>
      <a href="${url}">See the ${esc(other.name)}${desk ? ' on this desk' : ''} →</a>`;
  }
  return `<aside class="retired-note" aria-label="Model availability"><p>${opening}</p>${next}</aside>`;
}
