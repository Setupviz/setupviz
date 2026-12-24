// The home page demo desk.
// Runs after the first frame, once /data.js has loaded.
import { SV } from '../api.js';
import { lengths } from '../units.js';
import { FIT_COLORS, FIT_WORDS } from '../fit-words.js';
import { placePiece } from '../draw.js';
import { shoppingList } from '../shopping.js';
import { deskView } from '../desk-view.js';
import { examples } from '../examples.js';

var desk, pick, pos, initial, motionTimer, order = ['monitor', 'keyboard', 'pad', 'mouse'];
var colors = FIT_COLORS, state = { sel: 'mouse', drag: null };
var board = document.getElementById('demoBoard'), side = document.getElementById('demoSide');
var reset = document.getElementById('resetDemo'), keyboard = document.getElementById('demoKeyboard');
var story = board.closest('.story'), buttons = story.querySelectorAll('[data-example]');
function interact(){
  // Once the visitor starts using the desk, show all measurements at once
  // and end the remaining pinned scroll without moving the current view.
  if (story.classList.contains('engaged')) return;
  var pin = story.querySelector('.pin');
  if (getComputedStyle(pin).position === 'sticky') {
    var offset = pin.getBoundingClientRect().top - story.getBoundingClientRect().top;
    story.style.setProperty('--pin-tail', Math.ceil(Math.max(0, offset)) + 'px');
  }
  story.classList.add('engaged');
}
story.addEventListener('focusin', interact);
var units = lengths(function(){ return 'in'; }), one = units.one;
var updateShopping = shoppingList('home');
var hint = story.querySelector('.hint'), topHint = hint.textContent;
var preview = deskView(board, function(active){
  interact();
  hint.textContent = active ? 'Switch to Top view to move gear.' : topHint;
  setBuilderLink();
});
function setBuilderLink(code){
  if (!code) code = SV.encode({ desk: desk, pick: pick, pos: pos }, {});
  document.getElementById('demoTry').href = document.querySelector('.card.c-3').href = '/builder?s=' + code + preview.fragment();
}
function animateSwap(){
  board.classList.add('changing');
  clearTimeout(motionTimer);
  motionTimer = setTimeout(function(){ board.classList.remove('changing'); }, 300);
}
function example(id){
  var source = examples[id];
  desk = { w: source.w, d: source.d };
  pick = { ...source.pick };
  pos = SV.layout(desk, pick);
  initial = SV.encode({ desk: desk, pick: pick, pos: pos }, {});
  keyboard.value = pick.keyboard;
  state.sel = 'mouse';
  state.drag = null;
  buttons.forEach(function(b){ b.setAttribute('aria-pressed', String(id === b.dataset.example)); });
  document.getElementById('exampleSize').textContent = 'Example desk · ' + units.two(desk.w, desk.d);
  document.getElementById('demoWidth').textContent = 'Width ' + one(desk.w);
  document.getElementById('demoDepth').textContent = 'Depth ' + one(desk.d);
  paint();
}
function dims(c, s){ return (c === 'monitor' ? 'Stand ' : '') + one(c === 'monitor' ? s.base[0] : s.w).replace(' in', '') + ' × ' + one(c === 'monitor' ? s.base[1] : s.d) + (s.g ? ' · ' + s.g + ' g' : '') + (s.kind ? ' · ' + s.kind : ''); }
function label(c, f){ return SV.labels[c] + (f.lvl === 1 ? ' is tight, ' : f.lvl === 2 ? " won't fit, " : ' ') + f.msg; }
function words(f){ return f.lvl === 2 ? "won't fit" : 'tight'; }
function park(c){
  var s = SV.get(c, pick[c]), p = pos[c];
  if (s.w <= desk.w) p.x = Math.min(Math.max(0, p.x), desk.w - s.w);
  if (s.d <= desk.d) p.y = Math.min(Math.max(0, p.y), desk.d - s.d);
}
function paint(){
  var st = SV.check({ desk: desk, pick: pick, pos: pos }, one), fit = 0, tight = 0, bad = 0;
  order.forEach(function(c){
    var s = SV.get(c, pick[c]), p = pos[c], el = board.querySelector('[data-cat="' + c + '"]'), f = st[c];
    placePiece(el, desk, { x: p.x, y: p.y, w: s.w, d: s.d });
    el.classList.toggle('sel', state.sel === c);
    if (c === 'monitor') { SV.drawMonitor(el, s); SV.markPadContact(el, pick, pos); }
    el.classList.toggle('drag', state.drag === c);
    fit += f.lvl === 0; tight += f.lvl === 1; bad += f.lvl === 2;
    var tag = document.querySelector('[data-tag="' + c + '"]');
    tag.hidden = !f.lvl;
    tag.querySelector('.dot').style.background = colors[f.lvl];
    var tx = tag.querySelector('.tx');
    if (f.lvl && tx.textContent !== label(c, f)) tx.textContent = label(c, f);
    el.setAttribute('aria-label', s.name + ', ' + (f.lvl ? words(f) : 'fits') + '. Drag to move.');
    var slot = side.querySelector('.demo-item[data-cat="' + c + '"]');
    slot.classList.toggle('on', state.sel === c);
    slot.querySelector('.fit-label .dot').style.background = colors[f.lvl];
    slot.querySelector('.fit-label span').textContent = FIT_WORDS[f.lvl];
    if (state.drag) return;
    slot.href = '/gear/' + s.id;
    if (c === 'pad') slot.querySelector('.c').firstChild.textContent = SV.isMat(s) ? 'Desk mat' : 'Mouse pad';
    slot.querySelector('.n').textContent = s.name; slot.querySelector('.mslot').textContent = dims(c, s);
  });
  document.querySelector('#demoSum .dot').style.background = colors[bad ? 2 : tight ? 1 : 0];
  document.querySelector('#demoSum .tx').textContent = bad ? bad + " won't fit" : fit + ' fit' + (tight ? ', ' + tight + ' tight' : '');
  document.getElementById('demoUsed').textContent = SV.usedPercent(SV.usedArea({ desk: desk, pick: pick, pos: pos }), desk.w * desk.d) + '% of the desk used';
  var code = SV.encode({ desk: desk, pick: pick, pos: pos }, {});
  reset.disabled = code === initial;
  if (!state.drag) updateShopping(pick, st, units.two);
  preview.update({ desk: desk, pick: pick, pos: pos }, 'in');
  setBuilderLink(code);
}
board.addEventListener('pointerdown', function(e){
  if (e.button !== 0 || state.drag) return;
  var el = e.target.closest('.piece'); if (!el) return;
  interact(); board.classList.remove('changing'); state.pointer = e.pointerId;
  var c = el.dataset.cat, r = board.getBoundingClientRect(), p = pos[c];
  state.sel = state.drag = c; state.dx = (e.clientX - r.left) / r.width * desk.w - p.x; state.dy = (e.clientY - r.top) / r.height * desk.d - p.y;
  el.setPointerCapture(e.pointerId); e.preventDefault(); paint();
});
board.addEventListener('pointermove', function(e){
  var c = state.drag; if (!c || state.pointer !== e.pointerId) return;
  var r = board.getBoundingClientRect();
  pos[c] = { x: Math.round(((e.clientX - r.left) / r.width * desk.w - state.dx) / 10) * 10, y: Math.round(((e.clientY - r.top) / r.height * desk.d - state.dy) / 10) * 10 };
  park(c); paint();
});
function stopDrag(e){ if (!state.drag || state.pointer !== e.pointerId) return; state.drag = null; paint(); }
board.addEventListener('pointerup', stopDrag); board.addEventListener('pointercancel', stopDrag);
board.addEventListener('keydown', function(e){
  var el = e.target.closest('.piece'), n = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
  if (!el || !n || e.altKey || e.ctrlKey || e.metaKey || state.drag) return;
  e.preventDefault(); board.classList.remove('changing');
  var c = el.dataset.cat; state.sel = c; pos[c].x += n[0]; pos[c].y += n[1]; park(c); paint();
});
keyboard.onchange = function(){
  interact();
  animateSwap();
  SV.retarget(desk, pick, pos, 'keyboard', this.value);
  state.sel = 'keyboard';
  paint();
};
reset.onclick = function(){
  var original = SV.decode(initial).setup;
  animateSwap();
  pick = original.pick; pos = original.pos;
  state.sel = 'mouse'; state.drag = null;
  keyboard.value = pick.keyboard;
  paint();
  keyboard.focus({ preventScroll: true });
};
buttons.forEach(function(button){
  var id = button.dataset.example;
  if (!Object.hasOwn(examples, id) || order.some(function(c){ return !SV.forSale(SV.get(c, examples[id].pick[c])); })) return;
  button.onclick = function(){
    if (button.getAttribute('aria-pressed') === 'true') return;
    interact();
    animateSwap();
    example(id);
    var url = new URL(location.href);
    if (id === 'everyday') url.searchParams.delete('example');
    else url.searchParams.set('example', id);
    history.replaceState(history.state, '', url);
    SV.track('example_' + id);
  };
  button.disabled = false;
});
var requested = new URLSearchParams(location.search).get('example');
var start = Array.from(buttons).find(b => b.dataset.example === requested && !b.disabled);
example(start ? start.dataset.example : 'everyday');
keyboard.disabled = false;
board.removeAttribute('inert');
