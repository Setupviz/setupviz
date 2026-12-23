// The three optional questions (grip, hand and use) run this one script, inlined into each page.
// An answer is saved as 'sv-' plus its radio group's name.
import { readStored, writeStored, removeStored } from '../storage.js';
import { planHash, readPlan } from '../desk-plan.js';

var radios = document.querySelectorAll('input[type="radio"]');
var name = radios[0].name, key = 'sv-' + name;
var plan = readPlan(location.hash);
function updatePlan(){
  var hash = planHash(plan);
  document.querySelectorAll('footer a.btn').forEach(function(link){ link.setAttribute('href', link.pathname + hash); });
  history.replaceState(null, '', hash);
}
function answer(value){
  if (plan) { plan.answers[name] = value; updatePlan(); }
  else if (value) writeStored(key, value);
  else removeStored(key);
}
if (plan) updatePlan();
document.getElementById('skip').onclick = function(){ answer(''); };
var saved = plan ? plan.answers[name] : readStored(key);
radios.forEach(function(input){
  input.checked = input.value === saved;
  input.addEventListener('change', function(){ answer(input.value); });
});
