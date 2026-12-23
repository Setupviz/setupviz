// The desk-size page.
// Inline the small measurement helpers with the form so it has no network dependency.
import { savedDesk, measureText, deskRangeMessage, deskFallbackNotice, deskField, deskOk } from '../desk.js';
import { readStored, writeStored, savedUnit } from '../storage.js';
import { readAnswers } from '../answers.js';
import { planHash, readPlan } from '../desk-plan.js';
import { deskSizes } from '../desk-sizes.js';

var saved = savedDesk(readStored('sv-desk'));
var plan = readPlan(location.hash);
var mine = { unit: savedUnit(), w: saved.desk.w, d: saved.desk.d, fallback: saved.fallback,
  answers: readAnswers(function(key){ return readStored('sv-' + key); }) };
if (plan && plan.mode === 'temporary') mine = plan;
var trial = plan && plan.mode === 'trial' ? plan : null;
var state = trial || mine;
var $ = function(id){ return document.getElementById(id); };
function measure(mm){ return measureText(mm, state.unit); }
function clearField(id){
  var input = $(id);
  input.setAttribute('aria-invalid', 'false');
  input.removeAttribute('aria-describedby');
  $(id + 'Err').textContent = '';
}
function showField(id, message){
  $(id).setAttribute('aria-invalid', 'true');
  $(id).setAttribute('aria-describedby', id + 'Err');
  $(id + 'Err').textContent = message;
}
function updateLinks(){
  var hash = state.mode ? planHash(state) : '';
  document.querySelectorAll('[data-next]').forEach(function(link){ link.setAttribute('href', link.pathname + hash); });
  if (location.hash !== hash && (hash || location.hash.startsWith('#plan='))) {
    history.replaceState(null, '', location.pathname + location.search + hash);
  }
}
function render(){
  var depth = state.d > 0 && isFinite(state.d) ? state.d : 1;
  var ratio = isFinite(state.w) ? Math.max(1.2, Math.min(3.2, state.w / depth)) : 2;
  document.querySelector('.diagram').style.aspectRatio = ratio + ' / 1';
  if ($('w').getAttribute('aria-invalid') !== 'true') $('w').value = measure(state.w);
  else showField('w', deskRangeMessage('w', state.unit));
  if ($('d').getAttribute('aria-invalid') !== 'true') $('d').value = measure(state.d);
  else showField('d', deskRangeMessage('d', state.unit));
  $('wLabel').textContent = 'width ' + measure(state.w) + ' ' + state.unit;
  $('dLabel').textContent = 'depth ' + measure(state.d) + ' ' + state.unit;
  var note = $('deskFallback');
  note.textContent = deskFallbackNotice;
  note.hidden = !state.fallback;
  $('measureTip').hidden = state === trial;
  $('trialNote').hidden = state !== trial;
  document.querySelectorAll('[data-which]').forEach(function(b){
    b.setAttribute('aria-pressed', (b.dataset.which === 'buy') === (state === trial));
  });
  document.querySelectorAll('#units button').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.unit === state.unit); });
  var guide = '';
  deskSizes.forEach(function(p, i){
    var b = $('presets').children[i];
    b.textContent = measure(p.w) + ' × ' + measure(p.d);
    var selected = !state.fallback && Math.abs(p.w - state.w) < .001 && Math.abs(p.d - state.d) < .001;
    b.setAttribute('aria-pressed', selected);
    if (selected && p.slug) guide = p.slug;
  });
  $('sizeGuide').href = guide ? '/fit/' + guide + '-desk' : '/fit';
  $('sizeGuide').textContent = guide ? 'See fit guide' : 'Browse fit guides';
  updateLinks();
}
function save(){
  if (state.mode) return;
  var unitSaved = writeStored('sv-unit', state.unit);
  if (!state.fallback && (!unitSaved || !writeStored('sv-desk', JSON.stringify({ w: state.w, d: state.d })))) {
    state.mode = 'temporary';
  }
}
function commit(id){
  if ($(id).value === measure(state[id]) && !state.fallback) {
    clearField(id);
    return true;
  }
  var field = deskField($(id).value, state.unit, id);
  if (!field.ok) {
    showField(id, field.message);
    return false;
  }
  clearField(id);
  state[id] = field.mm;
  state.fallback = false;
  return true;
}
function continueWithDesk(e){
  var first = null;
  ['w', 'd'].forEach(function(id){
    if ($(id).value !== measure(state[id]) && !commit(id) && !first) first = $(id);
  });
  if (first) {
    e.preventDefault();
    first.focus();
    return;
  }
  if (state.fallback || !deskOk(state)) {
    e.preventDefault();
    showField('w', deskRangeMessage('w', state.unit));
    showField('d', deskRangeMessage('d', state.unit));
    $('w').focus();
    return;
  }
  save(); updateLinks();
}
deskSizes.forEach(function(p){
  var b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
  b.onclick = function(){
    clearField('w'); clearField('d');
    state.w = p.w; state.d = p.d; state.fallback = false;
    save(); render();
  };
  $('presets').insertBefore(b, $('sizeGuide'));
});
document.querySelectorAll('[data-next]').forEach(function(link){ link.addEventListener('click', continueWithDesk); });
document.querySelectorAll('#units button').forEach(function(b){
  b.onclick = function(){
    if (state.unit === b.dataset.unit) return;
    clearField('w'); clearField('d');
    state.unit = b.dataset.unit;
    save(); render();
  };
});
document.querySelectorAll('[data-which]').forEach(function(b){
  b.onclick = function(){
    if (b.getAttribute('aria-pressed') === 'true') return;
    if (!trial) trial = { mode: 'trial', unit: mine.unit, w: mine.w, d: mine.d, answers: mine.answers };
    state = b.dataset.which === 'buy' ? trial : mine;
    clearField('w'); clearField('d');
    render();
  };
});
['w', 'd'].forEach(function(id){
  var input = $(id);
  input.addEventListener('input', function(){
    if (input.getAttribute('aria-invalid') === 'true' && deskField(input.value, state.unit, id).ok) clearField(id);
  });
  input.addEventListener('change', function(){
    if (commit(id)) { save(); render(); }
  });
  input.addEventListener('keydown', function(e){
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!commit(id)) return;
    save(); render();
    if (id === 'w') $('d').select();
    else document.querySelector('[data-next].btn-primary').focus();
  });
});
render();
$('w').disabled = $('d').disabled = false;
