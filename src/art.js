CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };

/* ---------- Card art: every face is drawn from these paths, at the exact pixel size of the screen ---------- */
const PATHS = {}, P = d => PATHS[d] ||= new Path2D(d);
// Rank letterforms (Besley, OFL), cap height 100: [width, outline]
const GLYPH = /*GLYPHS*/{};
// Suits on a 24-unit square: spade, heart, club, diamond
const PIP = [
  'M12 .8C13.6 5.2 22.4 9.2 22.4 15.2C22.4 18.2 20.2 20 17.6 20C15.7 20 14.2 19.1 13.2 17.6C13.4 20 14.6 21.9 16.8 23.2H7.2C9.4 21.9 10.6 20 10.8 17.6C9.8 19.1 8.3 20 6.4 20C3.8 20 1.6 18.2 1.6 15.2C1.6 9.2 10.4 5.2 12 .8Z',
  'M12 22.6C9.6 18.6 1.2 14.2 1.2 7.6C1.2 4 3.8 1.6 6.9 1.6C9.3 1.6 11.2 3 12 5.2C12.8 3 14.7 1.6 17.1 1.6C20.2 1.6 22.8 4 22.8 7.6C22.8 14.2 14.4 18.6 12 22.6Z',
  'M12 .9A5.3 5.3 0 0 1 16.2 9.4A5.35 5.35 0 1 1 13.3 17.2C13.5 19.8 14.6 21.9 16.8 23.2H7.2C9.4 21.9 10.5 19.8 10.7 17.2A5.35 5.35 0 1 1 7.8 9.4A5.3 5.3 0 0 1 12 .9Z',
  'M12 .6C13.9 4.6 17.4 9 21.4 12C17.4 15 13.9 19.4 12 23.4C10.1 19.4 6.6 15 2.6 12C6.6 9 10.1 4.6 12 .6Z'
];
const INK = '#13232d', RED = '#cd1f35', PAPER = '#fffefb';
const COLOURS = [[INK, RED, INK, RED], [INK, RED, '#0a7a4b', '#1b62c4']];   // standard deck, four-colour deck
// Court palettes per suit: window, window glow, coat, trim, hair, skin
const COURT = [
  ['#1f5a72', '#3d8399', '#12303f', '#a9dbe6', '#25313a', '#f0c39c'],
  ['#c72f42', '#e25f61', '#7a1428', '#ffd9cf', '#b5531f', '#f7d3b4'],
  ['#256a60', '#3f8f7d', '#123f3b', '#cfe9c9', '#3b2519', '#9a6442'],
  ['#d9553f', '#ef8a63', '#8a2433', '#ffe2ac', '#ece6da', '#dba67c']
];
const COURT4 = [COURT[0], COURT[1], COURT[2], ['#2566b8', '#4f92da', '#143a72', '#cfe6ff', '#ece6da', '#dba67c']];
const GOLD = '#f6bd3b', GOLD_D = '#d08f1c', FUR = '#fbf3e6', FUR_D = '#dccdb8', PINK = '#ef7f77';

function puffs(c, pts, r, fill) { c.fillStyle = fill; c.beginPath(); for (const [x, y, k = 1] of pts) { c.moveTo(x + r * k, y); c.arc(x, y, r * k, 0, 7); } c.fill(); }
function arcPts(cx, cy, rx, ry, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return o; }

