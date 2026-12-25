// Opens the test build on a simulated phone.
// CHROME=/path/to/chrome uses that browser instead of the one Playwright installs.
import { chromium } from 'playwright';

let browser;
export const close = () => browser?.close();
export const wait = ms => new Promise(done => setTimeout(done, ms));
export const record = (p = 0, w = 0, more = {}) => ({ p, w, s: 0, b: 0, t: 0, m: 0, ...more });      // statistics for one mode: played, won, streak, best streak, time, moves

export async function phone({ saved, init, date = '2026-12-24T21:00:00-05:00', width = 390, height = 760, calm = false } = {}) {
  browser ??= await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/New_York', reducedMotion: calm ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.clock.setFixedTime(new Date(date));
  if (saved) await page.addInitScript(s => localStorage.setItem('klondike.v1', s), JSON.stringify(saved));
  if (init) await page.addInitScript(init);
  await page.goto(new URL('page.html', import.meta.url).href);
  await page.waitForFunction(() => window.__t?.G && !__t.busy);
  return page;
}

// Fingers: touch('touchStart', [x, y]), touch('touchMove', [x, y]), touch('touchEnd')
export async function fingers(page) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })) });
  const tap = async point => { await touch('touchStart', point); await touch('touchEnd'); };
  const drag = async ([x0, y0], [x1, y1], steps = 6) => {
    await touch('touchStart', [x0, y0]);
    for (let i = 1; i <= steps; i++) { await touch('touchMove', [x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]); await wait(12); }
    await touch('touchEnd');
  };
  return { touch, tap, drag };
}
