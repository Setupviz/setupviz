// Which setup a page shows: one from a share link, this browser's saved setup, or our picks.
// Browser only: reads the address and saved values. Storage that can't be read counts as empty.
import { savedDesk, deskOk, plain } from './desk.js';
import { cats, get } from './products.js';
import { decode, validPosition } from './share.js';
import { readStored } from './storage.js';

// The ?s= share link in the address: whether there is one, its token, and the setup it
// decodes to (null when there is none or it can't be read).
export function linkSetup(search){
  var hasLink = /[?&]s=/.test(search);
  var link = search.match(/[?&]s=([^&#]*)/);
  var token = hasLink && link && link[1] || '';
  return { hasLink: hasLink, token: token, data: token && decode(token) || null };
}

// A partial write or an older format should never leave the editor unable to
// draw a desk. Missing catalog items are handled separately by dropMissing.
export function validLayout(desk, setup){
  if (!deskOk(desk) || !plain(setup) || !plain(setup.pick) || !plain(setup.pos)) return false;
  return cats.every(function(cat){
    var id = setup.pick[cat];
    if (id == null) return true;
    if (typeof id !== 'string' || !id) return false;
    var item = get(cat, id), p = setup.pos[cat];
    return !item || (plain(p) && validPosition(desk, item, p.x, p.y));
  });
}

// This browser's desk and its most recent usable setup.
export function savedSetup(){
  var raw = null, setup = null;
  try { setup = JSON.parse(readStored('sv-setup') || 'null'); } catch (e) {}
  raw = readStored('sv-desk');
  var stored = savedDesk(raw);
  return { desk: stored.desk, fallback: stored.fallback, setup: validLayout(stored.desk, setup) ? setup : null };
}

// A saved setup belongs to the desk and answers it was made for.
export function setupSig(desk, a){ return [desk.w, desk.d, a.grip, a.hand, a.use].join('|'); }

// Drops picks whose product is no longer in the catalog, and their positions.
export function dropMissing(pick, pos){
  cats.forEach(function(c){
    if (!pick[c]) return;
    var item = get(c, pick[c]);
    pick[c] = item ? item.id : null;
    if (!pick[c]) delete pos[c];
  });
}
