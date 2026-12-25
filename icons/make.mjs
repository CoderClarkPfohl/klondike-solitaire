// Draws the app icons from the game's own cards and valley colors: node icons/make.mjs
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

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
await browser.close();
