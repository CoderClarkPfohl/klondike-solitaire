// Whole games on a phone screen
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { close, fingers, phone, record, wait } from './phone.mjs';
after(close);

test('a game can be played and won with one finger', { timeout: 120000 }, async () => {
  const page = await phone(), { tap, drag } = await fingers(page);
  await page.evaluate(() => __t.begin(5, 1)); await wait(1500);
  const nextStep = async () => {                                 // runs in the page: the solver's next move, as places to touch
    const { G, T, L } = __t;
    while (!G.won && !__t.canFinish(G)) {
      window.line ??= (await __t.ask(G, 150000, 1500)).path; if (!line) return { stuck: true };
      const m = line[0]; if (!m) { line = null; continue; }
      const from = G.piles.findIndex(q => q.includes(m.c)), q = G.piles[from], to = G.piles[m.p];
      if (from === m.p) { line.shift(); continue; }
      if (from === 0 || (from === 1 && q.at(-1) !== m.c)) return { tap: [L.px[0] + 20, L.py[0] + 30] };
      if (!__t.fits(G, m.c, m.p, q.length - q.indexOf(m.c))) { line = null; continue; }
      const end = to.length && m.p >= 6 ? T[to.at(-1)] : { x: L.px[m.p], y: L.py[m.p] };
      return { drag: [[T[m.c].x + 20, T[m.c].y + 10], [end.x + 20, end.y + 30]], moves: G.log.length };
    }
    return { done: true };
  };
  const moves = () => page.evaluate(() => __t.G.log.length); let step;
  for (let i = 0; i < 400 && !(step = await page.evaluate(nextStep)).done; i++) {
    assert.ok(!step.stuck, 'the solver lost its way'); const before = await moves();
    if (step.tap) await tap(step.tap); else await drag(...step.drag);
    await wait(step.tap ? 60 : 120); assert.equal(await moves(), before + 1, `a ${step.tap ? 'tap' : 'drag'} had no effect`);
  }
  assert.ok(step.done, 'the game did not end');
  if (!await page.evaluate(() => __t.G.won)) { await page.waitForSelector('#bFinish:not([hidden])'); const b = await page.locator('#bFinish').boundingBox(); await tap([b.x + b.width / 2, b.y + b.height / 2]); }
  await page.waitForFunction(() => document.getElementById('dWon').open, null, { timeout: 15000 });
  assert.match(await page.locator('#rWon').innerText(), /Moonlit sleigh beaten\s+1 of 50 decks beaten/);
  assert.deepEqual(await page.evaluate(() => [__t.stats()[1].p, __t.stats()[1].w]), [1, 1]);
  assert.deepEqual(page.errors, []);
});

test('a game saved by the first version still loads', async () => {
  const page = await phone({ saved: {
    prefs: { draw: 1, level: 1, top: false }, prefsAt: 5, save: { deal: 5, draw: 1, log: 'a3116310.9811.0110.0110', t: 84000, day: '', at: 1000 },
    base: { 1: record(4, 2), 3: record(), day: '2026-12-24', run: 1, synced: false }, queue: []
  } });
  assert.deepEqual(await page.evaluate(() => [__t.G.deal, __t.G.log.length, __t.stats()[1].p, Object.keys(__t.stats().beat)]), [5, 4, 4, ['20811']]);
  assert.deepEqual(page.errors, []);
});

test('the snow and the deck rest when nobody is playing', async () => {
  const page = await phone(), { tap } = await fingers(page), falling = () => page.evaluate(() => __t.flakes.filter(f => !f.down).length);
  const deckMoves = async () => { const look = () => page.evaluate(() => __t.live.toDataURL()), a = await look(); await wait(400); return a !== await look(); };
  await wait(1200); assert.ok(await deckMoves(), 'the deck should be moving'); assert.ok(await falling() > 10);
  await page.evaluate(() => { __t.doze(); for (const f of document.querySelectorAll('#snow i')) for (const a of f.getAnimations()) a.finish(); }); await wait(200);
  assert.ok(!await deckMoves(), 'the deck should be still'); assert.equal(await falling(), 0); assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await tap([195, 420]); assert.ok(await deckMoves(), 'a touch should wake the deck'); assert.ok(await falling() > 10);
});
