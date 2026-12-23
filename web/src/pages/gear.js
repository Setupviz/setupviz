// Let a visitor change either model, copy the exact pair or return to their
// filtered catalog. Only IDs from the built page are ever accepted.
import { rows } from './browse.js';
import { esc } from '../html.js';
import { paidLinkAttrs, amazonAction } from '../affiliate.js';
import { watchPaidLinks } from '../referrals.js';
import { countAction, copyLink } from '../actions.js';

watchPaidLinks();
const items = new Map();
const dialog = document.querySelector('.comparison');
const selects = Array.from(dialog.querySelectorAll('select'));
const names = { monitor: 'monitors', pad: 'pads and mats', keyboard: 'keyboards', mouse: 'mice' };
const copy = document.getElementById('copyCompare');
const guides = document.getElementById('guides');
const guideLink = document.getElementById('pairGuide');
let current = [];

function length(mm){
  if (mm < 2.54) return Number(mm.toFixed(2)) + ' mm';
  return Number((mm / 25.4).toFixed(1)) + ' in (' + Number((mm / 10).toFixed(1)) + ' cm)';
}

function difference(a, b){
  const description = [];
  for (const [key, adjective] of [['w', 'narrower'], ['d', a.cat === 'mouse' ? 'shorter' : 'shallower']]) {
    if (Math.abs(a[key] - b[key]) < 1) continue;
    const which = a[key] < b[key] ? 'A' : 'B';
    description.push(which + ' is ' + length(Math.abs(a[key] - b[key])) + ' ' + adjective + '.');
  }
  if (!description.length) description.push(a.w === b.w && a.d === b.d ?
    'Both take up the same width and depth.' : 'The footprints differ by less than 1 mm.');
  if (a.g && b.g && a.g !== b.g)
    description.push((a.g < b.g ? 'A' : 'B') + ' is ' + Number(Math.abs(a.g - b.g).toFixed(1)) + ' g lighter.');
  return description.join(' ');
}

function draw(){
  const [a, b] = current, cat = a.cat;
  if (dialog.dataset.category !== cat) {
    const options = [...items.values()].filter(s => s.cat === cat).sort((x,y) => x.name.localeCompare(y.name));
    selects.forEach(select => select.replaceChildren(...options.map(s => new Option(s.name, s.id))));
    dialog.dataset.category = cat;
    document.getElementById('compareTitle').textContent = 'Compare ' + names[cat];
  }
  selects.forEach((select, i) => {
    select.value = current[i].id;
    select.previousElementSibling.textContent = current[i].name;
    for (const option of select.options) option.disabled = option.value === current[1-i].id;
  });

  // The two plotting areas have identical 2:1 aspect ratios and scale.
  const range = Math.max(a.w, b.w, a.d * 2, b.d * 2);
  const plots = current.map(item => {
    const box = document.createElement('div');
    const art = item.plan.content.firstElementChild.cloneNode(true);
    art.style.width = (88 * item.w / range) + '%';
    box.appendChild(art);
    return box;
  });
  dialog.querySelector('.compare-visual').replaceChildren(...plots);
  dialog.querySelector('.compare-summary').textContent = difference(a, b);
  function fact(label, show){
    return '<div><dt>' + label + '</dt>' + current.map((s,i) =>
      '<dd><span>' + (i ? 'B' : 'A') + ' </span>' + esc(show(s)) + '</dd>').join('') + '</div>';
  }
  dialog.querySelector('dl').innerHTML = fact('Width', s => length(s.w)) +
    fact(cat === 'mouse' ? 'Length' : cat === 'monitor' ? 'Depth with stand' : 'Depth', s => length(s.d)) +
    (cat === 'monitor' ? fact('Screen', s => s.diagonalIn + ' in') + fact('Stand width', s => length(s.base[0])) +
      fact('Stand depth', s => length(s.base[1])) : '') +
    (cat !== 'monitor' && a.h && b.h ? fact(cat === 'pad' ? 'Thickness' : 'Height', s => s.h + ' mm') : '') +
    (a.g && b.g ? fact('Weight', s => s.g + ' g') : '') + (a.type && b.type ? fact('Type', s => s.type) : '');
  dialog.querySelector('.compare-actions').innerHTML = current.map(item => {
    const name = esc(item.name);
    const action = amazonAction(item, true);
    return '<div>' + (item.asin ?
      '<a class="compare-price" ' + paidLinkAttrs(item.asin, 'compare') + ' aria-describedby="comparePaid" aria-label="' + action + ' for ' +
      name + ' (opens in a new tab)">' + action + ' <span aria-hidden="true">↗</span></a>' : '') +
      '<a aria-label="Try on desk, ' + name + '" href="' + item.tryUrl + '">Try on desk</a>' +
      '<a aria-label="Specs for ' + name + '" href="/gear/' + item.id + '">Specs</a></div>';
  }).join('');
  copy.textContent = 'Copy comparison link';
  const guide = Array.from(guides.querySelectorAll('[data-pair]')).find(link =>
    current.every(item => link.dataset.pair.split(',').includes(item.id)));
  guideLink.hidden = !guide;
  if (guide) guideLink.href = guide.href;
}

function setPair(a, b, push){
  const url = new URL(location.href);
  url.searchParams.set('compare', a.id + ',' + b.id);
  if (push) history.pushState({ comparison: true }, '', url);
  else history.replaceState(history.state, '', url);
  current = [a, b];
  draw();
}

// Closing a comparison opened here goes back one step. For a comparison
// opened via someone else's link, stay on the catalog instead.
function close(){
  if (history.state?.comparison) history.back();
  else {
    const url = new URL(location.href);
    url.searchParams.delete('compare');
    history.replaceState(history.state, '', url);
    dialog.close();
  }
}
function restorePair(){
  const ids = (new URL(location.href).searchParams.get('compare') || '').split(',');
  const a = items.get(ids[0]), b = items.get(ids[1]);
  if (ids.length !== 2 || !a || !b || a === b || a.cat !== b.cat) {
    if (dialog.open) dialog.close();
    return;
  }
  current = [a,b];
  draw();
  if (!dialog.open) dialog.showModal();
}

for (const row of rows) {
  const button = row.querySelector('[data-compare]');
  if (!button) continue;
  const item = JSON.parse(button.dataset.compare);
  item.name = row.querySelector('.product-name').textContent;
  item.tryUrl = row.querySelector('.try-product').getAttribute('href');
  item.cat = row.dataset.filter;
  item.plan = row.querySelector('template');
  items.set(item.id, item);
  button.hidden = false;
  button.addEventListener('click', () => {
    setPair(item, items.get(item.against), true);
    button.focus({ preventScroll: true });
    dialog.showModal();
    countAction('compare_open');
  });
}
selects.forEach((select, i) => select.addEventListener('change', () => {
  const next = current.slice();
  next[i] = items.get(select.value);
  setPair(next[0], next[1], false);
}));
copy.addEventListener('click', () => {
  // Do not include a person's search or any other query parameters.
  const url = new URL('/gear', location.origin);
  url.searchParams.set('category', current[0].cat);
  url.searchParams.set('compare', current.map(s => s.id).join(','));
  copyLink(copy, url.href);
});
document.getElementById('closeCompare').addEventListener('click', close);
dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
window.addEventListener('popstate', restorePair);
function revealGuides(){ if (location.hash === '#guides') guides.open = true; }
window.addEventListener('hashchange', revealGuides);
revealGuides();
restorePair();