function court(c, rank, s, four) {
  const [win, glow, coat, trim, hair, skin] = (four ? COURT4 : COURT)[s];
  const f = (col, d) => { c.fillStyle = col; c.fill(P(d)); }, dot = (col, x, y, r, ry = r) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fill(); };
  const line = (col, w, d) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(P(d)); };
  const box = 'M13 50H87Q94 50 94 57V129Q94 136 87 136H13Q6 136 6 129V57Q6 50 13 50Z';
  c.save(); f(win, box); c.clip(P(box));
  dot(glow, 50, 92, 40, 40);
  const eyes = (y, dx) => { dot(INK, 50 - dx, y, 2.1, 2.5); dot(INK, 50 + dx, y, 2.1, 2.5); };
  if (rank === 12) {                                             // king: fur hat, crown, big winter beard
    f(coat, 'M4 138C6 119 22 112 36 109H64C78 112 94 119 96 138Z');
    puffs(c, arcPts(50, 104, 33, 22, 2.75, .4, 11), 7.2, FUR_D); puffs(c, arcPts(50, 102, 33, 22, 2.75, .4, 11), 7, FUR);
    dot(skin, 50, 90, 16.5, 17);
    f(hair, s === 1 ? 'M32 85C28 108 38 131 50 137C62 131 72 108 68 85C65 95 59 97 50 97C41 97 35 95 32 85Z'
      : s === 2 ? 'M32 85C28 100 32 112 38 118C44 124 56 124 62 118C68 112 72 100 68 85C65 95 59 97 50 97C41 97 35 95 32 85Z'
      : 'M32 85C28 106 35 124 50 132C65 124 72 106 68 85C65 95 59 97 50 97C41 97 35 95 32 85Z');
    c.globalAlpha = .28; line('#fff', 1.7, 'M43 108C43 114 45 119 47 122M57 108C57 114 55 119 53 122M50 109V120'); c.globalAlpha = 1;
    f(s === 3 ? '#fff' : hair, 'M50 95C45 90 37 92 33 100C39 104 46 102.5 50 98.6C54 102.5 61 104 67 100C63 92 55 90 50 95Z');
    line('rgba(255,255,255,.35)', 1.2, 'M37 98.6C41 96 45 96 48 97.6M63 98.6C59 96 55 96 52 97.6');
    dot(PINK, 50, 92.6, 4.1, 3.6); eyes(86.5, 7.6);
    line(s === 3 ? '#cfc6b6' : hair, 2.8, 'M38 81.4L46.4 82M62 81.4L53.6 82');
  } else if (rank === 11) {                                      // queen: fur-lined hood, tiara
    f(coat, 'M4 138C6 120 24 113 38 111H62C76 113 94 120 96 138Z');
    dot(coat, 50, 88, 32, 34);
    puffs(c, arcPts(50, 89, 26, 28, 0, 6.02, 18), 6.4, FUR_D); puffs(c, arcPts(50, 88, 26, 28, 0, 6.02, 18), 6.2, FUR);
    dot(coat, 50, 89, 22.5, 24.5);
    f(hair, 'M50 68C34 68 29 82 30.5 96C31 104 33 111 37.5 115C42 113 43 108 42 103H58C57 108 58 113 62.5 115C67 111 69 104 69.5 96C71 82 66 68 50 68Z');
    f(skin, 'M44 102H56V117H44Z'); c.globalAlpha = .22; f(INK, 'M44 106Q50 113 56 106V110Q50 116 44 110Z'); c.globalAlpha = 1;
    dot(skin, 50, 93, 14.6, 16.2);
    f(hair, 'M34.4 95C32 79 40 71.4 50 73.4C60 71.4 68 79 65.6 95C63.6 86 58.6 80 50 77.4C41.4 80 36.4 86 34.4 95Z');
    c.globalAlpha = .55; dot(PINK, 40.6, 99.6, 3.4, 2.7); dot(PINK, 59.4, 99.6, 3.4, 2.7); c.globalAlpha = 1;
    eyes(93, 6.6); line(INK, 1.3, 'M40.2 91.6L38 89.8M59.8 91.6L62 89.8');
    line(hair, 1.5, 'M40 87.6Q43.2 85.8 46 87.2M60 87.6Q56.8 85.8 54 87.2');
    f('#c2243c', 'M45.2 101.8C47 99.8 49 100.4 50 101.2C51 100.4 53 99.8 54.8 101.8C53 105.4 47 105.4 45.2 101.8Z');
    puffs(c, [[28, 119], [35, 124], [43, 127], [50, 128], [57, 127], [65, 124], [72, 119]], 5.8, FUR);
    puffs(c, [[34.4, 113.6], [32.6, 119.4], [31.6, 125.2], [65.6, 113.6], [67.4, 119.4], [68.4, 125.2]], 3.9, hair);
    puffs(c, [[31.4, 130, .7], [68.6, 130, .7]], 3.9, trim);
    dot(GOLD, 50, 127, 5.6, 5.6); dot(win, 50, 127, 2.9, 2.9);
  } else {                                                       // jack: knitted bobble hat, scarf
    f(coat, 'M8 138C10 122 26 116 38 114H62C74 116 90 122 92 138Z');
    f(hair, 'M33 88C30 98 33 108 38 110H62C67 108 70 98 67 88Z');
    dot(skin, 50, 95, 15.6, 16.6);
    f(hair, 'M34 90C40 93 46 90 49 86C53 91 60 93 66 90L66 82H34Z');
    eyes(97, 6.8); line(INK, 1.7, 'M44.8 104.4Q50 108.6 55.2 104.4'); line(PINK, 2, 'M49 100.4H51');
    c.globalAlpha = .5; dot(PINK, 39.8, 103, 3.2, 2.5); dot(PINK, 60.2, 103, 3.2, 2.5); c.globalAlpha = 1;
    f(trim, 'M31 110C40 118 60 118 69 110L73 120C62 129 38 129 27 120Z'); f(trim, 'M57 119L70 121L74 140H59Z');
    line(coat, 2.2, 'M36 114L33 122M45 117L43.6 125.4M55 117L56.4 125.4M64 114L67 122M59.6 130.6L72 130');
    f(coat, 'M31 84C28 62 40 55 50 55C60 55 72 62 69 84Z');
    line(trim, 2.4, 'M33 72L38.6 65L44.4 72L50 65L55.6 72L61.4 65L67 72');
    f(trim, 'M32 77H68Q71 77 71 80V85Q71 88 68 88H32Q29 88 29 85V80Q29 77 32 77Z');
    line(coat, 1.5, 'M36 79.6V85.4M43 79.6V85.4M50 79.6V85.4M57 79.6V85.4M64 79.6V85.4');
  }
  c.restore();
  if (rank === 12) {                                             // headgear breaks out of the window
    f(GOLD_D, 'M33 72L29 51L40.4 61L50 46L59.6 61L71 51L67 72Z'); f(GOLD, 'M33 71L29 50L40.4 60L50 45L59.6 60L71 50L67 71Z');
    puffs(c, [[29, 49], [50, 43.6], [71, 49]], 3, GOLD); f(win, 'M50 55.4L53.6 61L50 66.6L46.4 61Z');
    puffs(c, [[29, 77], [36, 75.6], [43, 75], [50, 74.8], [57, 75], [64, 75.6], [71, 77]], 6, FUR_D);
    puffs(c, [[29, 76], [36, 74.4], [43, 73.8], [50, 73.6], [57, 73.8], [64, 74.4], [71, 76], [28, 83, .9], [72, 83, .9]], 5.8, FUR);
  } else if (rank === 11) {
    f(GOLD_D, 'M35 66L31 50L41 57L50 44L59 57L69 50L65 66Q50 59 35 66Z'); f(GOLD, 'M35 65L31 49L41 56L50 43L59 56L69 49L65 65Q50 58 35 65Z');
    puffs(c, [[31, 48], [50, 42], [69, 48]], 2.7, GOLD); dot(win, 50, 54, 2.8, 3.4);
  } else { puffs(c, arcPts(50, 52, 4, 4, 0, 5.2, 5).concat([[50, 52]]), 5, trim); }
}

