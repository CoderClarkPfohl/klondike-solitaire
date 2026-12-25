// The rules and the solver, without a browser
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const R = new Function(`'use strict'; ${read('../src/rules.js')}
  return { gathered, layOut, op, unstep, fits, collect, finishStep, canFinish, upCount, pack, unpack, makeSolver, last, rank, red };`)();
const grades = JSON.parse(read('../src/grades.json'));
const grade = (deal, draw) => Buffer.from(grades[draw], 'base64')[deal - 1 >> 2] >> (deal - 1 & 3) * 2 & 3;
const table = g => JSON.stringify([g.piles, g.dn]);

test('every win the solver finds is made of legal moves', () => {
  const solve = R.makeSolver();
  for (const draw of [1, 3]) for (let deal = 1; deal <= 200; deal++) {
    const g = R.layOut(R.gathered(deal, draw)), found = solve(g, 60000, 1500), about = `deal ${deal}, draw ${draw}`;
    if (!found.path) { if (found.dead) assert.equal(grade(deal, draw), 0, `${about} cannot be won but is graded as if it can`); continue; }
    for (const step of found.path) {
      const [stock, waste] = g.piles;
      for (let turns = 0; stock.includes(step.c) || (waste.includes(step.c) && R.last(waste) !== step.c); turns++) {
        assert.ok(turns < 60, `${about}: card ${step.c} never comes up`);
        if (stock.length) R.op(g, 0, 1, Math.min(draw, stock.length)); else R.op(g, 1, 0, waste.length);
      }
      const from = g.piles.findIndex(q => q.includes(step.c)), i = g.piles[from].indexOf(step.c), n = g.piles[from].length - i;
      assert.ok(n === step.n && R.fits(g, step.c, step.p, n) && (from < 6 || i >= g.dn[from - 6]), `${about}: illegal move of card ${step.c}`);
      R.op(g, from, step.p, n);
    }
    if (R.upCount(g) < 52) { assert.ok(R.canFinish(g), `${about}: the line stops short`); while (R.finishStep(g)); }
    assert.equal(R.upCount(g), 52, about);
  }
});

test('any run of moves can be undone, saved and loaded', () => {
  for (let deal = 1; deal <= 150; deal++) for (const draw of [1, 3]) {
    const g = R.layOut(R.gathered(deal, draw)), start = table(g), about = `deal ${deal}, draw ${draw}`; let seed = deal * 7 + draw;
    const random = n => { seed = seed * 16807 % 2147483647; return seed % n; };
    for (let step = 0; step < 200 && R.upCount(g) < 52; step++) {
      const moves = [];
      for (let p = 1; p < 13; p++) {
        const q = g.piles[p];
        for (let i = Math.max(0, p >= 6 ? g.dn[p - 6] : q.length - 1); i < q.length; i++) for (let t = 2; t < 13; t++) if (t !== p && R.fits(g, q[i], t, q.length - i)) moves.push([p, t, q.length - i]);
      }
      const [stock, waste] = g.piles; let code;
      if (moves.length && random(3)) code = R.op(g, ...moves[random(moves.length)]);
      else if (stock.length) code = R.op(g, 0, 1, Math.min(draw, stock.length));
      else if (waste.length) code = R.op(g, 1, 0, waste.length);
      else break;
      if (random(2)) code += R.collect(g);
      g.log.push(code);
      assert.equal(new Set(g.piles.flat()).size, 52, `${about}: a card is missing`);
      for (let c = 0; c < 7; c++) {
        const q = g.piles[6 + c]; assert.ok(!q.length || g.dn[c] < q.length, `${about}: column ${c + 1} ends face down`);
        for (let i = g.dn[c] + 1; i < q.length; i++) assert.ok(R.rank(q[i - 1]) === R.rank(q[i]) + 1 && R.red(q[i - 1]) !== R.red(q[i]), `${about}: column ${c + 1} is out of order`);
      }
    }
    if (R.upCount(g) < 52) assert.equal(table(R.unpack(JSON.parse(JSON.stringify(R.pack(g))))), table(g), `${about}: the saved game differs`);
    while (g.log.length) R.unstep(g, g.log.pop());
    assert.equal(table(g), start, `${about}: undo does not lead back to the start`);
  }
});

test('a damaged save is refused', () => {
  for (const bad of [null, {}, { deal: 5, draw: 2, log: '' }, { deal: 5, draw: 1, log: '0110.zz11' }, { deal: 5, draw: 1, log: '6711' }]) assert.equal(R.unpack(bad), null);
});
