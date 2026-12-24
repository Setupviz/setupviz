import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../../src/catalog.js';
import { deskModel } from '../../src/desk-model.js';
import { layout, previewSetup } from '../../src/layout.js';
import { fixLayout } from '../../src/fix-swap.js';
import { standBox } from '../../src/geometry.js';
import { check } from '../../src/fit.js';
import { recommend } from '../../src/recommend.js';
import { decode, encode } from '../../src/share.js';

test('the 40 × 20 preview follows the actual rearrangement, without changing gear', () => {
  const desk = { w: 1016, d: 508 };
  const pick = recommend({}, desk);
  const upgrade = previewSetup(desk,pick,layout(desk,pick),'monitor','msimag321upde14');
  const before = deskModel({ ...upgrade, desk },'in');
  assert.equal(before.warning, "3 won't fit");
  const { pos } = fixLayout(desk,upgrade.pick,3,0,String);
  const solved = { pick: upgrade.pick, pos, desk };
  const after = deskModel(solved,'in');
  assert.equal(after.size, '40 × 20 in');
  assert.equal(after.level, 0);
  assert.equal(after.warning, '');
  for (const [category, piece] of Object.entries(after.pieces)) {
    assert.equal(piece.id, before.pieces[category].id);
    assert.equal(piece.x, pos[category].x);
    assert.equal(piece.y, pos[category].y);
  }
  assert.ok(after.pieces.keyboard.y > before.pieces.keyboard.y);
  assert.ok(after.pieces.pad.x > before.pieces.pad.x);
  assert.deepEqual(deskModel(decode(encode(solved, {})).setup, 'in'), after);
});

test('every catalog item retains its footprint, warnings and exact stand polygon', () => {
  const desk = { w: 1500, d: 700 };
  for (const [category, products] of Object.entries(catalog)) {
    for (const item of products) {
      const setup = { desk, pick: { [category]: item.id }, pos: { [category]: { x: -13.5, y: 23 } } };
      const snapshot = structuredClone(setup);
      const preview = deskModel(setup,'cm');
      assert.equal(preview.size, '150 × 70 cm');
      assert.deepEqual(Object.keys(preview.pieces), [category]);
      const p = preview.pieces[category];
      assert.deepEqual([p.x,p.y,p.w,p.d],[-13.5,23,item.w,item.d],item.id);
      assert.ok(p.h > 0 && Number.isFinite(p.h),item.id);
      assert.equal(p.level,check(setup,String)[category].lvl);
      if (category === 'monitor') {
        const box = standBox(setup.pick,setup.pos);
        assert.deepEqual(p.stand.points,box.shape.map(([u,v]) => [box.x + box.w * u / 100, box.y + box.d * v / 100]));
        assert.equal(p.face, 23 + item.d * item.panelFrontPct / 100);
        assert.ok(p.sag >= 0 && p.sag < p.panelD, item.id);
        assert.equal(Boolean(p.sag), Boolean(item.curveRadius));
        assert.ok(p.h > p.panelH);
      }
      assert.deepEqual(setup, snapshot, 'preview does not edit the plan');
    }
  }
});

test('empty desks, including the allowed size extremes, remain empty in 3D', () => {
  for (const desk of [{ w: 300, d: 2000 }, { w: 4000, d: 200 }]) {
    const model = deskModel({ desk, pick: {}, pos: {} },'cm');
    assert.deepEqual(model.pieces,{});
    assert.equal(model.verdict,'An empty desk.');
    assert.deepEqual(model.desk,desk);
  }
});
