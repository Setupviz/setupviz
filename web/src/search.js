// Use the same names, model numbers and aliases in the catalog, guides and builder.
// A model number may be on the spec sheet but absent from the display name.
export function productTerms(cat, item){
  var category = {
    monitor: 'monitors ' + item.diagonalIn + ' inch',
    keyboard: 'keyboards',
    pad: item.kind === 'mat' ? 'cloth desk mats' : item.kind + ' mouse pads',
    mouse: 'mouse mice'
  };
  return [item.name, item.brand, item.model, category[cat]].filter(Boolean).join(' ');
}

function simplify(text){
  return text.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '');
}

// Ignore punctuation and spacing in model numbers, and allow words in any order.
export function matchProduct(query){
  var terms = simplify(query).split(/\s+/).map(function(s){ return s.replace(/[^a-z0-9]/g, ''); }).filter(Boolean);
  return function(text){
    var key = simplify(text).replace(/[^a-z0-9]/g, '');
    return terms.every(function(term){ return key.includes(term); });
  };
}
