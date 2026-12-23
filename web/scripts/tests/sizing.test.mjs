import test from 'node:test';
import assert from 'node:assert/strict';
import { get, forSale } from '../../src/products.js';
import { guideResult, parseSpace, sizeExample, valueIn, mousePairs } from '../../src/sizing.js';
import { sizeDrawing } from '../../src/size-drawing.js';

const pads = ['qcks','qckm','qckl'].map(id => get('pad', id));
const boards = ['k120','k380s','epf75'].map(id => get('keyboard', id));

test('measurement fields allow decimal commas and reject junk, exponents and extremes', () => {
  assert.equal(parseSpace(' 32,0 ', 'cm'), 320);
  assert.ok(Math.abs(parseSpace('14', 'in') - 355.6) < 1e-7);
  assert.equal(valueIn(parseSpace('14', 'in'), 'cm'), 35.56);
  assert.equal(parseSpace('300.5', 'cm'), 3005);
  for (const value of ['-1', '0', '0.00', '', 'abc', '3..1', '300 in', '1,2.3', '1e3', 'Infinity', '501']) {
    assert.equal(parseSpace(value, 'cm'), null, value);
  }
});

test('a pad must fit on both axes, including exact and just-below boundaries', () => {
  for (const [w, d, ids] of [[250,210,['qcks']], [320,270,['qckm','qcks']], [450,400,['qckl','qckm','qcks']],
    [249.99,500,[]], [500,209.99,[]], [319.99,270,['qcks']], [450,269.99,['qcks']], [450,399.99,['qckm','qcks']]]) {
    const vars = { mm: [w,d], unit: 'cm' };
    const result = guideResult('pad', pads, vars);
    assert.deepEqual(result.matches.map(p => p.id), ids);
    assert.doesNotMatch(sizeDrawing('pad', result, vars), /NaN|Infinity|undefined/);
    if (!ids.length) assert.ok(result.notes.every(t => t.startsWith('Needs ')));
  }
  const example = guideResult('pad', pads, sizeExample('pad'));
  assert.equal(example.matches[0].id, 'qckm');
  assert.match(example.notes[1], /1.4 in spare across and 1.37 in/);
});

test('keyboard recommendations leave the entire requested mouse width', () => {
  for (const [span, mouse, id] of [[660.4,355.6,'k380s'], [710,355,'epf75'], [800,350,'k120'],
    [799.999,350,'epf75'], [672.7,350,'epf75'], [628.9,350,null]]) {
    const vars = { mm: [span,mouse], unit: 'cm' };
    const result = guideResult('keyboard', boards, vars);
    assert.equal(result.matches[0]?.id || null, id);
    assert.ok(result.matches.every(p => p.w + mouse <= span + 1e-7));
    assert.doesNotMatch(sizeDrawing('keyboard', result, vars), /NaN|Infinity|undefined/);
  }
});

test('mouse guide offers two distinct, active matches for every size and use', () => {
  for (const hand of ['small','medium','large']) for (const use of ['work','gaming']) {
    const pair = mousePairs[hand][use];
    const products = pair.map(id => get('mouse', id));
    assert.equal(new Set(pair).size, 2);
    assert.ok(products.every(p => forSale(p) && (!p.checkAvailability || p.checkAvailability === 'offers') && p.hands.includes(hand)));
    assert.ok(!products[0].checkAvailability, 'Lead with a standard offer');
    const vars = { hand, use };
    const result = guideResult('mouse', products, vars);
    assert.deepEqual(result.matches.map(p => p.id), pair);
    const svg = sizeDrawing('mouse', result, vars);
    for (const p of products) assert.ok(svg.includes(p.d + ' mm'));
  }
});