// Aces: a scene cut into the big pip
function ace(c, s, col) {
  const f = (k, d) => { c.fillStyle = k; c.fill(P(d)); };
  c.save(); c.translate(50, 95); c.scale(3.25, 3.25); c.translate(-12, -12);
  f(col, PIP[s]); c.clip(P(PIP[s]));
  if (s === 0) { c.fillStyle = '#fff'; c.beginPath(); c.arc(12, 8.6, 1.5, 0, 7); c.fill(); f('#3d6f86', 'M2 19L8.4 11.4L12 15L15 12L22 19Z'); f('#fff', 'M8.4 11.4L6.2 14L7.6 13.8L8.6 14.8L9.6 13.8L11 14ZM15 12L13.4 13.7L14.6 13.6L15.4 14.4L16.6 13.6Z'); }
  if (s === 1) { f('#fff', 'M12 6.6C15.4 9.8 16.2 12 15.2 14.4C14.6 15.9 13.4 16.6 12 16.6C10.6 16.6 9.4 15.9 8.8 14.4C8 12.6 9 11.2 9.8 10.6C9.9 11.8 10.5 12.4 11.1 12.4C12.2 10.8 12.2 8.8 12 6.6Z'); f(col, 'M12.2 12.2C13.6 13.6 13.6 15.6 12 15.9C10.6 15.8 10.4 14.2 11.4 13.6C12 13.2 12.2 12.8 12.2 12.2Z'); }
  if (s === 2) { f('#fff', 'M12 3.6L14.6 7.4H13.4L16 11H14.4L17.4 15H12.8V17H11.2V15H6.6L9.6 11H8L10.6 7.4H9.4Z'); }
  if (s === 3) { f('#fff', 'M8.4 8.6H15.6L18.2 11.4L12 18L5.8 11.4Z'); f(col, 'M8.9 9.4L7.1 11.1H9.9L11.1 9.4ZM12 9.5L10.7 11.1H13.3ZM12.9 9.4L14.1 11.1H16.9L15.1 9.4ZM7.4 12L11 15.8L9.8 12ZM10.7 12L12 16.2L13.3 12ZM14.2 12L13 15.8L16.6 12Z'); }
  c.restore();
}

