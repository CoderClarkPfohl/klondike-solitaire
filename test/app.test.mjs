// The game as an app: it can be installed, it plays without a connection, and it says how to put it on a Home Screen
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test, { after, before } from 'node:test';
import { chromium } from 'playwright';

const TYPES = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const wait = ms => new Promise(done => setTimeout(done, ms));
let browser, server, address;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
  server = createServer(async (request, answer) => {              // the project folder, under a path as on GitHub Pages
    const path = new URL(request.url, 'http://x').pathname.replace(/^\/klondike\//, '') || 'index.html';
    try { const body = await readFile(new URL('../' + path, import.meta.url)); answer.writeHead(200, { 'content-type': TYPES[path.split('.').pop()] || 'text/plain' }).end(body); } catch { answer.writeHead(404).end(); }
  }).listen(0, '127.0.0.1');
  await new Promise(done => server.once('listening', done)); address = `http://localhost:${server.address().port}/klondike/`;
});
after(async () => { await browser?.close(); server?.closeAllConnections(); server?.close(); });

async function visit({ userAgent = IPHONE, icon = false } = {}) {
  const context = await browser.newContext({ userAgent, viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), page = await context.newPage();
  page.errors = []; page.on('pageerror', e => page.errors.push(e.message)); page.setDefaultTimeout(8000);
  if (icon) await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.goto(address); return page;
}
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('klondike.v1')).save);

test('the browser accepts it as an app', async () => {
  const page = await visit({ userAgent: ANDROID }), cdp = await page.context().newCDPSession(page); await wait(1500);
  const { errors, data } = await cdp.send('Page.getAppManifest'); assert.deepEqual(errors, []);
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(id => id !== 'in-incognito'), []);
  for (const { src, sizes } of [...JSON.parse(data).icons, ...JSON.parse(data).screenshots]) {
    assert.equal(await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); return `${i.naturalWidth}x${i.naturalHeight}`; }, src), sizes, src);
  }
});

test('it opens and plays without a connection, and keeps the game', async () => {
  const page = await visit({ icon: true }); await page.evaluate(() => navigator.serviceWorker.ready); await wait(1500);
  await page.context().setOffline(true); await page.reload(); await wait(1500);
  await page.locator('#p0').focus(); await page.keyboard.press('Enter'); await wait(1200); const before = await saved(page); assert.ok(before.log, 'no move was made');
  await page.goto(address + '?from=home'); await wait(900); assert.equal(await page.locator('#moves').innerText(), '1 move'); assert.equal((await saved(page)).deal, before.deal);
  await page.context().setOffline(false); assert.equal((await page.goto(address + 'thumb.png')).headers()['content-type'], 'image/png', 'other files should open as themselves');
  assert.deepEqual(page.errors, []);
});

test('a new version arrives by the second visit', async () => {
  const page = await visit(); await page.evaluate(() => navigator.serviceWorker.ready); await wait(500);
  await page.evaluate(async () => { const store = await caches.open('klondike'); await store.put('./', new Response('<title>Old</title>', { headers: { 'content-type': 'text/html' } })); });
  await page.reload(); assert.equal(await page.title(), 'Old'); await wait(700); await page.reload(); assert.equal(await page.title(), 'Klondike solitaire');
});

for (const [phone, userAgent, list] of [['an iPhone', IPHONE, '#onIphone'], ['an Android phone', ANDROID, '#onAndroid']]) test(`on ${phone} it says how to get the app`, async () => {
  const page = await visit({ userAgent }); await page.locator('#toast button', { hasText: 'Show me' }).click();
  assert.ok(await page.locator('#dApp').isVisible()); assert.equal(await page.locator(`${list} li:visible`).count(), 3); assert.equal(await page.locator('.steps li:visible').count(), 3);
  await page.locator('#dApp [data-close]').click(); await page.locator('#bMenu').click(); assert.ok(await page.locator('#rApp').isVisible()); assert.deepEqual(page.errors, []);
});

test('opened from its icon it no longer offers the app', async () => {
  const page = await visit({ icon: true }); await wait(2600); assert.match(await page.locator('#toast').textContent(), /^Tap a card/);
  await page.locator('#bMenu').click(); assert.ok(!await page.locator('#rApp').isVisible());
});
