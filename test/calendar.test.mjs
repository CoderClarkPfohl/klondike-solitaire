// Fifty decks, one a day, and the calendar that marks the ones beaten
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { close, phone, record, wait } from './phone.mjs';
after(close);

const saved = beat => ({ prefs: { draw: 1, level: 1 }, prefsAt: 5, base: { 1: record(3, 1), 3: record(), day: '', run: 0, beat, synced: false } });
const text = (page, id) => page.locator('#' + id).innerText();

test('every deck draws at any moment', async () => {
  const page = await phone();
  assert.deepEqual(await page.evaluate(() => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), broken = []; c.width = 90; c.height = 132; __t.DECKS.on(x);
    for (const [name, draw] of __t.DECKS) for (let t = 0; t < 12; t += .25) try { x.save(); draw(t); x.restore(); } catch (e) { broken.push(`${name} at ${t}: ${e.message}`); break; }
    return [__t.DECKS.length, broken];
  }), [50, []]);
});

for (const [date, deck, name, sum] of [
  ['2026-12-24T22:00:00-05:00', 'Dec 24, deck 1 of 50', 'Moonlit sleigh', '1 of 50 beaten'],
  ['2027-02-11T09:00:00-05:00', 'Feb 11, deck 50 of 50', 'Valley sunrise', '1 of 50 beaten'],
  ['2027-02-12T00:05:00-05:00', 'Feb 12, deck 1 of 50', 'Moonlit sleigh', 'Round 2: 0 of 50 beaten']
]) test(`on ${date.slice(0, 10)} the deck is ${name}`, async () => {
  const page = await phone({ date, saved: saved({ 20811: 1 }) });
  await page.evaluate(() => __t.openCal());
  assert.deepEqual([await text(page, 'cDate'), await text(page, 'cName'), await text(page, 'cSum')], [deck, name, sum]);
  assert.equal(await page.locator('.day').count(), 50); assert.deepEqual(page.errors, []);
});

test('a missed deck can still be beaten', async () => {
  const page = await phone({ date: '2027-01-20T12:00:00-05:00', saved: saved({ 20811: 1, 20815: 1 }) }); await wait(1200);
  await page.evaluate(() => __t.openCal()); await page.locator('[data-d="20814"]').click();
  assert.deepEqual([await text(page, 'cName'), await text(page, 'cState')], ['Hot cocoa', 'Not beaten yet']);
  await page.locator('#bPlay').click(); await wait(1000); assert.equal(await page.evaluate(() => __t.G.dk), 20814);
  await page.evaluate(() => {                                    // put every card up and win
    const { G } = __t; G.piles = G.piles.map((_, p) => p >= 2 && p < 6 ? Array.from({ length: 13 }, (_, r) => (p - 2) * 13 + r) : []); G.dn = [0, 0, 0, 0, 0, 0, 0]; __t.sync({ now: true }); __t.win();
  });
  await page.waitForFunction(() => document.getElementById('dWon').open, null, { timeout: 15000 }); await wait(400);
  assert.match(await text(page, 'rWon'), /Hot cocoa beaten\s+3 of 50 decks beaten/);
  await page.locator('#rWon').click(); assert.match(await page.locator('[data-d="20814"]').getAttribute('class'), /beat/); assert.deepEqual(page.errors, []);
});

test('the calendar can be closed and opened again at once', async () => {
  const page = await phone(); await wait(1200);
  await page.evaluate(() => { __t.openCal(); document.getElementById('dCal').close(); __t.openCal(); }); await wait(600);
  assert.equal(await page.locator('.day').count(), 50);
  await page.locator('.day').nth(3).click(); assert.equal(await text(page, 'cName'), 'Not out yet'); assert.deepEqual(page.errors, []);
});

test('the arrow keys walk through the days', async () => {
  const page = await phone({ date: '2027-01-20T12:00:00-05:00', saved: saved({}) });
  await page.evaluate(() => __t.openCal()); await page.locator('.day[tabindex="0"]').focus();
  for (const key of ['ArrowUp', 'ArrowLeft']) await page.keyboard.press(key);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Tuesday, January 12. Cuckoo clock, not beaten yet');
});
