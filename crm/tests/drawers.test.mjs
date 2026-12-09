// The drawer slot's width rules (crm/site/drawers.mjs; patch Y, Dinis Cruz 8 Dec 2026 23:51 UTC "push").
import test from 'node:test';
import assert from 'node:assert/strict';
import * as DR from '../site/drawers.mjs';

test('drawers: push from 1100 px, over the page 641 to 1099 px, a sheet up to 640 px; opens at 420 px', () => {
  assert.deepEqual([1440, 1100, 1099, 641, 640, 390].map(DR.mode), ['push', 'push', 'overlay', 'overlay', 'sheet', 'sheet']);
  assert.equal(DR.widthFor(1440), 420);
  assert.equal(DR.widthFor(900), 420);
  assert.equal(DR.widthFor(641), 384); // 60% of the window
  assert.equal(DR.widthFor(640), 640); // a sheet
  assert.equal(DR.widthFor(390, 500), 390); // a kept width does not apply to the sheet
});
test('drawers: a kept width wins, held between 320 px and 60% of the window; when pushing, the page keeps 680 px', () => {
  assert.equal(DR.widthFor(1440, 700), 700);
  assert.equal(DR.widthFor(1440, 2000), 760); // 1440 - 680
  assert.equal(DR.widthFor(1100, 600), 420); // 1100 - 680
  assert.equal(DR.widthFor(1000, 2000), 600); // over the page: 60%
  assert.equal(DR.widthFor(1440, 100), 320);
  assert.equal(DR.widthFor(1440, 'junk'), 420);
});
test('drawers: grip keys: Left widens, Right narrows by 20 px; Home and End are the limits; other keys do nothing', () => {
  assert.equal(DR.keyWidth('ArrowLeft', 420, 1440), 440);
  assert.equal(DR.keyWidth('ArrowRight', 420, 1440), 400);
  assert.equal(DR.keyWidth('ArrowRight', 330, 1440), 320);
  assert.equal(DR.keyWidth('ArrowLeft', 750, 1440), 760);
  assert.equal(DR.keyWidth('Home', 500, 1440), 320);
  assert.equal(DR.keyWidth('End', 500, 1440), 760);
  assert.equal(DR.keyWidth('a', 500, 1440), null);
});
test('drawers: the width is kept per drawer; a store that throws keeps nothing and breaks nothing', () => {
  const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  DR.keepWidth(store, 'ask', 500); DR.keepWidth(store, 'feedback', 360);
  assert.equal(DR.savedWidth(store, 'ask'), 500); assert.equal(DR.savedWidth(store, 'feedback'), 360);
  const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.doesNotThrow(() => DR.keepWidth(bad, 'ask', 500)); assert.equal(DR.savedWidth(bad, 'ask'), null);
});
