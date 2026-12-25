// axe-core on the table and on every sheet, and a game move by keyboard
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { close, phone, record, wait } from './phone.mjs';
after(close);

const saved = { prefs: { draw: 1, level: 1 }, prefsAt: 5, base: { 1: record(24, 18, { s: 2, b: 5, t: 200000, m: 120 }), 3: record(), day: '', run: 0, beat: { 20811: 1, 20812: 1 }, synced: false } };
const steps = {
  'the table': () => __t.begin(5, 1),
  'the new game sheet': () => document.getElementById('bNew').click(),
  'the menu': () => document.getElementById('bMenu').click(),
  'the calendar': () => __t.openCal(),
  'the steps to get the app': () => { document.getElementById('onIphone').hidden = false; document.getElementById('dApp').showModal(); },
  'the calendar over the menu': () => { document.getElementById('bMenu').click(); __t.openCal(); }
};
for (const [name, open] of Object.entries(steps)) test(`${name} has no accessibility violations`, async () => {
  const page = await phone({ saved, date: '2027-01-20T12:00:00-05:00' }); await wait(1500); await page.evaluate(open); await wait(1500);
  await page.addScriptTag({ path: fileURLToPath(import.meta.resolve('axe-core/axe.min.js')) });
  assert.deepEqual(await page.evaluate(async () => (await axe.run()).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)), []);
});

test('the stock can be turned from the keyboard, and says what came up', async () => {
  const page = await phone(); await wait(1300); await page.locator('#p0').focus(); await page.keyboard.press('Enter'); await wait(300);
  assert.equal(await page.evaluate(() => __t.G.piles[1].length), 1); assert.match(await page.locator('#say').textContent(), / of (spades|hearts|clubs|diamonds)$/);
});
