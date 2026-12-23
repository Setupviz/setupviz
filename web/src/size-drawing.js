// Top-down schematics. Only validated numeric measurements and fixed labels
// enter the SVG. The result next to it gives the same information as text.
import { sizeText } from './sizing.js';

function frame(x, y, w, h, role) {
  return `<rect class="${role}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(5, w / 4, h / 4)}"/>`;
}
function label(x, y, text) {
  return `<text x="${x}" y="${y}" text-anchor="middle">${text}</text>`;
}
function mouse(x, y, width, length) {
  return `<g transform="translate(${x-width/2} ${y-length/2}) scale(${width/64} ${length/120})">
    <path d="M32 0 C56 0 64 16 64 60 S56 120 32 120 S0 104 0 60 S8 0 32 0" fill="#e8edf0"/>
    <path d="M32 0v52 M1 46Q32 58 63 46" fill="none" stroke="#818992" stroke-width="2"/>
    <rect x="28" y="14" width="8" height="19" rx="4" fill="#3f4c54"/></g>`;
}

function padDiagram(p, { mm: [w, d], unit }) {
  const k = Math.min(204 / Math.max(w, p.w), 138 / Math.max(d, p.d));
  const x = 174 - k * Math.max(w, p.w) / 2;
  const bottom = 87 + k * Math.max(d, p.d) / 2;
  const top = bottom - d * k;
  const end = x + w * k;
  const fits = w + 1e-7 >= p.w && d + 1e-7 >= p.d;
  return frame(x, top, w*k, d*k, 'zone') +
    frame(x, bottom - p.d*k, p.w*k, p.d*k, fits ? 'surface' : 'overflow') +
    mouse(x + p.w*k/2, bottom - p.d*k/2, 62.1*k, 116.6*k) +
    label(x + w*k/2, top - 6, sizeText(w, unit)) +
    label(end + 36, top + d*k/2 + 4, sizeText(d, unit));
}

function keyboardDiagram(p, { mm: [span, reserved], unit }) {
  const k = Math.min(316 / Math.max(span, p.w + reserved), 116 / p.d);
  const x = 176 - Math.max(span, p.w + reserved)*k/2;
  const w = p.w*k, d = p.d*k, y = 82 - d/2;
  const available = Math.max(0, span - p.w);
  const padX = x + (span - reserved)*k;
  const fits = available + 1e-7 >= reserved;
  // A layout diagram, not a rendering of a particular keycap set.
  const columns = p.id === 'k120' ? 21 : p.id === 'epf75' ? 16 : 15;
  let keys = '';
  for (let j = 0; j < 6; j++) {
    const row = y + d*(j+.5)/6;
    keys += `M${x+3} ${row}h${Math.max(0,w-6)}`;
  }
  return frame(x, 15, span*k, 134, 'zone') +
    frame(x, y, w, d, 'keys') +
    `<path d="${keys}" stroke="#87949c" stroke-dasharray="${w/columns*.73} ${w/columns*.27}" stroke-width="${d/9}"/>` +
    frame(Math.max(x,padX), 15, Math.min(span,reserved)*k, 134, fits ? 'surface' : 'overflow') +
    (reserved*k > 40 && fits ? mouse(padX + reserved*k/2, 82, 62.1*k, 116.6*k) : '') +
    label(176, 168, sizeText(available, unit) + ' beside the keyboard');
}

function mouseDiagram(pair) {
  return pair.map((p, i) => {
    const k = 0.94;
    const x = i ? 256 : 96, y = 140 - p.d*k;
    return mouse(x, y + p.d*k/2, p.w*k, p.d*k) +
      `<path d="M${x-51} ${y}h-6v${p.d*k}h6" class="rule"/>` +
      label(x, 162, (i ? 'B' : 'A') + ' · ' + p.d + ' mm');
  }).join('');
}

export function sizeDrawing(cat, { choices, matches }, selection) {
  const p = matches[0] || choices[choices.length - 1];
  const body = cat === 'mouse' ? mouseDiagram(choices) :
    cat === 'pad' ? padDiagram(p, selection) : keyboardDiagram(p, selection);
  return `<svg aria-hidden="true" viewBox="0 0 352 180" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}
