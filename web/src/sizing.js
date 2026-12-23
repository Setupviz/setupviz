// The static examples and interactive comparisons use the same rules.
// Measurements are in mm until the final display step.
export const sizeGuides = {
  pad: { path: '/mouse-pad-size', label: 'Mouse pad', start: [14, 12], presets: [[10, 9], [14, 12], [18, 16]] },
  keyboard: { path: '/keyboard-size', label: 'Keyboard', start: [26, 14], presets: [[26, 14], [28, 14], [32, 14]] },
  mouse: { path: '/mouse-size', label: 'Mouse' },
};

// Two editorial starting points per hand size and use. The build checks
// every choice against the catalog's hand-size groups and availability.
export const mousePairs = {
  small: { work: ['m185', 'm650'], gaming: ['g203', 'g305'] },
  medium: { work: ['mxm3s', 'm650'], gaming: ['g305', 'gpx2'] },
  large: { work: ['mxm3s', 'mxmaster4'], gaming: ['da3', 'vv3p'] },
};

export function sizeExample(cat) {
  return cat === 'mouse' ? { hand: 'medium', use: 'work' } : { mm: sizeGuides[cat].start.map(n => n * 25.4), unit: 'in' };
}

export function valueIn(mm, unit) {
  return Number((mm / (unit === 'cm' ? 10 : 25.4)).toFixed(4));
}

export function parseSpace(raw, unit) {
  const s = raw.trim().replace(',', '.');
  if (!/^(?:\d{1,4}(?:\.\d{0,4})?|\.\d{1,4})$/.test(s)) return null;
  const mm = Number(s) * (unit === 'cm' ? 10 : 25.4);
  return mm >= 1 && mm <= 5000 ? mm : null;
}

export function sizeText(mm, unit) {
  return Number(valueIn(mm, unit).toFixed(2)) + ' ' + unit;
}

function marginText(mm, unit) {
  if (Math.abs(mm) < 1) return 'under 1 mm';
  return mm < 10 ? Number(mm.toFixed(1)) + ' mm' : sizeText(mm, unit);
}

export function guideResult(cat, products, selection) {
  if (cat === 'mouse') {
    const ids = mousePairs[selection.hand][selection.use];
    const choices = ids.map(id => products.find(p => p.id === id));
    return { choices, matches: choices, notes: [], summary: 'For ' + selection.hand + ' hands · ' +
      (selection.use === 'gaming' ? 'Gaming' : 'Everyday work') };
  }
  const { mm: [span, second], unit } = selection;
  const keyboard = cat === 'keyboard';
  const choices = products.slice().sort((a, b) => b.w - a.w);
  const matches = [];
  const notes = choices.map(p => {
    const across = span - p.w - (keyboard ? second : 0);
    const depth = keyboard ? Infinity : second - p.d;
    // Absorb only floating point noise at an exact boundary.
    const missing = [];
    if (across < -1e-7) missing.push(marginText(-across, unit) + ' more width');
    if (depth < -1e-7) missing.push(marginText(-depth, unit) + ' more depth');
    if (missing.length) return 'Needs ' + missing.join(' and ') + '.';
    matches.push(p);
    const slack = Math.min(across, depth);
    const tight = slack < 5 ? (slack < 1e-7 ? 'Exact edge. ' : 'Close fit. ') : '';
    if (keyboard) return tight + sizeText(span - p.w, unit) + ' for the mouse. Check depth too.';
    const free = mm => mm < 1e-7 ? '0 ' + unit : marginText(mm, unit);
    return tight + free(across) + ' spare across and ' + free(depth) + ' front to back.';
  });
  const summary = matches.length ? (keyboard ? 'Widest layout that fits' : 'Largest pad that fits') :
    (keyboard ? 'None of these leave enough mouse room' : 'None of these pads fit');
  return { choices, matches, notes, summary };
}
