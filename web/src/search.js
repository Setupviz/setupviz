// Use the same names, model numbers and aliases in the catalog, guides and builder.
// A model number may be on the spec sheet but absent from the display name.
// Use cases are editorial discovery hints, never inputs to the fit score.
const aliases = [
  ['office work', ['mon24','mon27','mon34','s2725qc','s2725qs','u2726der','u3226qer','full','k75','mx-keys-mini','k380s','k120','k650','wave-keys','k860','mkusbc','mknum','mxm3s','mxmaster4','mx-anywhere-3s','lift','m185','m650','studio-mat']],
  ['gaming', ['tkl','k55-rgb-pro','gsv60','hv3m','g515','bwv475','k65pw','azoth','kb65he','kb65he8k','g305','g203','g502-hero','g502xp','da3','deathadder-essential','ec2c','gpx2','vv2p','vv3p','bv3','bv3p35','gpx3superstrike','cloth','clothm','qcks','qckm','qckl','mat','g240','g640','g840','glass','mm300']],
  ['wireless', ['tkl','k75','full','mx-keys-mini','k380s','k650','wave-keys','k860','g515','g305','g502xp','ec2c','gpx2','vv2p','vv3p','mxm3s','mxmaster4','mx-anywhere-3s','lift','m185','m650','bv3p35','gpx3superstrike']],
  ['wired', ['g203','g502-hero','bv3','da3','deathadder-essential','k120','k55-rgb-pro']],
  ['full size', ['full','mknum','mktidnumw','k120','k650','k860','k55-rgb-pro']],
  ['with number pad numeric keypad numpad', ['full','mknum','mktidnumw','k120','k650','k860','k55-rgb-pro','wave-keys']],
  ['ergonomic', ['wave-keys','k860','lift']],
  ['tenkeyless tkl', ['tkl','g515']]
];

export function productTerms(cat, item){
  var extra = aliases.filter(pair => pair[1].includes(item.id)).map(pair => pair[0]);
  if (cat === 'monitor') {
    if (item.diagonalIn === 34) extra.push('ultrawide');
    if (item.curveRadius) extra.push('curved');
    if (/Alienware|MSI|ROG|UltraGear|Odyssey/.test(item.name) || ['se2426hg', 'se2726hg', 'aocq27g3xmn'].includes(item.id)) extra.push('gaming');
  }
  var category = {
    monitor: 'monitors ' + item.diagonalIn + ' inch',
    keyboard: 'keyboards',
    pad: item.kind === 'mat' ? 'cloth desk mats' : item.kind + ' mouse pads',
    mouse: 'mouse mice'
  };
  // Include the traits already shown in the picker. Restrict keyboard terms
  // to positive descriptions so “no number pad” cannot match “number pad”.
  var traits = item.alt && !(cat === 'keyboard' && /\b(no|mouse)\b/.test(item.alt)) ? item.alt.replace(/\{.*?\}/g, '') : '';
  var mouse = cat === 'mouse' ? [(item.grips || []).join(' '), 'grip', (item.hands || []).join(' '), 'hands', item.g && item.g + ' g'].join(' ') : '';
  var compact = cat === 'keyboard' && item.w <= 320 ? 'compact' : '';
  return [item.name, item.brand, item.model, category[cat], traits, mouse, compact, ...extra].filter(Boolean).join(' ');
}

function simplify(text){
  return text.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '');
}

// Ignore punctuation and spacing in model numbers, and allow words in any order.
export function matchProduct(query){
  var text = simplify(query);
  var withoutPad = /\b(?:without|no) (?:a )?(?:num(?:ber)? ?pad|numeric keypad)\b/;
  var excludePad = withoutPad.test(text);
  var terms = text.replace(withoutPad, '').split(/\s+/).map(function(s){ return s.replace(/[^a-z0-9]/g, ''); }).filter(Boolean);
  return function(text){
    var key = simplify(text).replace(/[^a-z0-9]/g, '');
    if (excludePad && (!key.includes('keyboards') || key.includes('numpad'))) return false;
    return terms.every(function(term){ return key.includes(term); });
  };
}
