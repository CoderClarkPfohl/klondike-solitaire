// Draws the app icons, and the picture shown when the link is shared, from the game's own cards and scenery: node icons/make.mjs
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const art = read('../src/art.js').replace('/*GLYPHS*/{}', () => read('../src/glyphs.json').trim());
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
const page = await browser.newPage();

function icon(size, inset) {                                     // inset: room to leave all round, for phones that cut icons into circles
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), u = size / 1024; canvas.width = canvas.height = size;
  const shape = (color, d) => { c.fillStyle = color; c.fill(new Path2D(d)); };
  c.scale(u, u);
  const sky = c.createLinearGradient(0, 0, 0, 1024); for (const [at, color] of [[0, '#0a2c43'], [.4, '#125269'], [.72, '#2f8193'], [1, '#7cc0bd']]) sky.addColorStop(at, color);
  c.fillStyle = sky; c.fillRect(0, 0, 1024, 1024);
  shape('#3f8698', 'M0 820L120 700L230 800L360 640L470 760L600 690L760 610L900 740L1024 650V1024H0Z');
  shape('#e3f4f3', 'M-60 1024L210 690L300 610L380 700L640 1024Z'); shape('#6aa9b9', 'M300 610L268 720L330 800L290 900L360 1024H-60L210 690Z');
  shape('#e3f4f3', 'M560 1024L800 740L880 660L960 760L1180 1024Z'); shape('#6aa9b9', 'M880 660L850 770L905 850L870 1024H560L800 740Z');
  c.fillStyle = '#fff'; for (const [x, y, r] of [[92, 150, 13], [212, 330, 9], [120, 520, 12], [905, 120, 11], [945, 330, 14], [840, 505, 9], [490, 62, 10], [690, 90, 8], [330, 96, 7], [975, 560, 8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  const s = 1 - inset * 2, w = 455, k = Math.max(1, s * u * 1.02);
  for (const [id, x, y, angle] of [[13, 372, 508, -15], [0, 616, 528, 8]]) {      // the ace of hearts behind the ace of spades
    const card = document.createElement('canvas'), m = 30; card.width = (w + 2 * m) * k; card.height = (w * 1.42 + 2 * m) * k; drawFace(card.getContext('2d'), id, w, w * 1.42, m, k);
    c.save(); c.translate(512, 512); c.scale(s, s); c.translate(x - 512, y - 512); c.rotate(angle * Math.PI / 180); c.shadowColor = 'rgba(3,20,30,.5)'; c.shadowBlur = 44 * u; c.shadowOffsetY = 16 * u; c.imageSmoothingQuality = 'high';
    c.drawImage(card, -w / 2 - m, -w * .71 - m, w + 2 * m, w * 1.42 + 2 * m); c.restore();
  }
  return canvas.toDataURL('image/png').split(',')[1];
}
await page.addScriptTag({ content: `${art}\nwindow.drawIcon = ${icon}` });
for (const [name, size, inset] of [['icon-180', 180, 0], ['icon-192', 192, 0], ['icon-512', 512, 0], ['maskable-512', 512, .11]]) writeFileSync(new URL(`${name}.png`, import.meta.url), Buffer.from(await page.evaluate(([size, inset]) => drawIcon(size, inset), [size, inset]), 'base64'));

function preview() {                                             // the valley at night with a fan of cards: the first deck's back, then a jack, a queen and a king
  $('scene').innerHTML = valley(); tint(0); $('scene').firstChild.setAttribute('viewBox', '276 330 924 485.1'); for (const e of document.querySelectorAll('[fill="url(#au)"]')) e.remove();
  let r = 11; const random = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 62; i++) { const near = random() ** 1.7, s = 6 + near * 12, f = document.createElement('i'); f.style.cssText = `left:${(i + random()) / 62 * 1200}px;top:${random() * 600}px;width:${s}px;height:${s}px;opacity:${.45 + near * .35}`; document.body.append(f); }
  const w = 242, h = Math.round(w * 1.42), m = 4;
  [-1, 49, 37, 25].forEach((id, i) => {
    const d = document.createElement('div'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w + 2 * m; c.height = h + 2 * m; c.style.cssText = `left:-${m}px;top:-${m}px`;
    d.style.cssText = `width:${w}px;height:${h}px;transform:rotate(${(i - 1.5) * 9.6}deg)`; if (id < 0) drawDeck(x, 0, 1.62, w, h, m, 1); else drawFace(x, id, w, h, m, 1, 0); d.append(c); document.body.append(d);
  });
}
const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
card.on('pageerror', e => { throw e; });
await card.setContent(`<meta name="theme-color"><style>
  body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#0c3040} #scene,#scene svg{position:absolute;inset:0;width:100%;height:100%} canvas{position:absolute}
  i{position:absolute;border-radius:50%;background:radial-gradient(closest-side,#fff 40%,rgba(255,255,255,0))}
  body>div:not([id]){position:absolute;left:672px;top:118px;transform-origin:50% 330%} body>div:not([id])::before{content:"";position:absolute;inset:4px;border-radius:21px;box-shadow:0 14px 34px 2px rgba(3,20,30,.5)}
</style><div id="scene"></div><div id="hud"></div><div id="tools"></div>`);
await card.addScriptTag({ content: `const $ = id => document.getElementById(id);\n${art}\n${read('../src/scene.js')}\n${read('../src/decks.js')}\n(${preview})()` });
await card.screenshot({ path: fileURLToPath(new URL('../thumb.png', import.meta.url)) });
await browser.close();
