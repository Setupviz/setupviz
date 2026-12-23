// Use the picker's measurements and rounding, even when a guide's original
// URL describes a metric desk with a rounded inch size.
import { deskSizes } from '../src/desk-sizes.js';
import { measureText } from '../src/desk.js';

const notes = {
  '40x20': 'a small writing desk',
  '47x24': 'a compact office desk',
  '48x24': 'a compact standing desk',
  '48x30': 'a deeper standing desk',
  '55x28': 'a home office desk',
  '60x24': 'a long, shallow desk',
  '60x30': 'a wide standing desk',
  '63x31': 'a large gaming or standing desk',
  '72x30': 'a large standing or executive desk',
};

export const FIT_DESKS = deskSizes.filter(d => d.slug).map(d => {
  const size = unit => measureText(d.w, unit) + ' × ' + measureText(d.d, unit) + ' ' + unit;
  return { ...d, name: size('in'), metric: size('cm'), note: notes[d.slug] };
});
