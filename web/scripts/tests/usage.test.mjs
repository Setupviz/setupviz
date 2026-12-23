// "% of the desk used" counts only what is on the desk and never passes 100%.
import test from 'node:test';
import assert from 'node:assert/strict';
import { usedArea, usedPercent } from '../../src/usage.js';
import { layout } from '../../src/layout.js';
import { recommend } from '../../src/recommend.js';
import { check } from '../../src/fit.js';

const percent = (setup) => usedPercent(usedArea(setup), setup.desk.w * setup.desk.d);

test('pieces hanging off a small desk do not push the figure over 100%', () => {
  const desk = { w: 366, d: 521 };
  const pick = { monitor: 'msimegx', keyboard: 'epf75', pad: 'zgsrseorange', mouse: 'mxm3s' };
  const setup = { desk, pick, pos: layout(desk, pick) };
  const n = percent(setup);
  assert.ok(n >= 0 && n <= 100, 'got ' + n + '%');
});

test('a piece entirely off the desk uses none of it', () => {
  const desk = { w: 1400, d: 700 };
  const pick = { keyboard: 'tkl' };
  assert.equal(percent({ desk, pick, pos: { keyboard: { x: 2000, y: 100 } } }), 0);
});

test('the default setup on a 1400 x 700 desk keeps its figure', () => {
  const desk = { w: 1400, d: 700 }, answers = { grip: '', hand: '', use: '' };
  const pick = recommend(answers, desk);
  assert.equal(percent({ desk, pick, pos: layout(desk, pick) }), 41);
});

test('only the part of the mouse outside its pad adds to the area, clipped at the desk edge', () => {
  const desk = { w: 450, d: 400 };
  const pick = { pad: 'qckm', mouse: 'da3' };
  const pos = { pad: { x: 0, y: 0 }, mouse: { x: 20, y: 20 } };
  const pad = 320 * 270;
  assert.equal(usedArea({ desk, pick, pos }), pad);
  pos.mouse.x = 300;
  assert.equal(usedArea({ desk, pick, pos }), pad + (68 - 20) * 128);
  pos.mouse.x = 430;
  assert.equal(usedArea({ desk, pick, pos }), pad + 20 * 128);
});

test('the same patch of desk is counted once even under all four pieces', () => {
  const desk = { w: 1400, d: 700 };
  const pick = { monitor: 'mon27', keyboard: 'tkl', pad: 'mat', mouse: 'da3' };
  const pos = { monitor: { x: 350, y: 80 }, keyboard: { x: 500, y: 120 }, pad: { x: 200, y: 60 }, mouse: { x: 610, y: 125 } };
  assert.equal(usedArea({ desk, pick, pos }), 900 * 400);
  pos.mouse.x = 1200;
  assert.equal(usedArea({ desk, pick, pos }), 900 * 400 + 68 * 128);
  assert.equal(check({ desk, pick, pos }, String).pad.lvl, 1, 'the stand still touches the mat');
  delete pick.monitor;
  assert.equal(check({ desk, pick, pos }, String).pad.msg, 'holds the keyboard');
});
