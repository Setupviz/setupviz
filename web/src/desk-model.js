// One snapshot of the editable or shared plan. Everything stays in desk mm,
// including the original (possibly overhanging) positions and the stock stand.
import { get } from './products.js';
import { standBox } from './geometry.js';
import { summary } from './setup-image.js';
import { measureText } from './desk.js';

export function deskModel(setup, unit){
  const fit = summary(setup), desk = { ...setup.desk }, pieces = {};
  for (const cat of fit.cats) {
    const item = get(cat, setup.pick[cat]);
    const { x, y } = setup.pos[cat];
    const { id, name, w, d } = item;
    pieces[cat] = { id, name, x, y, w, d, h: item.dims.h, level: fit.status[cat].lvl };
    if (cat === 'pad') pieces.pad.kind = item.kind;
    if (cat === 'monitor') {
      const base = standBox(setup.pick, setup.pos);
      const points = base.shape.map(([u, v]) => [base.x + base.w * u / 100, base.y + base.d * v / 100]);
      const stand = { x: base.x, y: base.y, w: base.w, d: base.d, points, kind: item.standShape };
      const face = y + d * item.panelFrontPct / 100;
      const sag = item.curveRadius ? item.curveRadius - Math.sqrt(item.curveRadius ** 2 - (w / 2) ** 2) : 0;
      // Some maker height fields describe the panel alone, others include
      // the stand. Leave clearance below the panel when only its height is known.
      const panelH = w * (item.diagonalIn >= 34 ? 9 / 21 : 9 / 16) + 13;
      Object.assign(pieces.monitor, {
        stand, face, sag, panelH, panelD: item.panelDepth,
        h: item.dims.h > panelH + 38 ? item.dims.h : panelH + Math.min(145, w * .19),
      });
    }
  }
  const size = measureText(desk.w, unit) + ' × ' + measureText(desk.d, unit) + ' ' + unit;
  const warning = fit.bad ? fit.bad + " won't fit" : fit.tight ? 'Tight fit' : '';
  return { desk, pieces, size, verdict: fit.text, level: fit.worst, warning };
}