function blank(c, w, h, m, k, fill, shade = .34) {               // paper with a soft contact shadow; k = pixels per CSS pixel
  const r = w * .09;
  c.save(); c.scale(k, k); c.shadowColor = `rgba(4,24,34,${shade})`; c.shadowBlur = 2.4 * k; c.shadowOffsetY = .5 * k;
  c.fillStyle = fill; c.beginPath(); c.roundRect(m, m, w, h, r); c.fill(); c.shadowColor = 'transparent';
  c.lineWidth = 1 / k; c.strokeStyle = 'rgba(10,36,48,.3)'; c.beginPath(); c.roundRect(m + .5 / k, m + .5 / k, w - 1 / k, h - 1 / k, r); c.stroke(); c.restore();
}
function drawFace(c, id, w, h, m, k, four) {
  const s = id / 13 | 0, r = id % 13, col = COLOURS[four ? 1 : 0][s];
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  blank(c, w, h, m, k, PAPER);
  c.save(); c.scale(k, k); c.translate(m, m); c.scale(w / 100, w / 100);     // 100 units across from here on
  if (r > 9) court(c, r, s, four);
  c.fillStyle = col;
  const g = (ch, x, sx) => { c.save(); c.translate(x, 9); c.scale(.32 * sx, .32); c.fill(P(GLYPH[ch][1])); c.restore(); return GLYPH[ch][0] * .32 * sx; };
  if (r === 9) { const a = g('1', 6, .82); g('0', 7.6 + a, .82); } else g('A23456789_JQK'[r], 7, r === 0 || r > 9 ? .92 : 1);
  c.save(); c.translate(64, 9.5); c.scale(1.29, 1.29); c.fill(P(PIP[s])); c.restore();
  if (r === 0) ace(c, s, col);
  else if (r < 10) { c.save(); c.translate(50, 95); c.scale(2.75, 2.75); c.translate(-12, -12); c.fill(P(PIP[s])); c.restore(); }
  c.restore();
}

/* The back is knitted: a Nordic star, one V per stitch, sized to whole pixels */
const KNIT = [   // rows outward from the middle
  '.......x.......', '...xxx...xxx...', '..xxx.x.x.xxx..', '.xxx.xx.xx.xxx.', '....xxx.xxx....', '....xx...xx....', '....x.....x....',
  '.......x.......', '...............', '...x...x...x...', 'x.x.x.x.x.x.x.x', '.x...x...x...x.', '...............'
];
function drawBack(c, w, h, m, k, wool, yarn) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  blank(c, w, h, m, k, PAPER);
  const e = Math.round(w * .05 * k), W = Math.round(w * k) - 2 * e, H = Math.round(h * k) - 2 * e, x0 = Math.round(m * k) + e, y0 = x0;
  c.save(); c.beginPath(); c.roundRect(x0, y0, W, H, w * .05 * k); c.clip(); c.fillStyle = wool[0]; c.fillRect(x0, y0, W, H);
  const cols = 15, sx = W / cols, rows = Math.round(H / (sx * .96)) | 1, sy = H / rows, mid = rows >> 1;
  const stitch = [new Path2D(), new Path2D()];
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const on = KNIT[Math.min(12, Math.abs(r - mid))][q] === 'x' ? 1 : 0, x = x0 + q * sx, y = y0 + r * sy, p = stitch[on], a = sx * .5, t = sy * .42;
    p.moveTo(x + a * .1, y); p.lineTo(x + a * .98, y + t); p.lineTo(x + a * .98, y + sy + t * .72); p.lineTo(x + a * .1, y + sy * .74); p.closePath();
    p.moveTo(x + sx - a * .1, y); p.lineTo(x + a * 1.02, y + t); p.lineTo(x + a * 1.02, y + sy + t * .72); p.lineTo(x + sx - a * .1, y + sy * .74); p.closePath();
  }
  c.fillStyle = wool[1]; c.fill(stitch[0]); c.fillStyle = yarn; c.fill(stitch[1]); c.restore();
}
