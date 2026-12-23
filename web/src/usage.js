// How much of the desk a setup uses.
import { finiteNum } from './desk.js';
import { get } from './products.js';
import { polygonArea, standBox, standIntersection } from './geometry.js';

// Desk area covered in mm². Count the actual stand outline and the union of the
// other footprints on the desk, including a mouse only partly on its pad.
export function usedArea(setup){
  var desk = { x: 0, y: 0, w: setup.desk.w, d: setup.desk.d }, pick = setup.pick, pos = setup.pos;
  var base = pick.monitor && get('monitor', pick.monitor) && standBox(pick, pos);
  function standArea(rect){
    return base ? polygonArea(standIntersection(base, rect)) / 10000 * base.w * base.d : 0;
  }
  var rects = [];
  ['pad', 'keyboard', 'mouse'].forEach(function(cat){
    var s = pick[cat] && get(cat, pick[cat]);
    if (s) rects.push({ x: pos[cat].x, y: pos[cat].y, w: s.w, d: s.d });
  });
  // Subtract the portion of each rectangle covered by the ones after it.
  // With at most three rectangles this visits at most seven intersections.
  function uncovered(within, start){
    var total = 0;
    for (var i = start; i < rects.length; i++) {
      var part = clip(rects[i], within);
      if (part.w && part.d) total += part.w * part.d - standArea(part) - uncovered(part, i + 1);
    }
    return total;
  }
  return standArea(desk) + uncovered(desk, 0);
}
// The part of a rectangle inside another, as a rectangle (zero size when they don't meet).
function clip(r, within){
  var x = Math.max(r.x, within.x), y = Math.max(r.y, within.y);
  return { x: x, y: y, w: Math.max(0, Math.min(r.x + r.w, within.x + within.w) - x), d: Math.max(0, Math.min(r.y + r.d, within.y + within.d) - y) };
}
export function percentText(part, whole){
  if (!finiteNum(part) || !finiteNum(whole) || whole === 0) return '';
  var n = part / whole * 100;
  if (!isFinite(n)) return '';
  var s = n.toFixed(2);
  if (s === 'NaN' || s === 'Infinity' || s === '-Infinity') return '';
  return s + '%';
}
export function usedPercent(area, total){
  if (!finiteNum(area) || !finiteNum(total) || total <= 0) return null;
  var n = Math.min(100, Math.max(0, Math.round(area / total * 100)));
  return isFinite(n) ? n : null;
}
