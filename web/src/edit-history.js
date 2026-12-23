import { cats } from './products.js';

// Keep a bounded history in this builder tab. Store values, never references to
// the live positions, which change many times during a single drag.
function snapshot(setup){
  var pick = {}, pos = {};
  cats.forEach(function(cat){
    if (!setup.pick[cat]) return;
    pick[cat] = setup.pick[cat];
    pos[cat] = { x: setup.pos[cat].x, y: setup.pos[cat].y };
  });
  return JSON.stringify({ desk: { w: setup.desk.w, d: setup.desk.d }, pick: pick, pos: pos });
}

export function editHistory(initial){
  var entries = [snapshot(initial)], at = 0;
  return {
    get canUndo(){ return at > 0; },
    get canRedo(){ return at + 1 < entries.length; },
    record: function(setup){
      var next = snapshot(setup);
      if (next === entries[at]) return false;
      entries.splice(at + 1);
      entries.push(next);
      if (entries.length > 51) entries.shift();
      at = entries.length - 1;
      return true;
    },
    undo: function(){ return this.canUndo ? JSON.parse(entries[--at]) : null; },
    redo: function(){ return this.canRedo ? JSON.parse(entries[++at]) : null; }
  };
}
