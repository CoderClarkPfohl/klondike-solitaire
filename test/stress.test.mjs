// Plays at random, far less politely than a person, and after every round compares the screen with the game.
// ROUNDS=100 SEEDS=1,2,3 npm test plays for longer
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { close, fingers, phone, wait } from './phone.mjs';
after(close);

function check() {                                               // runs in the page: everything that is out of step
  const bad = [], { G, V, T, L, live } = __t;
  if (__t.busy) bad.push('still busy'); if (__t.D()) bad.push('a card is still in the hand'); if (new Set(G.piles.flat()).size !== 52) bad.push('a card is missing');
  G.piles.forEach((q, p) => q.forEach(c => {
    const v = V[c], t = T[c], s = v.el.style, m = new DOMMatrixReadOnly(getComputedStyle(v.el).transform);
    if (v.an || v.gh || v.ga) bad.push(`${c} is still moving`); if (t.p !== p) bad.push(`${c} thinks it is in pile ${t.p}`);
    if (Math.abs(v.x - t.x) + Math.abs(v.y - t.y) > .01 || v.r || v.s !== 1 || Math.abs(m.m41 - t.x) + Math.abs(m.m42 - t.y) > .05 || Math.abs(m.a - 1) > .001) bad.push(`${c} is in the wrong place`);
    if (+s.zIndex !== t.z) bad.push(`${c} is in the wrong layer`); if ((s.visibility === 'hidden') !== t.hide) bad.push(`${c} should be ${t.hide ? 'hidden' : 'seen'}`); if (!t.hide && v.up !== t.up) bad.push(`${c} shows the wrong side`);
  }));
  const m = new DOMMatrixReadOnly(getComputedStyle(live).transform), deck = G.piles[0].length > 0;
  if ((live.style.visibility !== 'hidden') !== deck) bad.push(`the moving deck should be ${deck ? 'seen' : 'hidden'}`); if (deck && Math.abs(m.m41 - L.px[0]) + Math.abs(m.m42 - L.py[0]) > .05) bad.push('the moving deck is in the wrong place');
  if ([...document.querySelectorAll('canvas.c')].some(c => !c.id && c.style.visibility !== 'hidden')) bad.push('a spare card back was left on the table');
  if (JSON.stringify(__t.unpack(JSON.parse(JSON.stringify(__t.pack(G))))?.piles) !== JSON.stringify(G.piles)) bad.push('the saved game differs');
  return bad.slice(0, 6);
}

for (const seed of (process.env.SEEDS || '1,2').split(',').map(Number)) test(`random play, seed ${seed}`, { timeout: 600000 }, async () => {
  let n = seed * 7919; const random = k => { n = n * 48271 % 2147483647; return n % k; }, pick = list => list[random(list.length)];
  const page = await phone({ saved: { prefs: { draw: seed % 2 ? 1 : 3 } } }), { touch, tap, drag } = await fingers(page), click = id => page.evaluate(id => document.getElementById(id).click(), id);
  const somewhere = () => [random(390), random(760)], card = faceUp => page.evaluate(([r, up]) => { const c = __t.V.filter(v => !v.hid && (v.up || !up)), v = c[r % c.length] || { x: 0, y: 0 }; return [v.x + 5 + r % 38, v.y + 6 + r % 14]; }, [random(1e6), faceUp]);
  const legal = () => page.evaluate(r => {
    const { G, T, L } = __t, all = [];
    for (let p = 1; p < 13; p++) { const q = G.piles[p]; for (let i = p >= 6 ? G.dn[p - 6] : q.length - 1; i >= 0 && i < q.length; i++) for (let t = 2; t < 13; t++) if (t !== p && __t.fits(G, q[i], t, q.length - i)) { const u = G.piles[t], d = t >= 6 && u.length ? T[u.at(-1)] : { x: L.px[t], y: L.py[t] }; all.push([[T[q[i]].x + 20, T[q[i]].y + 9], [d.x + 22, d.y + 34]]); } }
    return all[r % all.length];
  }, random(1e6));
  const acts = {
    tapCard: async () => tap(await card(false)), tapAnywhere: () => tap(somewhere()), dragAnywhere: async () => drag(await card(true), somewhere(), 2 + random(12)),
    move: async () => { const m = await legal(); if (m) await drag(...m, 3 + random(6)); },
    dropMidway: async () => { await touch('touchStart', await card(true)); await touch('touchMove', somewhere()); await touch('touchCancel'); },
    stock: async () => { const at = await page.evaluate(() => [__t.L.px[0] + 20, __t.L.py[0] + 30]); for (let i = random(6) + 1; i--;) { await tap(at); await wait(random(90)); } },
    undo: async () => { for (let i = random(5) + 1; i--;) await click('bUndo'); }, redo: () => page.keyboard.press('Control+Shift+z'), hint: async () => { await click('bHint'); await wait(random(200)); },
    finish: () => page.evaluate(() => { const b = document.getElementById('bFinish'); if (!b.hidden) b.click(); }), rest: () => page.evaluate(() => __t.doze()),
    keys: async () => { for (let i = 0; i < 6; i++) await page.keyboard.press(pick(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape'])); },
    turnPhone: async () => { await page.setViewportSize(random(2) ? { width: 360 + random(60), height: 600 + random(200) } : { width: 800, height: 380 }); await wait(60); await page.setViewportSize({ width: 390, height: 760 }); },
    sheet: async () => { await click('bNew'); await wait(random(120)); await page.keyboard.press('Escape'); },
    calendar: async () => { await page.evaluate(() => __t.openCal()); await wait(random(200)); if (random(3)) await page.keyboard.press('Escape'); else await page.evaluate(() => { if (document.getElementById('dCal').open) document.getElementById('bPlay').click(); }); }
  };
  const often = [...Object.keys(acts), 'tapCard', 'tapCard', 'stock', 'stock', 'dragAnywhere', 'move', 'move', 'move', 'move'];
  for (let round = 1; round <= (+process.env.ROUNDS || 12); round++) {
    const done = []; for (let i = 4 + random(10); i--;) { const act = pick(often); done.push(act); await acts[act](); if (!random(3)) await wait(random(250)); }
    await wait(1500); await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); await wait(100);
    if (await page.evaluate(() => __t.G.won)) { await page.evaluate(() => __t.begin(77, __t.prefs.draw)); await wait(1600); continue; }
    assert.deepEqual(await page.evaluate(check), [], `round ${round}: ${done.join(', ')}`);
  }
  assert.deepEqual(page.errors, []);
});
