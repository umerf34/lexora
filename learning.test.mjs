import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  load,
  parse,
  review,
  status,
  fresh,
  dueWords,
  record,
} from './learning.js';
import { catalog, search } from './catalog.js';
import { modes, candidates, question } from './questions.js';
const rows = JSON.parse(
  fs.readFileSync(new URL('./data.json', import.meta.url)),
);
const { sets, map } = catalog(rows);
test('unchanged word keys, optional fields, category coverage', () => {
  assert.equal(map.size, 12809);
  assert.ok(sets.every((s) => s.length > 0));
  assert.equal(search(rows, 'prudent')[0].id, '#prudent');
  assert.equal(
    search(rows, 'reckless').some((o) => o.w === 'prudent'),
    true,
  );
  assert.throws(() => catalog([rows[0], rows[0]]));
  assert.throws(() => catalog([{ w: 'missing' }]));
});
test('spaced recall, early practice and lapses', () => {
  let t = {};
  review(t, 4, '2026-12-01');
  assert.equal(t.due, '2026-12-02');
  review(t, 4, '2026-12-02');
  assert.equal(t.due, '2026-12-08');
  review(t, 5, '2026-12-04');
  assert.equal(t.due, '2026-12-08');
  assert.equal(status(t, '2026-12-04'), 'Familiar');
  review(t, 4, '2026-12-08');
  assert.equal(t.due, '2026-12-23');
  review(t, 5, '2026-12-23');
  assert.equal(status(t, '2026-12-24'), 'Mastered');
  review(t, 2, '2026-12-25');
  assert.equal(status(t, '2026-12-25'), 'Due');
  assert.equal(t.reviews.length, 6);
});
test('legacy migration and data backup', () => {
  let p = fresh();
  delete p.version;
  p.lists = [{ name: 'Reading', ids: ['prudent'] }];
  p.words['#prudent'] = { learn: '2025-01-01', n: 4, bm: true };
  let original = JSON.stringify(p);
  let next = load({ getItem: (k) => (k === 'lexora' ? original : null) });
  assert.equal(next.words['#prudent'].bm, true);
  assert.deepEqual(parse(JSON.stringify(next)), next);
  assert.throws(() => parse('{"version":1}'));
  assert.equal(next.lists[0].ids[0], 'prudent');
});
test('learning logged once and difficult words prioritised', () => {
  let p = fresh();
  for (const q of [4, 5]) record(p, rows[0], q, 'practice', '2025-01-01');
  assert.equal(p.logs['2025-01-01'].learn, 1);
  record(p, rows[1], 2, 'practice', '2025-01-02');
  assert.equal(dueWords(rows, p, '2025-01-02')[0], rows[1]);
});
test('each activity supplies distinct choices and an explanation', () => {
  let groups = Object.groupBy(rows, (o) => o.p),
    by = (w) => map.get(w);
  for (let [, , j] of modes) {
    let a = candidates(rows, j, by);
    assert.ok(a.length >= 5);
    for (const o of a.slice(0, 100)) {
      let z = question(o, j, groups, rows, by);
      assert.equal(new Set(z.answers).size, 4, o.w);
      assert.ok(z.answers[z.correct] && z.notes.every(Boolean));
    }
  }
});
