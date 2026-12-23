import test from 'node:test';
import assert from 'node:assert/strict';
import { planHash, readPlan } from '../../src/desk-plan.js';
import { validLayout } from '../../src/setup-source.js';
import { editHistory } from '../../src/edit-history.js';
import { fixLayout } from '../../src/fix-swap.js';
import { check } from '../../src/fit.js';
import { matchProduct, productTerms } from '../../src/search.js';
import { get } from '../../src/products.js';

const setup = () => ({
  desk: { w: 1400, d: 700 }, pick: { keyboard: 'tkl' }, pos: { keyboard: { x: 100, y: 200 } }
});

test('undo and redo retain independent copies and ignore unchanged layouts', () => {
  const live = setup(), history = editHistory(live);
  assert.equal(history.undo(), null);
  live.pos.keyboard.y = 80;
  assert.equal(history.record(live), true);
  assert.equal(history.record(live), false);
  live.desk.w = 1200;
  assert.equal(history.record(live), true);
  const beforeResize = history.undo();
  assert.equal(beforeResize.desk.w, 1400);
  assert.equal(beforeResize.pos.keyboard.y, 80);
  assert.equal(history.record(beforeResize), false);
  assert.equal(history.canRedo, true);
  beforeResize.pos.keyboard.y = 500;
  assert.deepEqual(history.undo(), setup());
  assert.equal(history.redo().pos.keyboard.y, 80);
  assert.deepEqual(history.redo(), live);
  history.undo();
  history.record(beforeResize);
  assert.equal(history.redo(), null, 'a new edit replaces the redo branch');
});

test('history retains the last 50 steps even after long sessions', () => {
  const live = setup(), history = editHistory(live);
  for (let i = 1; i <= 120; i++) {
    live.pos.keyboard.x = i;
    history.record(live);
  }
  for (let x = 119; x >= 70; x--) assert.equal(history.undo().pos.keyboard.x, x);
  assert.equal(history.canUndo, false);
});

test('rearrange keeps the gear and offers only a better fit', () => {
  const { desk, pick } = setup();
  pick.mouse = 'da3';
  const fix = fixLayout(desk, pick, 2, 0, String);
  assert.ok(fix);
  assert.deepEqual(Object.keys(fix.pos).sort(), Object.keys(pick).sort());
  assert.ok(Object.values(check({ desk, pick, pos: fix.pos }, String)).every(f => f.lvl === 0));
  assert.equal(fixLayout(desk, pick, fix.bad, fix.tight, String), null);
  assert.equal(fixLayout({ w: 300, d: 200 }, { keyboard: 'tkl' }, 1, 0, String), null);
});

test('catalog search accepts model codes, punctuation and reordered names', () => {
  const kb = productTerms('keyboard', get('keyboard', 'k75'));
  assert.ok(matchProduct('  mini   MX-Mechanical ')(kb));
  assert.ok(matchProduct('920010550')(kb));
  assert.ok(matchProduct('S27 25-qc DELL')(productTerms('monitor', get('monitor', 's2725qc'))));
  assert.ok(matchProduct('desk mat')(productTerms('pad', get('pad', 'mat'))));
  assert.equal(matchProduct('MX keys')(kb), false);
});

test('catalog discovery matches the intended use, connection and keyboard layout', () => {
  const matches = (cat, id, q) => matchProduct(q)(productTerms(cat, get(cat, id)));
  assert.ok(matches('mouse', 'g305', 'gaming wireless mouse'));
  assert.ok(!matches('mouse', 'g305', 'wired mouse'));
  assert.ok(matches('mouse', 'g203', 'wired mouse'));
  assert.ok(!matches('mouse', 'g203', 'wireless mouse'));
  assert.ok(matches('monitor', 'mon34', 'ultrawide'));
  assert.ok(matches('keyboard', 'mx-keys-mini', 'compact work keyboard'));
  assert.ok(matches('keyboard', 'full', 'keyboard with number pad'));
  assert.ok(matches('keyboard', 'wave-keys', 'numeric keypad'));
  assert.ok(!matches('keyboard', 'g515', 'number pad'));
  assert.ok(matches('keyboard', 'g515', 'keyboard without a numpad'));
  assert.ok(!matches('keyboard', 'full', 'no number pad'));
  assert.ok(!matches('keyboard', 'k75', 'mouse'));
});

test('temporary desks only carry valid dimensions, units and answers', () => {
  const trial = { mode: 'trial', w: 1355, d: 730, unit: 'cm', answers: { grip: '', hand: 'small', use: 'work' } };
  assert.deepEqual(readPlan(planHash(trial)), trial);
  const temporary = { ...trial, mode: 'temporary' };
  assert.deepEqual(readPlan(planHash(temporary)), temporary);
  assert.equal(readPlan(planHash(trial) + '&grip=unknown').answers.grip, '');
  assert.equal(readPlan('#parts'), null);
  assert.equal(readPlan('#plan=trial&w=1355&d=730&unit=px'), null);
  assert.equal(readPlan('#plan=trial&w=Infinity&d=730&unit=in'), null);
  assert.equal(readPlan('#plan=trial&w=1&d=730&unit=cm'), null);
  assert.equal(readPlan('#plan=unknown&w=1355&d=730&unit=cm'), null);
});

test('saved positions need valid coordinates but allow real overhangs', () => {
  const saved = setup();
  assert.equal(validLayout(saved.desk, saved), true);
  saved.pos.keyboard.x = -25;
  assert.equal(validLayout(saved.desk, saved), true);
  for (const x of [NaN, Infinity, null, '50', 1e5]) {
    saved.pos.keyboard.x = x;
    assert.equal(validLayout(saved.desk, saved), false);
  }
  delete saved.pos.keyboard;
  assert.equal(validLayout(saved.desk, saved), false);
});
