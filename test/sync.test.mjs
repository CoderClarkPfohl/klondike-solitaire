// On claude.ai a game follows its player between devices. Here a stand-in plays the part of the page's private store
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { close, phone, record, wait } from './phone.mjs';
after(close);

const store = ({ doc = null, delay = 150, refuse = '', missing = false, cachedFirst = false } = {}) => `(() => {
  const db = window.db = { doc: ${JSON.stringify(doc)}, writes: 0 }, copy = v => JSON.parse(JSON.stringify(v));
  const answer = fromCache => ({ exists: !!db.doc && !fromCache, data: () => db.doc && !fromCache ? copy(db.doc) : undefined, metadata: { fromCache } });
  const ref = {
    get: async () => answer(false),
    set: async d => { if (${JSON.stringify(refuse)}) throw { code: ${JSON.stringify(refuse)} }; db.doc = copy(d); db.writes++; },
    onSnapshot(f) { if (${cachedFirst}) setTimeout(() => f(answer(true)), 20); const t = setTimeout(() => f(answer(false)), ${delay}); return () => clearTimeout(t); }
  };
  window.claude = { use: async name => ${missing} ? null : name === 'db' ? { doc: () => ref } : name === 'user' ? { id: async () => 'u_1' } : null };
})()`;
const elsewhere = {
  v: 1, prefs: { draw: 3, level: 2, snd: false }, prefsAt: 50, save: { deal: 5, draw: 1, log: 'a311.6310', t: 61000, day: '', at: 1000 },
  stats: { 1: record(10, 5, { s: 2, b: 3, t: 200000, m: 100 }), 3: record(), day: '', run: 0, beat: { 20811: 1 }, synced: true }
};
const now = page => page.evaluate(() => ({ deal: __t.G.deal, moves: __t.G.log.length, played: __t.stats()[1].p, won: __t.stats()[1].w, beat: Object.keys(__t.stats().beat), draw: __t.prefs.draw, stored: window.db?.doc, writes: window.db?.writes }));

test('a game saved on another device carries on here', async () => {
  const page = await phone({ init: store({ doc: elsewhere }) }); await wait(900); let s = await now(page);
  assert.deepEqual([s.deal, s.moves, s.played, s.draw], [5, 2, 10, 3]);
  await page.evaluate(() => __t.turn()); await wait(4400); s = await now(page);
  assert.equal(s.stored.save.log.split('.').length, 3); assert.equal(s.stored.stats[1].p, 10);
});

test('a deal nobody has touched is not stored', async () => {
  const page = await phone({ init: store() }); await wait(4400); assert.equal((await now(page)).writes, 0);
  await page.evaluate(() => __t.turn()); await wait(4400); assert.ok((await now(page)).writes >= 1);
});

test('the newer game stays, and results from here are added', async () => {
  const saved = { prefs: { draw: 1 }, prefsAt: 90, save: { deal: 9, draw: 1, log: '0110.0110', t: 5000, day: '', dk: 20812, at: 5000 }, base: elsewhere.stats, queue: [{ d: 1, w: 1, t: 90000, m: 80, day: '', dk: 20812 }] };
  const page = await phone({ saved, init: store({ doc: elsewhere }) }); await wait(3000); const s = await now(page);
  assert.deepEqual([s.deal, s.moves, s.played, s.won, s.beat], [9, 2, 11, 6, ['20811', '20812']]);
  assert.deepEqual([s.stored.save.deal, s.stored.stats[1].p, s.stored.stats[1].t, s.stored.prefs.draw], [9, 11, 90000, 1]);
});

test('two histories that never met are added together', async () => {
  const saved = { base: { 1: record(3, 3, { s: 3, b: 3, t: 150000, m: 120 }), 3: record(), day: '', run: 0, beat: { 20813: 1 }, synced: false }, queue: [] };
  const page = await phone({ saved, init: store({ doc: elsewhere }) }); await wait(900); const s = await now(page);
  assert.deepEqual([s.played, s.won, s.beat], [13, 8, ['20811', '20813']]);
});

test('an empty answer from the cache is not believed', async () => {
  const page = await phone({ init: store({ doc: elsewhere, cachedFirst: true, delay: 400 }) }); await wait(1200); assert.deepEqual([(await now(page)).deal, (await now(page)).played], [5, 10]);
});

test('a slow store never takes away a game in progress', async () => {
  const page = await phone({ init: store({ doc: elsewhere, delay: 2500 }) }); const { deal } = await now(page);
  await page.waitForFunction(() => !__t.busy); await page.evaluate(() => { __t.turn(); __t.turn(); }); await wait(3500); const s = await now(page);
  assert.equal(s.moves, 2); assert.notEqual(s.deal, 5); assert.equal(s.played, 10); assert.ok(deal);
});

for (const [name, options] of [['is missing', { missing: true }], ['refuses to save', { refuse: 'invalid_argument' }]]) test(`the game goes on when the store ${name}`, async () => {
  const page = await phone({ init: store(options) }); await wait(1500); await page.evaluate(() => __t.turn()); await wait(4400);
  assert.equal((await now(page)).moves, 1); assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('klondike.v1')).save.log)); assert.deepEqual(page.errors, []);
});
