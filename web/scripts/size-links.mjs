import { sizeGuides } from '../src/sizing.js';
import { esc } from '../src/html.js';

const icons = {
  pad: '<rect x="2.5" y="4" width="19" height="16" rx="2"/><rect x="12" y="7" width="6" height="10" rx="3"/><path d="M12 11h6m-3-4v4"/>',
  keyboard: '<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.6m3.5 0h.6m3.5 0h.6m3.5 0h.6M5 12h.6m3.5 0h.6m3.5 0h.6m3.5 0h.6M8 15h8"/>',
  mouse: '<rect x="5" y="1.5" width="14" height="21" rx="7"/><path d="M5 10h14m-7-8v8"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="1.8"/><path d="M9 21h6m-3-4v4"/>',
};

export function sizeLinks() {
  const entries = { ...sizeGuides, monitor: { label: 'Monitor', path: '/fit' } };
  const links = Object.entries(entries).map(([key, { path, label }]) =>
    `<a href="${path}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">${icons[key]}</svg>${label}</a>`).join('');
  return `<nav class="size-links" aria-label="Find one item by size"><span>Find one item</span>${links}</nav>`;
}

// A dimension matters more in context. Use a real reference size and say
// what the calculation leaves out, then let the reader try a different size.
export function sizeAdvice(cat, p, SV) {
  const inch = mm => Number((mm / 25.4).toFixed(1)) + ' in';
  let heading, text, label, url = sizeGuides[cat]?.path;
  if (cat === 'monitor') {
    const front = 24*25.4 - 20 - p.d;
    heading = 'On a 24-inch-deep desk';
    text = `With the stand 2 cm from the back edge, you have about ${inch(front)} in front for a keyboard and your wrists. Allow extra space for cables.`;
    label = 'See this monitor on a 48 × 24 in desk';
    url = '/fit/' + p.id + '-on-48x24-desk';
  } else if (cat === 'mouse') {
    const pad = SV.get('pad', 'qckm');
    heading = 'How far can it move?';
    text = `On a ${pad.w} mm ${pad.name}, this mouse can slide about ${inch((pad.w - p.w)/2)} to either side from the center before the body reaches the edge. Leave room for your fingers too.`;
    label = 'Compare mice for your hand size';
  } else if (cat === 'keyboard') {
    heading = 'Room for your mouse';
    text = `In a 30-inch stretch of clear desk space, this keyboard leaves about ${inch(30*25.4 - p.w)} beside it for a mouse pad. Measure from the keyboard edge to the first obstruction.`;
    label = 'Compare keyboard widths for your space';
  } else if (p.kind === 'mat') {
    heading = 'Room for a keyboard';
    const kb = SV.get('keyboard', 'k120');
    text = `Place a ${kb.w} mm ${kb.name} along one end and you have about ${inch(p.w - kb.w)} across for the mouse. Subtract any margin you leave at the edges.`;
    label = 'Check keyboard widths';
    url = sizeGuides.keyboard.path;
  } else {
    const kb = SV.get('keyboard', 'k380s');
    heading = 'Will it fit beside a keyboard?';
    text = `Allow at least ${p.w + kb.w} mm (about ${inch(p.w + kb.w)}) across for this pad and a ${kb.w} mm ${kb.name} side by side. Add a gap if you tend to bump the keys when swiping.`;
    label = 'Find a pad for your free space';
  }
  return `<section class="size-advice-inline"><h2>${heading}</h2><p>${esc(text)}</p><a href="${url}">${label} →</a></section>`;
}
