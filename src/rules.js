/* ---------- Rules. A game is plain data: 13 piles of card numbers (0-51), hidden-card counts, and a log of moves ---------- */
const STOCK = 0, WASTE = 1, FND = 2, TAB = 6, PILES = 13;        // pile numbers: stock, waste, 4 foundations, 7 columns
const rank = c => c % 13, suit = c => c / 13 | 0, red = c => suit(c) & 1, last = q => q[q.length - 1];
const RANKS = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'], SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const cardName = c => `${RANKS[rank(c)]} of ${SUITS[suit(c)]}`;

function shuffled(deal) {                                        // the same number always gives the same deal
  let a = Math.imul(deal, 0x9E3779B1);
  const next = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) >>> 0; };
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = next() % (i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
function gathered(deal, draw) { const piles = Array.from({ length: PILES }, () => []); piles[STOCK] = shuffled(deal); return { deal, draw, piles, dn: [0, 0, 0, 0, 0, 0, 0], log: [], t: 0, won: false }; }
function layOut(g) { const d = g.piles[STOCK]; for (let r = 0; r < 7; r++) for (let c = r; c < 7; c++) g.piles[TAB + c].push(d.pop()); g.dn = [0, 1, 2, 3, 4, 5, 6]; return g; }
const copy = g => ({ draw: g.draw, piles: g.piles.map(q => q.slice()), dn: g.dn.slice() });

// One elementary move is four characters: from, to, how many (base 36), and whether it turned a card over
function op(g, a, b, n) {
  const A = g.piles[a], B = g.piles[b]; let f = 0;
  if (a < FND && b < FND) for (let i = 0; i < n; i++) B.push(A.pop()); else B.push(...A.splice(A.length - n));
  if (a >= TAB && A.length && g.dn[a - TAB] === A.length) { g.dn[a - TAB]--; f = 1; }
  return a.toString(36) + b.toString(36) + n.toString(36) + f;
}
function unop(g, code) {
  const [a, b, n] = [0, 1, 2].map(i => parseInt(code[i], 36)), A = g.piles[a], B = g.piles[b];
  if (code[3] === '1') g.dn[a - TAB]++;
  if (a < FND && b < FND) for (let i = 0; i < n; i++) A.push(B.pop()); else A.push(...B.splice(B.length - n));
}
const each4 = s => s.match(/.{4}/g) || [];
const unstep = (g, s) => each4(s).reverse().forEach(c => unop(g, c));

function fits(g, c, p, n = 1) {                                  // may card c (leading a run of n) go on pile p?
  const q = g.piles[p];
  if (p >= TAB) { if (!q.length) return rank(c) === 12; const t = last(q); return rank(t) === rank(c) + 1 && red(t) !== red(c); }
  return p >= FND && n === 1 && suit(c) === p - FND && rank(c) === q.length;
}
const home = c => FND + suit(c), upCount = g => g.piles[2].length + g.piles[3].length + g.piles[4].length + g.piles[5].length;
const safe = (g, c) => { const r = rank(c), o = FND + (red(c) ? 0 : 1); return r < 2 || (g.piles[o].length >= r && g.piles[o + 2].length >= r); };

function bestTarget(g, p, i) {                                   // where a tap sends the run that starts at card i of pile p
  const q = g.piles[p], c = q[i], n = q.length - i;
  if ((p >= TAB || p === WASTE) && n === 1 && fits(g, c, home(c))) return home(c);
  let best = -1, score = 1e9;
  for (let t = TAB; t < PILES; t++) if (t !== p && fits(g, c, t, n)) {
    const l = g.piles[t].length; if (!l && p >= TAB && i === 0) continue;      // a king that already heads a column stays
    const s = (l ? 0 : 50) + g.dn[t - TAB]; if (s < score) { score = s; best = t; }
  }
  return best;
}
function collect(g) {                                            // send up cards that no other card can still need
  let s = '';
  for (let go = 1; go;) { go = 0; for (let p = TAB; p < PILES; p++) { const c = last(g.piles[p]); if (c !== undefined && safe(g, c) && !g.kept?.has(c) && fits(g, c, home(c))) { s += op(g, p, home(c), 1); go = 1; } } }
  return s;
}
function reachable(g) {                                          // cards the stock can still bring up
  const s = g.piles[STOCK], w = g.piles[WASTE], all = [...w, ...s.slice().reverse()], n = all.length;
  if (g.draw === 1) return all;
  const out = new Set(); if (w.length) out.add(last(w));
  for (const from of [w.length, 0]) for (let t = from; t < n;) { t = Math.min(t + 3, n); out.add(all[t - 1]); }
  return [...out];
}
function usefulMove(g) {                                         // any move that gets somewhere, as [card, pile], or null
  const talk = reachable(g), kings = talk.some(c => rank(c) === 12) || g.dn.some((d, c) => d && rank(g.piles[TAB + c][d]) === 12);
  for (let c = 0; c < 7; c++) {
    const q = g.piles[TAB + c], d = g.dn[c]; if (!q.length) continue;
    if (fits(g, last(q), home(last(q)))) return [last(q), home(last(q))];
    for (let p = TAB; p < PILES; p++) if (p !== TAB + c) {
      if (fits(g, q[d], p) && (d > 0 || (kings && g.piles[p].length))) return [q[d], p];
      if (g.piles[p].length) for (let i = d + 1; i < q.length; i++) if (fits(g, q[i], p) && fits(g, q[i - 1], home(q[i - 1]))) return [q[i], p];
    }
  }
  for (const c of talk) for (let p = FND; p < PILES; p++) if (fits(g, c, p)) return [c, p];
  return null;
}
function finishStep(g) {                                         // turn the stock until some card can go up, and send it
  let s = '';
  for (let k = 0; k < 60; k++) {
    let best = -1, r = 99;
    for (const p of [WASTE, 6, 7, 8, 9, 10, 11, 12]) { const c = last(g.piles[p]); if (c !== undefined && rank(c) < r && fits(g, c, home(c))) { r = rank(c); best = p; } }
    if (best >= 0) return s + op(g, best, home(last(g.piles[best])), 1);
    if (g.piles[STOCK].length) s += op(g, STOCK, WASTE, Math.min(g.draw, g.piles[STOCK].length));
    else if (g.piles[WASTE].length) s += op(g, WASTE, STOCK, g.piles[WASTE].length); else return '';
  }
  return '';
}
function canFinish(g) { if (g.dn.some(Boolean) || upCount(g) === 52) return false; const t = copy(g); while (finishStep(t)); return upCount(t) === 52; }

const pack = g => ({ deal: g.deal, draw: g.draw, log: g.log.join('.'), t: Math.round(g.t), day: g.day || '', dk: g.dk || 0, own: !!g.own, rep: !!g.rep, at: g.at || 0 });
function unpack(s) {                                             // replay a saved log; null if it does not add up
  try {
    if (!(s.deal > 0) || !(s.draw === 1 || s.draw === 3)) return null;
    const g = layOut(gathered(s.deal, s.draw)); g.t = +s.t || 0; g.day = s.day || ''; g.dk = +s.dk || 0; g.own = !!s.own; g.rep = !!s.rep; g.at = +s.at || 0;
    for (const step of s.log ? s.log.split('.') : []) {
      for (const c of each4(step)) { const [a, b, n] = [0, 1, 2].map(i => parseInt(c[i], 36)); if (!(n > 0) || !g.piles[a] || !g.piles[b] || g.piles[a].length < n || op(g, a, b, n) !== c) return null; }
      g.log.push(step);
    }
    return new Set(g.piles.flat()).size === 52 && upCount(g) < 52 ? g : null;
  } catch { return null; }
}

/* ---------- Solver: looks for a full winning line, so a hint never leads into a dead end. Runs in a worker ---------- */
function makeSolver() {
  const tab = new Uint8Array(168), n = new Uint8Array(7), dn = new Uint8Array(7), f = new Uint8Array(4), tal = new Uint8Array(25);
  const SZ = 1 << 18, v1 = new Int32Array(SZ), v2 = new Int32Array(SZ), pl = new Int32Array(1200), pc = new Uint8Array(1200), pw = new Uint8Array(1200);
  const list = new Int32Array(60000), score = new Int32Array(60000), one = new Uint8Array(24), seenT = new Uint8Array(25);
  let tn = 0, tw = 0, three = false, np = 0, nodes = 0, limit = 0, stop = false, noise = 0, bound = 1100, used = 0, k1 = 1, k2 = 2, end = 0, xs = 0x1F123BB5;
  const xr = () => { xs ^= xs << 13; xs ^= xs >>> 17; xs ^= xs << 5; return xs >>> 0; };
  const Z1 = Int32Array.from({ length: 2900 }, xr), Z2 = Int32Array.from({ length: 2900 }, xr);         // card on card, foundation, talon keys
  const RK = Uint8Array.from({ length: 52 }, (_, i) => i % 13), SU = Uint8Array.from({ length: 52 }, (_, i) => i / 13 | 0), RED = SU.map(s => s & 1);
  const up = c => f[SU[c]] === RK[c], fit = (c, d) => { if (!n[d]) return RK[c] === 12; const t = tab[d * 24 + n[d] - 1]; return RK[t] === RK[c] + 1 && RED[t] !== RED[c]; };
  const isSafe = c => { const r = RK[c]; if (r < 2) return true; const o = 1 - RED[c]; return f[o] >= r && f[o + 2] >= r; };
  // a move packed in an int: kind (0 column up, 1 column to column, 2 talon up, 3 talon to column, 4 foundation to column), a, b, count, turned flag
  const mk = (t, a, b, k) => t | a << 3 | b << 8 | k << 11;
  function apply(m) {
    const t = m & 7, a = m >> 3 & 31, b = m >> 8 & 7, k = m >> 11 & 15; let flip = 0; pw[np] = tw;
    if (t === 0) { pc[np] = tab[a * 24 + --n[a]]; f[b]++; }
    else if (t === 1) { const s = a * 24 + n[a] - k, d = b * 24 + n[b]; pc[np] = tab[s]; for (let i = 0; i < k; i++) tab[d + i] = tab[s + i]; n[b] += k; n[a] -= k; }
    else if (t === 4) { f[a]--; const c = a * 13 + f[a]; pc[np] = c; tab[b * 24 + n[b]++] = c; }
    else { const c = tal[a]; pc[np] = c; tal.copyWithin(a, a + 1, tn); tn--; tw = a; if (t === 2) f[b]++; else tab[b * 24 + n[b]++] = c; }
    if (t < 2 && n[a] && n[a] === dn[a]) { dn[a]--; flip = 1; }
    pl[np++] = m | flip << 15;
  }
  function undo() {
    const m = pl[--np], t = m & 7, a = m >> 3 & 31, b = m >> 8 & 7, k = m >> 11 & 15; if (m >> 15 & 1) dn[a]++;
    if (t === 0) { tab[a * 24 + n[a]++] = pc[np]; f[b]--; }
    else if (t === 1) { n[b] -= k; const s = b * 24 + n[b], d = a * 24 + n[a]; for (let i = 0; i < k; i++) tab[d + i] = tab[s + i]; n[a] += k; }
    else if (t === 4) { n[b]--; f[a]++; }
    else { if (t === 2) f[b]--; else n[b]--; tal.copyWithin(a + 1, a, tn); tal[a] = pc[np]; tn++; tw = pw[np]; }
  }
  function seen() {
    let a = k1, b = k2;
    for (let c = 0; c < 7; c++) for (let i = dn[c]; i < n[c]; i++) { const z = tab[c * 24 + i] * 53 + (i ? tab[c * 24 + i - 1] : 52); a = a + Z1[z] | 0; b = b + Z2[z] | 0; }
    for (let s = 0; s < 4; s++) { a = a + Z1[2760 + s * 14 + f[s]] | 0; b = b + Z2[2760 + s * 14 + f[s]] | 0; }
    if (three && tw % 3 && tw !== tn) { a = a + Z1[2820 + tw] | 0; b = b + Z2[2820 + tw] | 0; }
    if (!a) a = 1;
    for (let i = (a >>> 8) & SZ - 1, k = 0; k < 32; k++, i = i + 1 & SZ - 1) { if (v1[i] === a && v2[i] === b) return true; if (!v1[i]) { v1[i] = a; v2[i] = b; used++; return false; } }
    return false;
  }
  function gen(at) {
    let m = at, empty = -1, kings = false, nr = 0;
    const add = (v, s) => { let j = m++; s = s * 8 + (noise ? xr() % (noise * 8) : 0); while (j > at && score[j - 1] < s) { score[j] = score[j - 1]; list[j] = list[j - 1]; j--; } score[j] = s; list[j] = v; };
    for (let c = 6; c >= 0; c--) { if (!n[c]) empty = c; else if (dn[c] && RK[tab[c * 24 + dn[c]]] === 12) kings = true; }
    for (let i = 0; i < tn; i++) if (RK[tal[i]] === 12) kings = true;
    for (let c = 0; c < 7; c++) if (n[c]) {
      const b = dn[c], t = tab[c * 24 + n[c] - 1], base = tab[c * 24 + b];
      if (up(t)) add(mk(0, c, SU[t], 1), n[c] - 1 === b ? (b ? 90 : 55) : 50);
      for (let d = 0; d < 7; d++) if (d !== c) {
        if (n[d]) {
          if (fit(base, d)) add(mk(1, c, d, n[c] - b), b ? 80 - b : kings ? 45 : 8);
          for (let i = b + 1; i < n[c]; i++) if (fit(tab[c * 24 + i], d) && up(tab[c * 24 + i - 1])) add(mk(1, c, d, n[c] - i), 48);
        } else if (d === empty && b && RK[base] === 12) add(mk(1, c, d, n[c] - b), 70);
      }
    }
    if (!three) for (let i = 0; i < tn; i++) one[nr++] = (tw + i) % tn;
    else { seenT.fill(0); if (tw) { one[nr++] = tw - 1; seenT[tw - 1] = 1; } for (let p = 0; p < 2; p++) for (let t = p ? 0 : tw; t < tn;) { t = Math.min(t + 3, tn); if (!seenT[t - 1]) { seenT[t - 1] = 1; one[nr++] = t - 1; } } }
    for (let q = 0; q < nr; q++) {
      const i = one[q], x = tal[i], r = RK[x];
      if (up(x)) add(mk(2, i, SU[x], 1), 62 - (three ? q : 0));
      for (let d = 0; d < 7; d++) if ((n[d] || d === empty) && fit(x, d)) {
        let help = 0; if (r) for (let c = 0; c < 7; c++) if (c !== d && n[c] && dn[c]) { const b = tab[c * 24 + dn[c]]; if (RK[b] === r - 1 && RED[b] !== RED[x]) help = 25; }
        add(mk(3, i, d, 1), (r === 12 ? 36 : 30) + help - (three ? q >> 1 : 0));
      }
    }
    for (let s = 0; s < 4; s++) if (f[s] > 2) {
      const r = f[s] - 1, x = s * 13 + r; let use = false;
      for (let c = 0; c < 7; c++) if (n[c] && dn[c]) { const b = tab[c * 24 + dn[c]]; if (RK[b] === r - 1 && RED[b] !== RED[x]) use = true; }
      for (let i = 0; i < tn; i++) if (RK[tal[i]] === r - 1 && RED[tal[i]] !== RED[x]) use = true;
      if (use) for (let d = 0; d < 7; d++) if (n[d] && fit(x, d)) add(mk(4, s, d, 1), 2);
    }
    return m;
  }
  function autos() {
    for (let go = true; go;) {
      go = false;
      for (let c = 0; c < 7; c++) if (n[c]) { const t = tab[c * 24 + n[c] - 1]; if (up(t) && isSafe(t)) { apply(mk(0, c, SU[t], 1)); go = true; } }
      if (!three) for (let i = 0; i < tn; i++) if (up(tal[i]) && isSafe(tal[i])) { apply(mk(2, i, SU[tal[i]], 1)); go = true; break; }
    }
  }
  function dfs(depth, at) {
    const mark = np; autos();
    if (f[0] + f[1] + f[2] + f[3] === 52 || (!three && !(dn[0] | dn[1] | dn[2] | dn[3] | dn[4] | dn[5] | dn[6]))) return true;
    if (++nodes > limit || (nodes & 1023) === 0 && Date.now() > end) stop = true;
    if (!stop && depth < 400 && np < bound && !seen()) {
      const m = gen(at);
      for (let i = at; i < m && !stop; i++) { apply(list[i]); if (dfs(depth + 1, m)) return true; undo(); }
    }
    while (np > mark) undo();
    return false;
  }
  return function solve(g, budget, ms) {                         // → {path: [{c: card, p: pile, n}]} or {dead: every line tried}
    const load = () => {
      g.piles.slice(6).forEach((q, c) => { n[c] = q.length; dn[c] = g.dn[c]; q.forEach((x, i) => { tab[c * 24 + i] = x; }); });
      for (let s = 0; s < 4; s++) f[s] = g.piles[2 + s].length;
      const all = g.piles[1].concat(g.piles[0].slice().reverse()); tn = all.length; tw = g.piles[1].length; all.forEach((x, i) => { tal[i] = x; }); three = g.draw === 3; np = 0;
    };
    let spent = 0, path = null, dead = false; end = Date.now() + ms; bound = 1100; used = SZ;
    for (let t = 0; t < 60 && spent < budget && Date.now() < end; t++) {
      if (used > SZ / 3) { v1.fill(0); used = 0; }
      load(); k1 = xr() | 0; k2 = xr() | 0; noise = t ? 12 + t % 14 * 3 : 0; nodes = 0; stop = false;
      limit = path ? 1200 : Math.min(budget - spent, 1500 * 2 ** Math.max(0, t - 2));
      const ok = dfs(0, 0); spent += nodes;
      if (ok) {
        path = []; bound = np; budget = Math.min(budget, spent + 9000);      // then a few tries for a shorter line
        for (let i = 0; i < np; i++) { const m = pl[i], k = m & 7, b = m >> 8 & 7; path.push({ c: pc[i], p: k === 0 || k === 2 ? 2 + b : 6 + b, n: m >> 11 & 15 }); }
      } else if (!stop && !path) { dead = true; break; }
    }
    return { path, dead, spent };
  };
}
