import { matchProduct } from '../search.js';

var tools = document.querySelector('.browse-tools');
var input = document.getElementById('productSearch');
var filter = document.getElementById('productFilter');
var clear = document.getElementById('clearSearch');
var rows = Array.from(document.querySelectorAll('[data-search]'));
var groups = document.querySelectorAll('[data-results]');

function showResults(){
  var matches = matchProduct(input.value);
  var count = 0;
  rows.forEach(function(row){
    row.hidden = !!(filter.value && row.dataset.filter !== filter.value) || !matches(row.dataset.search);
    if (!row.hidden) count++;
  });
  groups.forEach(function(group){
    group.hidden = !group.querySelector('[data-search]:not([hidden])');
  });
  var noun = filter.name === 'category' ? 'product' : 'monitor';
  document.getElementById('resultCount').textContent = count + ' ' + noun + (count === 1 ? '' : 's');
  document.getElementById('emptyResults').hidden = count !== 0;
  clear.hidden = !input.value && !filter.value;
}

// Restore the filtered list on Back and make a specific search linkable.
function restore(){
  var params = new URLSearchParams(location.search);
  input.value = (params.get('q') || '').slice(0, input.maxLength);
  filter.value = params.get(filter.name) || '';
  if (filter.selectedIndex < 0) filter.selectedIndex = 0;
  showResults();
}

function update(){
  showResults();
  var url = new URL(location.href);
  for (var pair of [['q', input.value.trim()], [filter.name, filter.value]]) {
    if (pair[1]) url.searchParams.set(pair[0], pair[1]);
    else url.searchParams.delete(pair[0]);
  }
  history.replaceState(history.state, '', url);
}

input.addEventListener('input', update);
filter.addEventListener('change', update);
clear.addEventListener('click', function(){
  input.value = filter.value = '';
  update();
  input.focus({ preventScroll: true });
});
window.addEventListener('popstate', restore);
restore();
tools.hidden = false;
