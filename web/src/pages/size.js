import { sizeGuides, sizeExample, guideResult, valueIn, parseSpace } from '../sizing.js';
import { sizeDrawing } from '../size-drawing.js';
import { countAction, copyLink } from '../actions.js';

const main = document.querySelector('[data-sizer]');
const cat = main.dataset.sizer;
const guide = sizeGuides[cat];
const choiceList = main.querySelector('#size-choices');
const products = Array.from(choiceList.children, node => ({
  node, id: node.dataset.id, w: Number(node.dataset.w), d: Number(node.dataset.d),
}));
const selection = sizeExample(cat);
const panel = main.querySelector('.size-controls');
const error = main.querySelector('#size-error');
const summary = main.querySelector('.size-summary');
const disclosure = main.querySelector('.paid');
const figure = main.querySelector('figure');
const copy = main.querySelector('.size-copy');
const fields = Array.from(panel.querySelectorAll('input'));
const source = panel.querySelector('#size-source');
const units = panel.querySelectorAll('[data-unit]');
const presets = panel.querySelectorAll('[data-preset]');
let edited = false;
let viewed = false;
let timer;

// Count foreground use once per page. A quick interaction also counts as
// a view. No raw sizes, referrer strings or browser identifiers are sent.
function view() {
  if (!viewed && !document.hidden) {
    viewed = true;
    countAction('size_view_' + cat);
  }
}
function visibility() {
  clearTimeout(timer);
  if (!document.hidden && !viewed) timer = setTimeout(view, 4000);
}
function edit(e) {
  if (!edited && e.isTrusted) {
    edited = true;
    main.dataset.edited = '';
    view();
    countAction('size_edit_' + cat);
  }
}

function show() {
  const wrongNumber = selection.mm?.includes(null) || false;
  const noSpace = !wrongNumber && cat === 'keyboard' && selection.mm[0] <= selection.mm[1];
  const invalid = wrongNumber || noSpace;
  if (copy.dataset.copyLabel) copy.textContent = copy.dataset.copyLabel;
  error.textContent = noSpace ? 'Mouse space must be smaller than the total width.' :
    wrongNumber ? 'Use up to four decimal places, from ' + (selection.unit === 'in' ? '0.04 to 196.85 in.' : '0.1 to 500 cm.') : '';
  fields.forEach((input, i) => input.setAttribute('aria-invalid', String(selection.mm[i] === null || noSpace)));
  figure.hidden = choiceList.hidden = copy.hidden = summary.hidden = invalid;
  disclosure.hidden = invalid;
  if (invalid) return;
  const result = guideResult(cat, products, selection);
  const { choices, matches, notes } = result;
  main.querySelector('#size-diagram').innerHTML = sizeDrawing(cat, result, selection);
  const lead = matches[0];
  const order = [...new Set([...matches, ...choices, ...products])];
  for (const p of order) {
    const i = choices.indexOf(p);
    const fits = matches.includes(p);
    const node = p.node;
    node.hidden = i < 0;
    node.dataset.match = p === lead ? 'first' : fits ? 'also' : 'miss';
    node.querySelector('.size-mark').textContent = cat === 'mouse' ? (i === 0 ? 'A' : 'B') : fits ? 'Fits' : 'Too large';
    node.querySelector('.size-room').textContent = notes[i] || '';
    node.querySelector('.price-button').hidden = !fits;
    choiceList.append(node);
  }
  disclosure.hidden = !lead;
  summary.textContent = result.summary;
  const extra = lead ? ' · ' + lead.node.querySelector('h2').textContent + (cat === 'mouse' ?
    ' and ' + matches[1].node.querySelector('h2').textContent : '. ' + notes[choices.indexOf(lead)]) :
    '. ' + choices[choices.length - 1].node.querySelector('h2').textContent + ' ' + notes[notes.length - 1].toLowerCase();
  const span = document.createElement('span');
  span.className = 'size-sr';
  span.textContent = extra;
  summary.append(span);
}

function writeFields() {
  const { unit, mm } = selection;
  fields.forEach((el, i) => {
    if (mm[i] !== null) el.value = valueIn(mm[i], unit);
  });
  for (const label of panel.querySelectorAll('.size-suffix')) label.textContent = '(' + unit + ')';
  for (const b of units) b.setAttribute('aria-pressed', String(b.dataset.unit === unit));
  for (const b of presets) {
    const pair = guide.presets[Number(b.dataset.preset)];
    const vals = pair.map(n => valueIn(n * 25.4, unit));
    b.textContent = (cat === 'pad' ? vals.join(' × ') : vals[0]) + ' ' + unit;
  }
}

// Only a deliberate copy includes measurements. A fragment stays out of
// HTTP requests. Mouse guides never include hand size or purpose.
function restoreSpace() {
  const m = location.hash.match(/^#mm=(\d{1,4}(?:\.\d{1,6})?),(\d{1,4}(?:\.\d{1,6})?)&unit=(in|cm)$/);
  if (m && m.slice(1, 3).every(n => Number(n) >= 1 && Number(n) <= 5000)) {
    selection.mm = m.slice(1, 3).map(Number);
    selection.unit = m[3];
    source.textContent = 'Shared sizes';
  } else {
    Object.assign(selection, sizeExample(cat));
    source.textContent = 'Example sizes';
  }
  writeFields();
  show();
}

if (cat === 'mouse') {
  const hand = panel.querySelector('#hand-size');
  const use = panel.querySelector('#mouse-use');
  panel.addEventListener('change', e => {
    selection.hand = hand.value;
    selection.use = use.value;
    edit(e);
    show();
  });
  show();
} else {
  fields.forEach((input, i) => input.addEventListener('input', e => {
    selection.mm[i] = parseSpace(input.value, selection.unit);
    source.textContent = 'Your sizes';
    show();
    if (!choiceList.hidden) edit(e);
  }));
  for (const b of units) b.addEventListener('click', () => {
    if (selection.unit === b.dataset.unit) return;
    selection.unit = b.dataset.unit;
    writeFields();
    show();
  });
  for (const b of presets) b.addEventListener('click', e => {
    const pair = guide.presets[Number(b.dataset.preset)];
    selection.mm[0] = pair[0] * 25.4;
    if (cat === 'pad' || selection.mm[1] === null || selection.mm[1] >= selection.mm[0]) selection.mm[1] = pair[1] * 25.4;
    source.textContent = cat === 'pad' ? 'Example sizes' : 'Example width';
    writeFields();
    edit(e);
    show();
  });
  window.addEventListener('hashchange', restoreSpace);
  restoreSpace();
}
copy.addEventListener('click', e => {
  const hash = cat === 'mouse' ? '' : '#mm=' + selection.mm.map(n => Number(n.toFixed(6))).join(',') + '&unit=' + selection.unit;
  copyLink(copy, location.origin + guide.path + hash);
  if (e.isTrusted) countAction('size_copy_' + cat);
});
panel.hidden = false;
document.addEventListener('visibilitychange', visibility);
for (const name of ['click', 'auxclick']) main.addEventListener(name, e => {
  if (e.isTrusted && e.target.closest('a,button')) view();
});
visibility();
