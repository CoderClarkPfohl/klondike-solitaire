/* ---------- Saved things: preferences, the game in progress, statistics ---------- */
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const app = $('app'), calm = matchMedia('(prefers-reduced-motion:reduce)'), KEY = 'klondike.v1';
// Deals 1-8192, two bits each, from a full solver run: 0 no win found, 1 easy, 2 medium, 3 hard
const GRADES = /*GRADES*/{};
const LEVELS = ['any', 'easy', 'medium', 'hard'];
let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
const prefs = Object.assign({ draw: 1, level: 1, snd: true, hap: true, auto: true, clock: true, snow: true, lively: true, four: false, left: false, low: false }, mem.prefs);
let prefsAt = mem.prefsAt || 0, save = mem.save || null, queue = mem.queue || [], seen = mem.seen || 0, asked = mem.asked || 0;       // seen: the last day whose deck was announced here. asked: how often the app was offered
const noStats = () => ({ 1: { p: 0, w: 0, s: 0, b: 0, t: 0, m: 0 }, 3: { p: 0, w: 0, s: 0, b: 0, t: 0, m: 0 }, day: '', run: 0, beat: {}, synced: false });

const dayNo = d => Date.UTC(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8)) / 864e5;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNow = () => dayNo(today());
function full(s) {                                               // statistics from any version of the game; a daily win from before the calendar counts there too
  const o = Object.assign(noStats(), JSON.parse(JSON.stringify(s || {}))); for (let i = 0; i < o.run; i++) o.beat[dayNo(o.day) - i] = 1; return o;
}
let base = full(mem.base);                                       // statistics as last agreed with the cloud; queue holds newer results
function addResult(s, r) {
  const x = s[r.d]; x.p++;
  if (!r.w) { x.s = 0; return s; }
  x.w++; x.s++; x.b = Math.max(x.b, x.s); if (!x.t || r.t < x.t) x.t = r.t; if (!x.m || r.m < x.m) x.m = r.m;
  if (r.dk || r.day) s.beat[r.dk || dayNo(r.day)] = 1;           // beat: the days whose deck has been beaten
  if (r.day && r.day > s.day) { s.run = s.day && dayNo(r.day) - dayNo(s.day) === 1 ? s.run + 1 : 1; s.day = r.day; }
  return s;
}
const stats = () => queue.reduce(addResult, full(base));
function joinStats(a, b) {                                       // two histories that never met
  const o = JSON.parse(JSON.stringify(a)), low = (x, y) => x && y ? Math.min(x, y) : x || y;
  for (const k of [1, 3]) { const x = o[k], y = b[k]; if (y.p) x.s = y.s; x.p += y.p; x.w += y.w; x.b = Math.max(x.b, y.b); x.t = low(x.t, y.t); x.m = low(x.m, y.m); }
  if (b.day > o.day) { o.day = b.day; o.run = b.run; }
  Object.assign(o.beat, b.beat); return o;
}
function keep() { try { localStorage.setItem(KEY, JSON.stringify({ prefs, prefsAt, save, base, queue, seen, asked })); } catch { } }
function changed() { keep(); cloud.soon(); }

// The same data in the page's own store, private to the person playing, so a game follows them between devices
const cloud = {
  ref: null, timer: 0, busy: false, dirty: false,
  soon(ms = 3500) { this.dirty = true; if (this.ref) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), ms); } },
  async open() {
    try {
      if (!window.claude?.use) return null;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user && await user.id();
      if (!id) return null;
      const ref = db.doc(`data/users/${id}/klondike`);
      return await new Promise(ok => {
        let un = null, over = false; const end = v => { if (over) return; over = true; if (v) this.ref = ref; setTimeout(() => un && un()); ok(v); };
        un = ref.onSnapshot(s => { if (!s.metadata.fromCache) end(s.exists ? s.data() : {}); }, () => end(null)); setTimeout(() => end(null), 15000);
      });
    } catch { return null; }
  },
  async push() {
    if (!this.ref || this.busy || !this.dirty) return;
    this.busy = true; this.dirty = false; clearTimeout(this.timer);
    try {
      const n = queue.length;
      if (n) { const s = await this.ref.get(); if (s.exists && s.data().stats) base = full(s.data().stats); }
      const next = queue.slice(0, n).reduce(addResult, full(base)); next.synced = true;
      await this.ref.set(JSON.parse(JSON.stringify({ v: 1, prefs, prefsAt, save, stats: next }))); base = next; queue.splice(0, n); keep();
    } catch (e) { this.dirty = true; if (e?.code !== 'unavailable' && e?.code !== 'resource_exhausted') this.ref = null; }
    this.busy = false; if (this.dirty) this.soon(8000);
  }
};

/* ---------- Layout: every position is worked out from the screen, and lands on whole pixels ---------- */
const L = { px: [], py: [], k: 0 };
function measure() {
  const W = app.clientWidth, H = app.clientHeight, cs = getComputedStyle($('safe')), pad = s => parseFloat(cs['padding' + s]) || 0;
  const sT = pad('Top'), sR = pad('Right'), sB = pad('Bottom'), sL = pad('Left'), k = clamp(window.devicePixelRatio || 1, 1, 4), r = v => Math.round(v * k) / k;
  const w = W - sL - sR, h = H - sT - sB, wide = W / H > 1.12, R = 1.42; let cw, ch, gap, x0;
  if (wide) {
    gap = clamp(h * .018, 5, 15); cw = Math.min((h - 16 - 3 * gap) / 4 / R, (w - 100 - 13 * gap) / 9, 124);
  } else {
    const side = clamp(w * .017, 5, 24); gap = clamp(w * .0125, 3, 14); cw = Math.min((w - 2 * side - 6 * gap) / 7, (h - 44) / 4.85 / R, 124); gap = Math.min((w - 2 * side - 7 * cw) / 6, cw * .2);
  }
  cw = r(cw); ch = r(cw * R); gap = r(gap);
  const old = [L.cw, L.k, L.W, L.H], tray = r(gap * 2.2), step = cw + gap, wf = r(cw * .4);
  Object.assign(L, { W, H, k, r, cw, ch, gap, wide, m: r(3), wx: wf, wy: 0, up: r(ch * .4), down: r(ch * .135) });
  const flip = (x, ww) => prefs.left ? sL + sR + w - x - ww : x, put = (id, x, y, ww, hh) => { const s = $(id).style; s.left = x + 'px'; s.top = y + 'px'; s.width = ww + 'px'; s.height = hh + 'px'; };
  if (wide) {
    const tw = clamp(cw, 64, 104), total = tw + tray + cw + tray + 7 * cw + 6 * gap + tray + cw; x0 = r(sL + (w - total) / 2);
    const y = r(sT + 8), bottom = r(H - sB - 8), fx = x0 + tw + tray, tx = fx + cw + tray, rx = tx + 7 * step - gap + tray;
    for (let i = 0; i < 4; i++) { L.px[FND + i] = r(flip(fx, cw)); L.py[FND + i] = r(y + i * (ch + gap)); }
    for (let i = 0; i < 7; i++) { L.px[TAB + i] = r(prefs.left ? flip(tx, 7 * step - gap) + i * step : tx + i * step); L.py[TAB + i] = y; }
    L.wx = 0; L.wy = r(ch * .3); L.px[STOCK] = L.px[WASTE] = r(flip(rx, cw)); L.py[STOCK] = prefs.low ? bottom - ch : y; L.py[WASTE] = prefs.low ? r(bottom - 2 * ch - gap * 1.6) : r(y + ch + gap * 1.6 + 2 * L.wy);
    L.colH = bottom - y; L.toastY = 14 + sB; L.finY = bottom - 60;
    const hh = clamp(ch * 1.18, 104, 170); put('hud', r(flip(x0, tw)), y, tw, hh); put('tools', r(flip(x0, tw)), y + hh + 6, tw, bottom - y - hh - 6);
  } else {
    x0 = r(sL + (w - 7 * cw - 6 * gap) / 2); const col = i => r(x0 + i * step), y = r(sT + clamp(h * .012, 6, 14)), dock = r(H - sB - ch - clamp(h * .014, 8, 16)), ty = r(y + ch + Math.max(10, ch * .17));
    for (let i = 0; i < 4; i++) { L.px[FND + i] = col(prefs.left ? 3 + i : i); L.py[FND + i] = y; }
    for (let i = 0; i < 7; i++) { L.px[TAB + i] = col(i); L.py[TAB + i] = ty; }
    const sy = prefs.low ? dock : y, hy = prefs.low ? y : dock;       // the thumb hides the bottom corner, so the stock is at the top and the menu below
    L.py[STOCK] = L.py[WASTE] = sy; L.px[STOCK] = col(prefs.left ? 0 : 6); L.px[WASTE] = prefs.left ? r(col(1) + 2 * wf) : col(5);
    L.colH = dock - ty - Math.max(8, ch * .1); L.toastY = H - dock + 12; L.finY = dock - 62;
    const four = 4 * step - gap, three = 3 * step - gap;
    put('hud', col(prefs.left ? 0 : 4), hy, three, ch); put('tools', col(prefs.left ? 3 : 0), dock, four, ch);
  }
  app.style.setProperty('--z', clamp(cw / (wide ? 68 : 50), .94, 1.55).toFixed(2)); app.style.setProperty('--cw', cw + 'px'); app.classList.toggle('wide', wide); app.classList.toggle('dock', !wide && !prefs.low); app.classList.toggle('left', prefs.left); $('bFinish').style.top = L.finY + 'px';
  const rad = cw * .09 + 'px';
  for (let p = 0; p < PILES; p++) { put('p' + p, L.px[p], L.py[p], cw, ch); $('p' + p).style.borderRadius = rad; }
  for (const id of ['ring', 'ring2']) { const s = $(id).style; s.width = cw + 6 + 'px'; s.height = ch + 6 + 'px'; s.margin = '-3px'; s.borderRadius = `calc(${rad} + 3px)`; }
  $('lift').style.width = cw + 'px'; $('lift').style.borderRadius = rad;
  if (old[0] !== cw || old[1] !== k) {                           // new card size: new bitmaps, painted when next seen
    const pw = Math.round((cw + 2 * L.m) * k), ph = Math.round((ch + 2 * L.m) * k);
    backArt.width = pw; backArt.height = ph; paintBack();
    for (const v of V) halt(v); for (const g of backs.splice(0)) g.remove();
    for (const v of V) { v.el.width = pw; v.el.height = ph; v.el.style.cssText += `;width:${pw / k}px;height:${ph / k}px;margin:-${L.m}px`; v.up = null; }
  }
  if (old[2] !== W || old[3] !== H) snow();
}

// Light snow behind the cards. Each flake is a speck on its own GPU layer: it repaints nothing, and the script wakes only as one lands
let flakes = [];
function snow() {
  const box = $('snow'); box.textContent = ''; flakes = []; if (!prefs.snow || calm.matches) return;
  const n = clamp(Math.round(L.W * L.H / 13000), 14, 44), big = clamp(L.cw / 50, 1, 1.6);
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i'), near = Math.random() ** 1.6, size = (3 + near * 5) * big, ms = (30 - near * 14) * L.H / 760 * 1000;      // nearer flakes are larger and quicker
    el.style.cssText = `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;opacity:${(.4 + near * .3).toFixed(2)}`; box.append(el);
    const f = { down: asleep, fall(from, wait) {                 // one fall, from part way down or after a wait. The next begins as it lands, unless the game is resting
      const x = (i + Math.random()) / n * (L.W + 40) - 20, drift = (Math.random() - .3) * 50, sway = 6 + Math.random() * 14, turns = 1.5 + Math.random() * 1.5, a = Math.random() * 6.283; f.down = false;
      el.animate(Array.from({ length: 25 }, (_, k) => { const t = k / 24; return { transform: `translate3d(${(x + drift * t + Math.sin(a + t * turns * 6.283) * sway).toFixed(1)}px,${(t * (L.H + 24) - 14).toFixed(1)}px,0)` }; }), { duration: ms, delay: wait - from * ms })
        .onfinish = () => { if (!el.isConnected) return; f.down = asleep; if (!asleep) f.fall(0, 0); };
    } };
    flakes.push(f); if (!asleep) f.fall(Math.random(), 0);
  }
}
// Half a minute without a touch and the last flakes land and the deck holds still, so a phone left on the table can rest. Any touch wakes them
let asleep = false, sleepT = 0;
function doze() { asleep = true; }
function wake() {
  clearTimeout(sleepT); sleepT = setTimeout(doze, 30000); if (!asleep) return;
  asleep = false; for (const f of flakes) if (f.down) f.fall(0, Math.random() * 8000); stir();
}
for (const n of ['pointerdown', 'keydown']) addEventListener(n, wake, { capture: true, passive: true });
calm.addEventListener?.('change', () => { snow(); stir(); });

/* ---------- The deck of the day ---------- */
const FIRST = dayNo('2026-12-24'), LAP = DECKS.length;           // one deck a day; after the last, the first comes round again
const deckNo = d => ((d - FIRST) % LAP + LAP) % LAP, lapOf = d => Math.max(0, Math.floor((d - FIRST) / LAP)), pose = i => DECKS[i][2] ?? 1.2;
const beaten = (s, lap) => { let n = 0; for (let i = 0; i < LAP; i++) n += s.beat[FIRST + lap * LAP + i] ? 1 : 0; return n; };
const front = () => last([...document.querySelectorAll('dialog[open]')]), lively = () => prefs.lively && !calm.matches && !asleep && !document.hidden;       // front: the sheet on top, if any
function fit(c, w, h, m, k) {                                    // a bitmap for a card of w by h, with room for its shadow all round
  const W = Math.round((w + 2 * m) * k), H = Math.round((h + 2 * m) * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  c.style.width = W / k + 'px'; c.style.height = H / k + 'px'; c.style.margin = -m + 'px'; return c.getContext('2d', { willReadFrequently: true });
}
// Plays a deck on a canvas, with a pause of at least gap ms between drawings. A slower phone gets longer pauses
const players = [], stir = () => { for (const p of players) p.play(); };
function player(c, gap, on) {
  const p = { c, i: -1, t: 0 }; let x, timer = 0, then = 0; const next = ms => { timer = setTimeout(() => requestAnimationFrame(frame), ms); };
  function frame(t) {
    timer = 0; if (!on()) return; const a = performance.now(); p.t += clamp((t - then) / 1000, 0, .1); then = t;
    drawDeck(x, p.i, p.t, p.w, p.h, p.m, p.k, true); next(clamp((performance.now() - a) * 40, gap, 250));
  }
  p.show = (i, w, h, m, k) => { x = fit(c, w, h, m, k); if (i !== p.i) p.t = pose(i); Object.assign(p, { i, w, h, m, k }); drawDeck(x, i, p.t, w, h, m, k); p.play(); };
  p.play = () => { if (!timer && p.i >= 0 && on()) { then = performance.now(); next(0); } };
  players.push(p); return p;
}
// On the table one moving picture lies over the top card of the stock. The other face-down cards show the same deck standing still
const live = document.createElement('canvas'); live.id = 'live'; live.className = 'c'; live.setAttribute('aria-hidden', 'true'); live.style.visibility = 'hidden';
let worn = -1, deckOn = false; const table = player(live, 42, () => deckOn && lively() && !front());
function paintBack() { if (worn < 0) worn = deckNo(dayNow()); drawDeck(backArt.getContext('2d', { willReadFrequently: true }), worn, pose(worn), L.cw, L.ch, L.m, L.k); table.show(worn, L.cw, L.ch, L.m, L.k); }
function dress() {                                               // put this game's deck on the table; a deal nobody has touched moves on to the new day's
  if (!G.dk || (!G.own && !G.log.length && !G.won)) G.dk = dayNow(); const i = deckNo(G.dk); if (i === worn) return;
  worn = i; paintBack(); for (const v of V) if (v.up === false) v.up = null;
}
function deckUp(s = 1) {                                         // show it whenever a card is at rest there
  const on = !gone && G.piles[STOCK].slice(-3).some(id => !V[id].an && !V[id].hid); if (on !== deckOn) { deckOn = on; live.style.visibility = on ? '' : 'hidden'; }
  live.style.transform = at(L.px[STOCK], L.py[STOCK], 0, s); if (on) table.play();
}

/* ---------- View: 52 small canvases. sync() compares the game with what is on screen and flies the difference ---------- */
const backArt = document.createElement('canvas'), V = [], T = [];
const EASE = 'cubic-bezier(.2,.9,.25,1.02)';                    // a plain curve: Safari hands these to the GPU, but runs linear() springs on the main thread
const at = (x, y, r = 0, s = 1) => `translate3d(${x}px,${y}px,0) rotate(${r}deg) scale(${s})`;
const turned = (x, y, a) => `translate3d(${x}px,${y}px,0) perspective(420px) rotateY(${a}deg)`;
let G = null, gone = false;                                      // gone: the cards have flown off after a win

function place() {                                               // where every card belongs now
  const t = (c, p, x, y, z, up, hide) => { const o = T[c]; o.p = p; o.x = x; o.y = y; o.z = z; o.up = up; o.hide = hide; };
  for (let p = 0; p < PILES; p++) {
    const q = G.piles[p], n = q.length, x = L.px[p]; let y = L.py[p];
    if (p === STOCK) for (let i = 0; i < n; i++) { const e = Math.min(n - 1 - i, 2); t(q[i], p, x + e * 1.5, y + e * 1.5, i + 1, false, n - 1 - i > 2); }
    else if (p === WASTE) for (let i = 0; i < n; i++) { const e = Math.min(n - 1 - i, 2); t(q[i], p, x - e * L.wx, y - e * L.wy, i + 1, true, n - 1 - i > 3); }
    else if (p < TAB) for (let i = 0; i < n; i++) t(q[i], p, x, y, i + 1, true, i < n - 2);
    else {
      const d = G.dn[p - TAB], open = n - 1 - d; let down = L.down, up = L.up;
      if (open > 0 && d * down + open * up + L.ch > L.colH) { up = Math.max(L.ch * .2, (L.colH - L.ch - d * down) / open); if (d * down + open * up + L.ch > L.colH) down = Math.max(3, (L.colH - L.ch - open * up) / d); }
      for (let i = 0; i < n; i++) { t(q[i], p, x, L.r(y), i + 1, i >= d, false); y += i < d ? down : up; }
    }
  }
}
function paint(v, up) {
  if (up) drawFace(v.c, v.id, L.cw, L.ch, L.m, L.k, prefs.four);
  else { v.c.setTransform(1, 0, 0, 1, 0, 0); v.c.clearRect(0, 0, backArt.width, backArt.height); v.c.drawImage(backArt, 0, 0); }
  v.up = up;
}
function rest(v) {                                               // settle: final layer order, hide what is covered
  const t = T[v.id], s = v.el.style; s.zIndex = t.z; v.side = t.up;
  if (t.hide !== v.hid) { v.hid = t.hide; s.visibility = t.hide ? 'hidden' : ''; }
  if (!t.hide && v.up !== t.up) paint(v, t.up);
}
const backs = [];                                                // spare card backs, lent out while a card turns over
function spare(now) {                                           // now: copy the moving picture as it is this instant
  let g = backs.pop();
  if (!g) { g = document.createElement('canvas'); g.className = 'c'; g.width = backArt.width; g.height = backArt.height; g.style.cssText = V[0].el.style.cssText; g.setAttribute('aria-hidden', 'true'); g.worn = -1; $('piles').append(g); }
  g.style.visibility = '';
  if (now || g.worn !== worn) { const c = g.getContext('2d', { willReadFrequently: true }); c.clearRect(0, 0, g.width, g.height); c.drawImage(now ? live : backArt, 0, 0); g.worn = now ? -1 : worn; } return g;
}
function halt(v) {
  if (v.an) { v.an.onfinish = null; v.an.cancel(); v.an = null; }
  if (v.gh) { v.ga.cancel(); if (backs.length < 9) { v.gh.style.visibility = 'hidden'; backs.push(v.gh); } else v.gh.remove(); v.gh = v.ga = null; }
}
function put(v) { const t = T[v.id]; halt(v); v.x = t.x; v.y = t.y; v.r = 0; v.s = 1; v.el.style.transform = at(t.x, t.y); rest(v); }
function view(v) {                                               // where a card is on screen this instant, and which side shows
  if (!v.an) return { x: v.x, y: v.y, r: v.r, s: v.s, up: v.hid || v.up === null ? v.side : v.up };
  const late = !v.gh || (v.an.currentTime ?? 0) >= v.mid, m = new DOMMatrixReadOnly(getComputedStyle(v.gh && late !== v.side ? v.gh : v.el).transform);
  return { x: m.m41, y: m.m42, r: 0, s: 1, up: late ? v.side : !v.side };
}
function fly(v, delay, ms) {
  const t = T[v.id], { x, y, r, s, up } = view(v), dx = t.x - x, dy = t.y - y, st = v.el.style, flip = up !== t.up, z = 200 + t.z; halt(v);
  const d = (ms || clamp(190 + Math.hypot(dx, dy) * .22, 220, 400)) + (flip ? 40 : 0), side = flip || t.up;
  if (v.up !== side) paint(v, side);                             // while it turns, the card itself carries the face and a spare carries the back
  if (v.hid) { v.hid = false; st.visibility = ''; }
  v.side = t.up; v.x = t.x; v.y = t.y; v.r = 0; v.s = 1; st.zIndex = z; st.transform = at(t.x, t.y);
  if (flip) {                                                    // both halves run on the GPU: one side turns away, then the other turns in
    const mx = x + dx * .5, my = y + dy * .5 - (dx || dy ? L.ch * .1 : 0), away = turned(mx, my, 90), near = turned(mx, my, -90), how = { duration: d, delay, fill: 'backwards' };
    const first = [{ transform: turned(x, y, 0), easing: 'cubic-bezier(.5,.1,.9,.6)' }, { transform: away, offset: .45 }, { transform: away }], second = [{ transform: near }, { transform: near, offset: .45, easing: 'cubic-bezier(.1,.45,.35,1)' }, { transform: turned(t.x, t.y, 0) }];
    const g = v.gh = spare(t.p === STOCK || Math.abs(x - L.px[STOCK]) + Math.abs(y - L.py[STOCK]) < 6); g.style.zIndex = z; g.style.transform = t.up ? away : at(t.x, t.y); v.mid = delay + d * .45;
    v.ga = g.animate(t.up ? first : second, how); v.an = v.el.animate(t.up ? second : first, how);
  } else v.an = v.el.animate([{ transform: at(x, y, r, s) }, { transform: at(t.x, t.y) }], { duration: d, delay, easing: EASE, fill: 'backwards' });
  const a = v.an; a.onfinish = () => { if (v.an === a) { v.an = null; rest(v); halt(v); if (t.p === STOCK) deckUp(); } };
}
function sync(o = {}) {
  if (gone) return 0; place(); const go = [], still = o.now || calm.matches;
  for (const v of V) {
    const t = T[v.id], far = Math.abs(v.x - t.x) + Math.abs(v.y - t.y), odd = !t.hide && (v.an || v.hid || v.up === null ? v.side : v.up) !== t.up;
    if (far < .01 && !odd && v.r === 0 && v.s === 1) { if (!v.an) rest(v); continue; }
    if (still || (v.hid && (t.hide || t.p === STOCK)) || (far < 5 && !odd && v.s === 1)) put(v); else go.push(v);
  }
  if (go.length) {
    go.sort((a, b) => T[a.id].z - T[b.id].z || T[a.id].p - T[b.id].p);
    const run = {}; go.forEach((v, i) => { const t = T[v.id], flipIn = t.p >= TAB && t.up && v.side === false && !o.deal; run[t.p] = (run[t.p] ?? -1) + 1; fly(v, o.deal ? i * 24 : flipIn ? 110 : run[t.p] * 14, o.ms); });
  }
  $('p0').classList.toggle('spent', !G.piles[STOCK].length && !G.piles[WASTE].length);
  deckUp(); dawn(); clearTimeout(ariaT); ariaT = setTimeout(aria, 90); return go.length;
}

// The sky follows the foundations. One repaint after a card has landed, never while one is moving
let lit = -1, dawnT = 0;
function dawn(ms = 260) { if (!dawnT && Math.abs(upCount(G) / 52 - lit) > .001) dawnT = setTimeout(() => { dawnT = 0; if (D) return dawn(200); lit = upCount(G) / 52; tint(lit); }, ms); }

/* ---------- Sound (synthesised, no files) and vibration ---------- */
let AC = null, hiss = null, awake = false;                       // browsers allow sound only after a touch or a key
for (const n of ['pointerup', 'keydown', 'click']) document.addEventListener(n, () => { awake = true; }, { capture: true, passive: true });
document.addEventListener('pointerdown', () => setTimeout(tune), { capture: true, once: true });       // set up while the first finger is still down
function tune() {
  if (AC || !prefs.snd) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';       // play along with the person's own music
    AC = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); hiss = AC.createBuffer(1, AC.sampleRate / 5 | 0, AC.sampleRate);
    const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { }
}
function snd(kind, n = 0, wait = 0) {
  if (!prefs.snd || !awake) return;
  try {
    tune(); if (AC.state !== 'running') AC.resume();
    const t0 = AC.currentTime + wait, out = (g, t, v, len) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(AC.destination); };
    const puff = (t, f, q, v, len) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); out(g, t, v, len); s.start(t, Math.random() * .08, len + .02); };
    const tone = (t, f, v, len, type = 'sine') => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; o.connect(g); out(g, t, v, len); o.start(t); o.stop(t + len + .02); };
    const card = t => { puff(t, 1900, .8, .3, .045); tone(t, 165, .12, .06); };
    if (kind === 'lift') puff(t0, 4200, 1.2, .1, .03);
    if (kind === 'card') card(t0);
    if (kind === 'flip') { puff(t0, 3000, .7, .16, .06); card(t0 + .1); }
    if (kind === 'deal') for (let i = 0; i < 28; i++) puff(t0 + .12 + i * .024, 2200 + i % 5 * 160, .9, .15, .035);
    if (kind === 'no') { tone(t0, 150, .13, .07, 'triangle'); tone(t0 + .09, 125, .13, .09, 'triangle'); }
    if (kind === 'up') { card(t0); const f = 349.2 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][n] / 12); tone(t0 + .02, f, .1, .5); tone(t0 + .02, f * 3, .018, .22); }
    if (kind === 'win') [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => { const f = 349.2 * 2 ** (s / 12); tone(t0 + i * .11, f, .11, 1.1); tone(t0 + i * .11, f * 2, .03, .7); });
  } catch { }
}
const buzzes = 'vibrate' in navigator, taps = !buzzes && 'switch' in HTMLInputElement.prototype;
function buzz(ms) {
  if (!prefs.hap) return;
  try {
    if (buzzes) navigator.vibrate(ms);
    else if (taps) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.style.display = 'none'; l.append(i); document.head.append(l); l.click(); l.remove(); }  // iOS ticks when a switch flips
  } catch { }
}

/* ---------- Playing ---------- */
let busy = false, redo = [], plan = null, afterT = 0, touched = false;
const clock = {
  on: 0, timer: 0,
  start() { if (!this.on && G && !G.won && G.log.length && !document.hidden && !document.querySelector('dialog[open]')) { this.on = performance.now(); this.tick(); } },
  stop() { if (this.on) { G.t = this.now(); this.on = 0; clearTimeout(this.timer); } },
  now() { return G.t + (this.on ? performance.now() - this.on : 0); },
  tick() { showTime(); this.timer = setTimeout(() => this.tick(), 1005 - this.now() % 1000); }
};
const mmss = ms => { const s = ms / 1000 | 0, h = s / 3600 | 0, m = (s / 60 | 0) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
function showTime() { const s = mmss(clock.now()); if ($('time').textContent !== s) $('time').textContent = s; }
function hud() {
  const n = G.log.length; showTime(); $('moves').textContent = `${n} ${n === 1 ? 'move' : 'moves'}`; $('bUndo').setAttribute('aria-disabled', !n);
}
let saveT = 0;                                                   // saving waits until the card is on its way; leaving the page saves at once
function persist() { clearTimeout(saveT); saveT = setTimeout(persistNow, 90); }
function persistNow() { clearTimeout(saveT); G.at = Date.now(); save = G.won ? null : pack(G); if (save) save.t = Math.round(clock.now()); keep(); if (touched) cloud.soon(); }     // an untouched deal stays on this device

function commit(code) {                                          // a player's move is done: record it, show it, then tidy up
  letFall(); clearTimeout(afterT); touched = true; G.log.push(code); redo = []; clock.start(); quiet(); sync(); hud(); persist(); afterT = setTimeout(after, 210);
}
function after() {
  if (D) { afterT = setTimeout(after, 120); return; }            // never tidy up while a card is in the hand
  if (prefs.auto && !G.won) { const s = collect(G); if (s) { G.log[G.log.length - 1] += s; sync(); each4(s).forEach((c, i) => snd('up', G.piles[+c[1]].length - 1, i * .06)); say(each4(s).map(c => cardName(last(G.piles[+c[1]]))).join(', ') + ' sent up'); persist(); } }
  if (upCount(G) === 52) return setTimeout(win, calm.matches ? 0 : 380);
  check();
}
function check() {
  const f = canFinish(G); if (f === $('bFinish').hidden) $('bFinish').hidden = !f;
  if (!f && G.log.length && !G.told && !usefulMove(G)) { G.told = true; stuck('No moves left.'); }
}
function turn() {
  const s = G.piles[STOCK], w = G.piles[WASTE];
  if (!s.length && !w.length) return nope(STOCK);
  const over = !s.length; commit(over ? op(G, WASTE, STOCK, w.length) : op(G, STOCK, WASTE, Math.min(G.draw, s.length)));
  snd(over ? 'lift' : 'flip'); buzz(6); say(over ? 'Stock turned over' : cardName(last(G.piles[WASTE])));
}
function move(p, i, t) {
  const c = G.piles[p][i], n = G.piles[p].length - i, under = last(G.piles[t]); if (n < 1 || !fits(G, c, t, n)) return sync();
  if (p >= FND && p < TAB) (G.kept ||= new Set()).add(c); else G.kept?.delete(c);        // a card taken back down stays down
  if (plan) { if (plan[0] && plan[0].c === c && plan[0].p === t) plan.shift(); else plan = null; }
  const code = op(G, p, t, n); commit(code); snd(t < TAB ? 'up' : 'card', rank(c), .09); buzz(t < TAB ? 14 : 8);
  say(`${cardName(c)} ${t < TAB ? 'to its foundation' : under === undefined ? `to column ${t - TAB + 1}` : `onto ${cardName(under)}`}${code[3] === '1' ? `. ${cardName(last(G.piles[p]))} turned up` : ''}`);
}
function tap(p, i) {                                             // forgiving: if this card cannot go, try the rest of its run
  if (busy || G.won) return;
  if (p === STOCK) return turn();
  const q = G.piles[p]; if (!q.length || i < 0 || (p >= FND && p < TAB)) return;
  const tries = [i]; if (p >= TAB) { for (let j = i - 1; j >= G.dn[p - TAB]; j--) tries.push(j); for (let j = i + 1; j < q.length; j++) tries.push(j); }
  for (const j of tries) { const t = bestTarget(G, p, j); if (t >= 0) return move(p, j, t); }
  nope(p, i);
}
function nope(p, i = -1) {
  snd('no'); buzz([10, 40, 10]); if (i < 0 || calm.matches) return;
  for (const c of G.piles[p].slice(i)) { const v = V[c]; if (!v.an) v.el.animate([0, -5, 5, -3, 3, 0].map(d => ({ transform: at(v.x + d, v.y) })), { duration: 260 }); }
}
function undo(k = 1) {
  k = Math.min(k, G.log.length); if (busy || G.won || !k) return false;
  letFall(); clearTimeout(afterT); plan = null; touched = true; G.told = false; for (let i = 0; i < k; i++) { const s = G.log.pop(); unstep(G, s); redo.push(s); }
  quiet(); sync(); hud(); persist(); snd('card'); buzz(6); say(k > 1 ? `Went back ${k} moves` : 'Undone'); $('bFinish').hidden = !canFinish(G); return true;
}
function again() {
  if (busy || G.won || !redo.length) return;
  letFall(); const s = redo.pop(), r = redo; for (const c of each4(s)) op(G, parseInt(c[0], 36), parseInt(c[1], 36), parseInt(c[2], 36)); commit(s); redo = r; snd('card');
}
function finish() {
  if (busy || !canFinish(G)) return;
  letFall(); busy = true; clearTimeout(afterT); quiet(); $('bFinish').hidden = true; clock.start(); let code = ''; const g = G;
  (function step() {
    if (G !== g) return; const s = finishStep(G); code += s; sync({ ms: 300 }); const f = +s[s.length - 3]; snd('up', G.piles[f].length - 1, .05); buzz(6);
    if (upCount(G) < 52) return setTimeout(step, calm.matches ? 0 : 78);
    G.log.push(code); hud(); busy = false; setTimeout(win, calm.matches ? 0 : 420);
  })();
}

const grade = (deal, draw) => { if (deal > 8192) return 0; const s = grade[draw] ||= atob(GRADES[draw]); return s.charCodeAt(deal - 1 >> 2) >> (deal - 1 & 3) * 2 & 3; };
function pick(level, draw) {
  if (!level) return 8193 + (Math.random() * 991800 | 0);
  let d; do d = 1 + (Math.random() * 8192 | 0); while (grade(d, draw) !== level || d === G?.deal); return d;
}
function daily(day, draw) { let d = Math.imul(day + 77, 2654435761) >>> 0; do d = d + 0x5bd1 >>> 0; while (![1, 2].includes(grade(d % 8192 + 1, draw))); return d % 8192 + 1; }

function begin(deal, draw, { day = '', dk = dayNow(), own = false, rep = false, same = false } = {}) {
  letFall(); endShow(); gone = false; quiet(); clearTimeout(afterT); clock.stop(); $('bFinish').hidden = true;
  if (G && !G.won && G.log.length && !same && !G.rep) queue.push({ d: G.draw, w: 0 });
  const spread = G && G.piles[STOCK].length < 52; plan = null; redo = []; busy = true; touched = true;
  G = Object.assign(gathered(deal, draw), { day, dk, own, rep }); dress(); sync({ ms: 260 }); hud();
  setTimeout(() => { layOut(G); busy = false; persist(); sync({ deal: true }); snd('deal'); say(`New deal, draw ${draw}`); }, spread && !calm.matches ? 330 : 40);
}
function resume(g, quick) { letFall(); gone = false; clearTimeout(afterT); clock.stop(); G = g; plan = null; redo = []; if (!G.dk && G.day) G.dk = dayNo(G.day); dress(); sync({ now: quick }); hud(); $('bFinish').hidden = !canFinish(G); }

/* ---------- Hints ---------- */
let worker = null, askNo = 0, thinking = false, inPage = null; const waiting = new Map();
function ask(g, nodes, ms) {
  const s = copy(g);
  if (worker === null) try {
    worker = new Worker(URL.createObjectURL(new Blob([`const solve=(${makeSolver})();onmessage=e=>postMessage([e.data[0],solve(e.data[1],e.data[2],e.data[3])])`], { type: 'text/javascript' })));
    worker.onmessage = e => { const f = waiting.get(e.data[0]); waiting.delete(e.data[0]); f && f(e.data[1]); };
    worker.onerror = () => { worker = false; for (const f of waiting.values()) f(null); waiting.clear(); };
  } catch { worker = false; }
  if (!worker) { inPage ||= makeSolver(); return Promise.resolve(inPage(s, 15000, 250)); }
  return new Promise(ok => { waiting.set(++askNo, ok); worker.postMessage([askNo, s, nodes, ms]); }).then(r => r || ask(g, nodes, ms));
}
function nextStep() {                                            // the plan's next move, if it is still on
  while (plan?.length) {
    const { c, p: t, n } = plan[0], p = G.piles.findIndex(q => q.includes(c)), q = G.piles[p], i = q.indexOf(c);
    if (p === t) { plan.shift(); continue; }
    if (p === STOCK || (p === WASTE && last(q) !== c)) return { turn: true };
    if (q.length - i === n && (p < TAB || i >= G.dn[p - TAB]) && fits(G, c, t, n)) return { c, p, i, t };
    plan = null;
  }
  return null;
}
async function hint() {
  if (busy || G.won || thinking) return;
  if (!$('bFinish').hidden) { quiet(); return toast('Every card is free. Auto-finish will do the rest.'); }
  let s = nextStep();
  if (!s) {
    thinking = true; $('bHint').classList.add('busy'); const g = G, n = G.log.length, r = await ask(G, 150000, 1000);
    thinking = false; $('bHint').classList.remove('busy'); if (G !== g || G.log.length !== n || busy) return;
    plan = r.path; s = nextStep(); if (!s) return stuck('No win found from here.');
  }
  quiet();
  if (s.turn) { ring('ring', L.px[STOCK], L.py[STOCK]); toast(G.piles[STOCK].length ? 'Turn the stock' : 'Turn the stock over'); return; }
  const [x, y] = landing(s.t), run = G.piles[s.p].slice(s.i), v0 = V[run[0]], under = last(G.piles[s.t]), dx = (x - v0.x) * .22, dy = (y - v0.y) * .22;
  ring('ring', x, y); if (calm.matches) ring('ring2', v0.x, v0.y);
  else for (const c of run) { const v = V[c]; v.el.style.zIndex = 200 + T[c].z; v.el.animate([0, 1, 0, 1, 0].map(k => ({ transform: at(v.x + dx * k, v.y + dy * k), easing: 'ease-in-out' })), { duration: 1150 }).onfinish = () => { if (!v.an && !(D && D.run.includes(v))) rest(v); }; }
  toast(s.t < TAB ? `${cardName(s.c)} goes up` : under === undefined ? `${cardName(s.c)} to the empty column` : `${cardName(s.c)} onto ${cardName(under)}`);
}
async function wayBack() {                                       // the fewest moves to undo before a win is in reach again
  const n = G.log.length, sure = grade(G.deal, G.draw) > 0, wins = async (k, nodes) => { const t = copy(G); for (let i = 1; i <= k; i++) unstep(t, G.log[n - i]); return !!(await ask(t, nodes, 450)).path; };
  const log = G.log.slice(); let lo = 0, hi = 0; if (!n) return 0;
  for (let k = 1; ; k *= 2) { hi = Math.min(k, n); if (await wins(hi, 50000) || (hi === n && sure)) break; if (hi === n || G.log.length !== log.length) return 0; lo = hi; }
  while (hi - lo > 1) { const m = hi + lo >> 1; if (G.log.length !== n) return 0; if (await wins(m, 25000)) hi = m; else lo = m; }
  return hi;
}
async function stuck(why) {
  const g = G, n = G.log.length, same = () => G === g && G.log.length === n && !busy;
  if (n) { toast(why + ' Looking for a way back…', [], 0); thinking = true; $('bHint').classList.add('busy'); }
  const k = await wayBack(); thinking = false; $('bHint').classList.remove('busy'); if (!same()) return;
  toast(why, k ? [[`Go back ${k} ${k > 1 ? 'moves' : 'move'}`, () => undo(k)]] : [...(n ? [['Restart', restart]] : []), ['New game', openNew]], 0);
}
function restart() { begin(G.deal, G.draw, { day: G.day, dk: G.dk, own: G.own || G.dk !== dayNow(), rep: G.rep || G.won, same: true }); }

function landing(p) { const q = G.piles[p]; if (p < TAB || !q.length) return [L.px[p], L.py[p]]; const t = T[last(q)]; return [t.x, t.y]; }
function ring(id, x, y) { const s = $(id).style; s.transform = `translate3d(${x}px,${y}px,0)`; s.opacity = 1; }
let toastT = 0;
function toast(msg, acts = [], ms = 2400) {
  const t = $('toast'); t.textContent = msg; t.style.bottom = L.toastY + ($('bFinish').hidden || L.wide ? 0 : 62) + 'px';
  for (const [label, fn] of acts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { quiet(); fn(); }; t.append(b); }
  t.classList.add('on'); clearTimeout(toastT); if (ms) toastT = setTimeout(quiet, ms);
}
function quiet() { clearTimeout(toastT); $('toast').classList.remove('on'); $('ring').style.opacity = $('ring2').style.opacity = 0; }
function say(s) { $('say').textContent = s; }

/* ---------- Touch: one finger, positions read from the layout, never from the page ---------- */
let D = null;
function hit(x, y) {
  const near = (x0, y0, w, h, e) => x >= x0 - e && x <= x0 + w + e && y >= y0 - e && y <= y0 + h + e, g = L.gap / 2 + 1;
  if (near(L.px[STOCK], L.py[STOCK], L.cw, L.ch, Math.max(g, 5))) return { p: STOCK, i: -1 };
  if (near(L.px[WASTE] - 2 * L.wx, L.py[WASTE] - 2 * L.wy, L.cw + 2 * L.wx, L.ch + 2 * L.wy, g)) return { p: WASTE, i: G.piles[WASTE].length - 1 };
  for (let p = FND; p < TAB; p++) if (near(L.px[p], L.py[p], L.cw, L.ch, g)) return { p, i: G.piles[p].length - 1 };
  for (let p = TAB; p < PILES; p++) {
    const q = G.piles[p]; if (x < L.px[p] - g || x > L.px[p] + L.cw + g || y < L.py[p] - 8) continue;
    if (!q.length) return y <= L.py[p] + L.ch ? { p, i: -1 } : null;
    if (y > T[last(q)].y + L.ch * 1.3) return null;
    let i = q.length - 1; while (i > 0 && y < T[q[i]].y) i--; return { p, i: Math.max(i, G.dn[p - TAB]) };        // hidden cards act as the handle of their run
  }
  return null;
}
app.addEventListener('pointerdown', e => {
  if (D || !e.isPrimary || e.button || busy || !G || G.won || e.target.closest('button')) return;
  const h = hit(e.clientX, e.clientY); quiet(); if (!h) return;
  const q = G.piles[h.p], run = h.p === STOCK || h.i < 0 ? [] : q.slice(h.i).map(c => V[c]), c0 = run[0] && T[run[0].id];
  D = { ...h, run, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, ox: c0 ? e.clientX - c0.x : 0, oy: c0 ? e.clientY - c0.y : 0, t: e.timeStamp, vx: 0, vy: 0, touch: e.pointerType !== 'mouse', go: false, raf: 0 };
  try { app.setPointerCapture(e.pointerId); } catch { }
  const press = h.p === STOCK ? (q.length ? [V[last(q)]] : []) : run;           // answer the finger at once
  D.press = press.filter(v => !v.an); for (const v of D.press) { v.s = 1.045; v.el.style.transform = at(v.x, v.y, 0, 1.045); } if (h.p === STOCK && D.press.length) deckUp(1.045);
});
app.addEventListener('pointermove', e => {
  if (!D || e.pointerId !== D.id) return;
  const dt = Math.max(1, e.timeStamp - D.t), a = Math.min(1, dt / 45); D.vx += ((e.clientX - D.x) / dt - D.vx) * a; D.vy += ((e.clientY - D.y) / dt - D.vy) * a;
  D.x = e.clientX; D.y = e.clientY; D.t = e.timeStamp;
  if (!D.go) {
    if (!D.run.length || Math.hypot(D.x - D.sx, D.y - D.sy) < (D.touch ? 8 : 4)) return;
    D.go = true; D.up = 0; D.tilt = 0; D.last = 0; D.c = D.run[0].id; D.step = D.run.length > 1 ? Math.min(L.up, (L.H * .5) / D.run.length) : 0;
    D.ok = []; for (let p = FND; p < PILES; p++) if (p !== D.p && fits(G, D.c, p, D.run.length)) D.ok.push(p);
    for (const [i, v] of D.run.entries()) { const n = view(v); halt(v); v.x = n.x; v.y = n.y; if (v.up !== true) paint(v, true); v.el.style.zIndex = 400 + i; }
    $('lift').style.height = (D.run.length - 1) * D.step + L.ch + 'px'; $('lift').style.opacity = 1; snd('lift'); buzz(5);
  }
  if (!D.raf) D.raf = requestAnimationFrame(follow);
});
function follow(t) {                                             // the first card stays under the finger; the rest of the run trails it
  if (!D) return; const dt = clamp(t - (D.last || t - 16), 4, 40), soft = calm.matches ? 1 : 1 - .7 ** (dt / 16.7), lag = calm.matches ? 1 : 1 - .32 ** (dt / 16.7); D.last = t;
  D.up += ((D.touch ? L.ch * .3 : 0) - D.up) * soft;             // clear of the fingertip
  const x = D.x - D.ox, y = D.y - D.oy - D.up, v0 = D.run[0], lean = calm.matches ? 0 : clamp((x - v0.x) / dt * 7, -7, 7); D.tilt += (lean - D.tilt) * soft * .5;
  let rest = Math.abs(D.tilt) + Math.abs(x - v0.x) + Math.abs(y - v0.y);
  D.run.forEach((v, i) => {
    if (!i) { v.x = x; v.y = y; } else { const b = D.run[i - 1], nx = v.x + (b.x - v.x) * lag, ny = v.y + (b.y + D.step - v.y) * lag; rest += Math.abs(nx - v.x) + Math.abs(ny - v.y); v.x = nx; v.y = ny; }
    v.r = D.tilt; v.s = 1.05; v.el.style.transform = at(v.x, v.y, v.r, 1.05);
  });
  $('lift').style.transform = at(x, y, D.tilt, 1.02);
  const o = over(D); if (o !== D.over) { D.over = o; if (o >= 0) ring('ring', ...landing(o)); else $('ring').style.opacity = 0; }
  D.raf = rest > .3 ? requestAnimationFrame(follow) : 0;
}
function over(d) {                                               // the legal pile this run covers most, or -1
  const v = d.run[0], cover = p => { const w = Math.min(v.x, L.px[p]) + L.cw - Math.max(v.x, L.px[p]), y0 = L.py[p], y1 = (p < TAB ? y0 : landing(p)[1]) + L.ch * (p < TAB ? 1 : 1.6), h = Math.min(v.y + L.ch, y1) - Math.max(v.y, y0); return w > 0 && h > 0 ? w * h : 0; };
  let best = -1, most = Math.max(L.cw * L.ch * .1, d.p >= TAB ? cover(d.p) : 0); for (const p of d.ok) { const c = cover(p); if (c > most) { most = c; best = p; } } return best;
}
function letFall() { if (D) { cancelAnimationFrame(D.raf); D = null; $('lift').style.opacity = 0; $('ring').style.opacity = 0; } }
function drop(e) {
  if (!D || e.pointerId !== D.id) return; const d = D; D = null; cancelAnimationFrame(d.raf); $('lift').style.opacity = 0; $('ring').style.opacity = 0;
  if (!d.go) { const before = G.log.length; if (e.type === 'pointerup') tap(d.p, d.i); if (G.log.length === before) { for (const v of d.press) if (!v.an) put(v); deckUp(); } return; }
  let t = -1;
  if (e.type === 'pointerup') {
    t = over(d); const v = Math.hypot(d.vx, d.vy);
    if (t < 0 && v > .55 && e.timeStamp - d.t < 70) {            // a flick: the legal pile most nearly in its path
      let best = .9; for (const p of d.ok) { const [x, y] = landing(p), dx = x - d.run[0].x, dy = y - d.run[0].y, c = (dx * d.vx + dy * d.vy) / (Math.hypot(dx, dy) * v || 1); if (c > best) { best = c; t = p; } }
    }
  }
  if (t >= 0) move(d.p, d.i, t); else { sync(); snd('card', 0, .1); }
}
for (const n of ['pointerup', 'pointercancel']) app.addEventListener(n, drop);
// A real finger announces itself with a pointer event first. A screen reader's tap does not, and must go on to become a click
let finger = false, lastUp = -1e9;
app.addEventListener('pointerdown', e => { finger = e.pointerType !== 'mouse'; }, true);
app.addEventListener('pointerup', () => { lastUp = performance.now(); }, true);
app.addEventListener('touchstart', e => { if (finger && e.cancelable && !e.target.closest('button')) e.preventDefault(); finger = false; }, { passive: false });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

/* ---------- Keyboard and screen readers ---------- */
let ariaT = 0, spot = null, K = null;
function spots() {
  const o = []; for (let p = 0; p < PILES; p++) {
    const q = G.piles[p], one = (i, el, t) => o.push({ p, i, el, x: t ? t.x : L.px[p], y: t ? t.y : L.py[p] });
    if (p === STOCK || !q.length) one(-1, $('p' + p)); else for (let i = p < TAB ? q.length - 1 : G.dn[p - TAB]; i < q.length; i++) one(i, V[q[i]].el, T[q[i]]);
  } return o;
}
function aria() {
  const label = p => {
    const q = G.piles[p], n = q.length;
    if (p === STOCK) return n ? `Stock, ${n} ${n > 1 ? 'cards' : 'card'}. Turn ${G.draw === 1 ? 'a card' : 'three cards'}` : G.piles[WASTE].length ? 'Stock is empty. Turn it over' : 'Stock is empty';
    if (p === WASTE) return n ? `Waste, ${n} ${n > 1 ? 'cards' : 'card'}` : 'Waste, empty';
    if (p < TAB) return `${SUITS[p - FND]} foundation, ${n ? 'up to ' + RANKS[n - 1] : 'empty'}`;
    return `Column ${p - TAB + 1}, ${n ? `${G.dn[p - TAB]} face down` : 'empty'}`;
  };
  for (let p = 0; p < PILES; p++) {
    const el = $('p' + p), q = G.piles[p], from = p === STOCK ? q.length : p < TAB ? q.length - 1 : G.dn[p - TAB], own = q.slice(Math.max(0, from)).map(c => 'c' + c).join(' '), l = label(p);
    if (el.ariaLabel !== l) el.setAttribute('aria-label', l); if ((el.getAttribute('aria-owns') || '') !== own) { if (own) el.setAttribute('aria-owns', own); else el.removeAttribute('aria-owns'); }
    q.forEach((c, i) => { const e = V[c].el, h = i < from; if (V[c].mute !== h) { V[c].mute = h; if (h) e.setAttribute('aria-hidden', 'true'); else e.removeAttribute('aria-hidden'); } });
  }
  const s = spots(); if (!s.some(o => o.el === spot)) { const lost = spot && document.activeElement === document.body && app.classList.contains('keys'); aim(s[0].el); if (lost) spot.focus({ preventScroll: true }); }
}
function aim(el) { if (spot) spot.tabIndex = -1; spot = el; el.tabIndex = 0; }
function letGo() { K = null; $('ring').style.opacity = 0; }
app.addEventListener('focusin', e => { if (e.target.matches('.c,.slot')) aim(e.target); });
app.addEventListener('click', e => { if (!e.target.matches('.c,.slot') || performance.now() - lastUp < 400) return; const s = spots().find(o => o.el === e.target); if (s) tap(s.p, s.i); });
app.addEventListener('keydown', e => {
  if (!e.target.matches('.c,.slot')) return; app.classList.add('keys');
  const s = spots(), me = s.find(o => o.el === e.target), dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!me) return;
  if (dir && K) { K.k = (K.k + (dir[0] + dir[1] > 0 ? 1 : K.ok.length - 1)) % K.ok.length; }
  else if (dir) { let b = null, m = 1e9; for (const o of s) { const dx = o.x - me.x, dy = o.y - me.y, on = dx * dir[0] + dy * dir[1], off = Math.abs(dir[0] ? dy : dx); if (on > 2 && on + off * 2.4 < m) { m = on + off * 2.4; b = o; } } if (b) b.el.focus({ preventScroll: true }); }
  else if (e.key === 'Escape' && K) letGo();
  else if (e.key === 'Enter' || e.key === ' ') {
    if (K) { const k = K; letGo(); move(k.p, k.i, k.ok[k.k]); }
    else if (e.key === 'Enter' || me.p === STOCK) tap(me.p, me.i);
    else if (me.i >= 0) { const c = G.piles[me.p][me.i], n = G.piles[me.p].length - me.i, ok = []; for (let p = FND; p < PILES; p++) if (p !== me.p && fits(G, c, p, n)) ok.push(p); if (ok.length) K = { p: me.p, i: me.i, ok, k: 0 }; else { nope(me.p, me.i); say(`${cardName(c)} has nowhere to go`); } }
  } else return;
  e.preventDefault(); if (K) { ring('ring', ...landing(K.ok[K.k])); const u = last(G.piles[K.ok[K.k]]); say(`Holding ${cardName(G.piles[K.p][K.i])}. ${K.ok[K.k] < TAB ? 'Foundation' : u === undefined ? `Column ${K.ok[K.k] - TAB + 1}, empty` : `Onto ${cardName(u)}`}. Space to drop, arrows for ${K.ok.length > 1 ? 'another place' : 'nothing else'}`.replace(', arrows for nothing else', '')); }
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input') || document.querySelector('dialog[open]') || !G) return; const k = e.key.toLowerCase(), z = e.ctrlKey || e.metaKey;
  if (z && k === 'z') { e.shiftKey ? again() : undo(); e.preventDefault(); } else if (z && k === 'y') { again(); e.preventDefault(); } else if (z || e.altKey) return;
  else if (k === 'u') undo(); else if (k === 'h') hint(); else if (k === 'd') { if (!busy && !G.won) turn(); } else if (k === 'n') openNew();
});

/* ---------- Winning ---------- */
let show = 0;
function win() {
  if (G.won || upCount(G) < 52) return; clock.stop(); G.won = true; quiet(); hud(); const old = stats(), was = old[G.draw], m = G.log.length, r = { d: G.draw, w: 1, t: Math.round(G.t), m, day: G.day, dk: G.dk };
  if (!G.rep) queue.push(r); persistNow(); const all = stats(), s = all[G.draw], best = [!G.rep && was.w > 0 && r.t < was.t, !G.rep && was.w > 0 && m < was.m];
  $('nWon').textContent = `Deal ${G.deal}, draw ${G.draw}${grade(G.deal, G.draw) ? ', ' + LEVELS[grade(G.deal, G.draw)] : ''}${G.day ? '. Today’s deal is done.' : ''}${G.rep ? '. Replays don’t count in your stats.' : ''}`;
  $('wonFigs').innerHTML = [[best[0] ? 'Best time yet' : 'Time', mmss(G.t), best[0]], [best[1] ? 'Fewest moves yet' : 'Moves', m, best[1]], ['Wins in a row', s.s, false]].map(([a, b, c]) => `<div${c ? ' class="best"' : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const i = deckNo(G.dk), n = beaten(all, lapOf(G.dk)), won = all.beat[G.dk], first = won && !old.beat[G.dk];
  prize.show(i, 54, 77, 3, L.k); $('rWon').classList.toggle('beat', !!won); $('rWon').querySelector('b').textContent = DECKS[i][0] + (first ? ' beaten' : ''); $('rWon').querySelector('small').textContent = n === LAP ? `All ${LAP} decks beaten` : `${n} of ${LAP} decks beaten`;
  snd('win'); buzz([20, 60, 20, 60, 40]); say(first ? `You won, and beat the ${DECKS[i][0]} deck` : 'You won');
  sync({ now: true }); if (calm.matches) return $('dWon').showModal(); cascade();
}
function cascade() {                                             // the old bouncing cards: nothing is erased, so each frame draws only the cards in flight
  const c = document.createElement('canvas'), k = Math.min(2, L.k), x = c.getContext('2d'); c.id = 'fx'; c.width = L.W * k; c.height = L.H * k; c.setAttribute('aria-hidden', 'true'); app.append(c);
  const pile = [0, 1, 2, 3].map(s => G.piles[FND + s].slice()), fly = [], w = (L.cw + 2 * L.m) * k, h = (L.ch + 2 * L.m) * k, g = L.H * 2.5; let n = 0, next = 0, past = 0;
  const open = () => { if ($('dWon').open || !G.won) return; $('dWon').showModal(); stir(); c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out' }).onfinish = () => { endShow(); if (G.won) { gone = true; for (const v of V) { v.hid = true; v.el.style.visibility = 'hidden'; } } }; }, soon = setTimeout(open, 6200);     // the cards clear to show the sunrise
  c.addEventListener('pointerdown', e => { e.stopPropagation(); open(); });
  show = { c, soon, raf: requestAnimationFrame(function frame(t) {
    const dt = Math.min(.034, (t - (past || t)) / 1000); past = t;
    if (n < 52 && t >= next) {
      const p = pile[n % 4], id = p.pop(), v = V[id], way = Math.random() < (L.px[FND + n % 4] + L.cw / 2) / L.W ? -1 : 1; n++; next = t + 92;
      v.el.style.visibility = 'hidden'; v.hid = true; if (p.length > 1) { const u = V[p[p.length - 2]]; u.hid = false; u.el.style.visibility = ''; if (u.up !== true) paint(u, true); }
      if (v.up !== true) paint(v, true); fly.push({ v, x: v.x, y: v.y, vx: way * L.W * (.22 + Math.random() * .62), vy: -L.H * Math.random() * .45 });
    }
    for (let i = fly.length; i--;) {
      const f = fly[i]; f.vy += g * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y > L.H - L.ch) { f.y = L.H - L.ch; f.vy *= -.8; }
      x.drawImage(f.v.el, (f.x - L.m) * k, (f.y - L.m) * k, w, h); if (f.x < -L.cw - 6 || f.x > L.W + 6) fly.splice(i, 1);
    }
    if (n < 52 || fly.length) show.raf = requestAnimationFrame(frame); else open();
  }) };
}
function endShow() { if (show && show.c) { cancelAnimationFrame(show.raf); clearTimeout(show.soon); show.c.width = 0; show.c.remove(); show = 0; } }

/* ---------- Sheets ---------- */
const OPTS = [['snd', 'Sound'], ['hap', 'Vibration'], ['auto', 'Move safe cards up for me'], ['clock', 'Show time and moves'], ['snow', 'Falling snow'], ['lively', 'Animated deck'], ['four', 'Four-color suits'], ['left', 'Left-handed layout'], ['low', 'Stock at the bottom']];
const ABOUT = ['A plain shuffle. Some can’t be won at all.', 'Can be won, and steady play often does it.', 'Can be won with some planning.', 'Can be won, but the way through is narrow.'];
function open(id) { quiet(); clock.stop(); $(id).showModal(); stir(); }
function openNew() {
  if (busy) return; $('d' + prefs.draw).checked = true; $('l' + prefs.level).checked = true; choose(); row('rNew'); open('dNew');
}
function choose() {
  const d = +document.querySelector('[name=draw]:checked').value, l = +document.querySelector('[name=level]:checked').value, day = today(), s = stats(), mid = G && !G.won && G.log.length > 0 && !G.rep;
  $('nLevel').textContent = ABOUT[l]; $('nLoss').hidden = !mid; $('bAgain').disabled = !G; $('tAgain').textContent = `Deal ${G.deal}, draw ${G.draw}`;
  $('tDaily').textContent = s.day === day ? `Done. ${s.run} ${s.run > 1 ? 'days' : 'day'} in a row` : `${new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, draw ${d}`;
  return [d, l];
}
function setPrefs(o) { Object.assign(prefs, o); prefsAt = Date.now(); changed(); }
function drawStats() {
  const d = +document.querySelector('[name=stat]:checked').value, x = stats()[d], rate = x.p ? Math.round(x.w / x.p * 100) : 0;
  $('figs').innerHTML = [['Best time', x.t ? mmss(x.t) : '–'], ['Fewest moves', x.m || '–'], ['Longest streak', x.b || '–']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('rate').hidden = $('bar').hidden = $('figs').hidden = !x.p; $('rate').textContent = rate + '%'; $('winBar').style.width = rate + '%';
  $('nWins').textContent = x.p ? `${x.w} of ${x.p} ${x.p === 1 ? 'game' : 'games'} won${x.s > 1 ? `, the last ${x.s} in a row` : ''}` : `Finish a draw ${d} game and your win rate, best time and streak show up here.`;
}
$('fNew').addEventListener('change', choose);
$('fNew').addEventListener('submit', e => { e.preventDefault(); const [draw, level] = choose(); setPrefs({ draw, level }); $('dNew').close(); begin(pick(level, draw), draw); });
$('bDaily').onclick = () => { const [draw] = choose(), day = today(); setPrefs({ draw }); $('dNew').close(); begin(daily(dayNow(), draw), draw, { day, rep: stats().day === day }); };
$('bAgain').onclick = () => { $('dNew').close(); restart(); };
$('bNum').onclick = () => { const n = parseInt($('iNum').value, 10), [draw] = choose(); if (!(n > 0 && n < 1e6)) return $('iNum').focus(); setPrefs({ draw }); $('iNum').value = ''; $('dNew').close(); begin(n, draw); };
$('iNum').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('bNum').click(); } });
$('bMenu').onclick = () => { if (busy) return; $('s' + G.draw).checked = true; drawStats(); row('rMenu'); open('dMenu'); };
$('dMenu').addEventListener('change', e => {
  if (e.target.name === 'stat') return drawStats(); const k = e.target.id.slice(2); setPrefs({ [k]: e.target.checked });
  if (k === 'snow') snow(); if (k === 'lively') stir(); if (k === 'snd') snd('card'); if (k === 'hap') buzz(12); if (k === 'clock') app.classList.toggle('plain', !prefs.clock);
  if (k === 'four') { for (const v of V) if (v.up) v.up = null; sync(); } if (k === 'left' || k === 'low') { measure(); sync({ now: true }); }
});
$('bNext').onclick = () => { $('dWon').close(); begin(pick(prefs.level, prefs.draw), prefs.draw); };
$('bReplay').onclick = () => { $('dWon').close(); restart(); };
$('bOther').onclick = () => { $('dWon').close(); openNew(); };
for (const d of document.querySelectorAll('dialog')) {
  d.addEventListener('click', e => { if (e.target.closest('[data-close]')) return d.close(); if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientY && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) d.close(); });
  d.addEventListener('close', () => { clock.start(); stir(); });
}
$('bNew').onclick = openNew; $('bHint').onclick = hint; $('bFinish').onclick = finish;
let held = false, rewind = 0;                                    // hold Undo to rewind
$('bUndo').addEventListener('pointerdown', () => { held = false; rewind = setTimeout(function more() { held = true; if (undo()) rewind = setTimeout(more, 105); }, 430); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('bUndo').addEventListener(n, () => clearTimeout(rewind));
$('bUndo').onclick = () => { if (!held) undo(); held = false; };

/* ---------- The deck calendar: one lap of fifty days, laid out in months ---------- */
let cal = null; const PALE = [['#bfd2da', '#d3e1e6'], '#f6fafb'];
const preview = player($('cDeck'), 26, () => cal && cal.day <= dayNow() && lively() && front() === $('dCal')), prize = player($('rWon').querySelector('canvas'), 26, () => lively() && front() === $('dWon'));
const dated = (d, o) => new Date(d * 864e5).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
function row(id) {                                               // the way in: today's deck and the tally
  const i = deckNo(dayNow()), r = $(id); drawDeck(fit(r.querySelector('canvas'), 36, 51, 3, L.k), i, pose(i), 36, 51, 3, L.k); r.querySelector('small').textContent = `${beaten(stats(), lapOf(dayNow()))} of ${LAP} beaten`;
}
function openCal() { if (busy) return; const d = Math.max(dayNow(), FIRST); cal = { lap: lapOf(d), day: d }; open('dCal'); fillCal(d); }
function fillCal(day) {
  const n = dayNow(), s = stats(), a = FIRST + cal.lap * LAP, z = a + LAP - 1, now = lapOf(n); let html = '', rows = '', line = '';
  for (let d = a; d <= z; d++) {
    const t = new Date(d * 864e5), w = t.getUTCDay(), out = d <= n, won = s.beat[d], end = d === z || new Date(d * 864e5 + 864e5).getUTCDate() === 1;
    if (d === a || t.getUTCDate() === 1) line = '<td></td>'.repeat(w);
    line += `<td><button type="button" class="day${won ? ' beat' : !out ? ' shut' : d < n ? ' miss' : ''}" data-d="${d}"${d === n ? ' aria-current="date"' : ''} aria-label="${dated(d, { weekday: 'long', month: 'long', day: 'numeric' })}. ${out ? `${DECKS[deckNo(d)][0]}, ${won ? 'beaten' : 'not beaten yet'}` : 'Not out yet'}"><canvas aria-hidden="true"></canvas><b>${t.getUTCDate()}</b></button></td>`;
    if (w === 6 || end) { rows += `<tr>${line}</tr>`; line = ''; }
    if (end) { html += `<table><caption>${dated(d, { month: 'long', year: 'numeric' })}</caption><thead><tr>${['Sun', 'Mon', 'Tues', 'Wednes', 'Thurs', 'Fri', 'Satur'].map(q => `<th scope="col"><span aria-hidden="true">${q[0]}</span><span class="sr">${q}day</span></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`; rows = ''; }
  }
  $('cMonths').innerHTML = html; $('cSum').textContent = `${now ? `Round ${cal.lap + 1}: ` : ''}${beaten(s, cal.lap)} of ${LAP} beaten`;
  $('cTurn').hidden = !now; $('bOlder').disabled = !cal.lap; $('bNewer').disabled = cal.lap >= now;
  // Small pictures: all sized at once, then drawn a few at a time, nearest the chosen day first
  const w = Math.min(Math.floor($('cMonths').clientWidth / 7) - 8, 54), h = Math.round(w * 1.42), k = Math.min(L.k, 3), closed = document.createElement('canvas'), days = [...$('cMonths').querySelectorAll('.day')]; drawBack(fit(closed, w, h, 2, k), w, h, 2, k, ...PALE);
  for (const b of days) fit(b.firstChild, w, h, 2, k); days.sort((p, q) => Math.abs(p.dataset.d - day) - Math.abs(q.dataset.d - day)); const todo = cal.todo = days;
  (function some() {
    if (!cal || cal.todo !== todo) return; const t0 = performance.now();
    while (todo.length && performance.now() - t0 < 8) { const b = todo.shift(), d = +b.dataset.d, x = b.firstChild.getContext('2d', { willReadFrequently: true }), i = deckNo(d); if (d <= n) drawDeck(x, i, pose(i), w, h, 2, k); else x.drawImage(closed, 0, 0); }
    if (todo.length) requestAnimationFrame(some);
  })();
  pickDay(day); $('cMonths').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'center' });
}
function pickDay(d, focus) {
  const n = dayNow(), i = deckNo(d), out = d <= n, won = stats().beat[d], here = G.dk === d && !G.won, w = L.H < 480 ? 74 : 92, h = Math.round(w * 1.42); cal.day = d;
  for (const b of $('cMonths').querySelectorAll('.day')) { const on = +b.dataset.d === d; b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }
  if (out) preview.show(i, w, h, 3, L.k); else drawBack(fit($('cDeck'), w, h, 3, L.k), w, h, 3, L.k, ...PALE);
  $('cName').textContent = out ? DECKS[i][0] : 'Not out yet'; $('cDate').textContent = `${dated(d, { month: 'short', day: 'numeric' })}, deck ${i + 1} of ${LAP}`;
  $('cState').textContent = !out ? d - n === 1 ? 'Opens tomorrow' : `Opens in ${d - n} days` : won ? 'Beaten' : here ? 'On the table now' : 'Not beaten yet'; $('cState').className = won ? 'beat' : '';
  $('bPlay').style.visibility = out ? '' : 'hidden'; $('bPlay').firstChild.data = here && G.log.length ? 'Keep playing' : 'Play this deck'; $('cLoss').hidden = here || G.won || !G.log.length || G.rep;
}
$('bPlay').onclick = () => {                                     // a deck not beaten yet comes with its own day's deal, one that can be won; after that, any deal
  const d = cal.day, n = dayNow(), won = stats().beat[d], here = G.dk === d && !G.won; for (const e of document.querySelectorAll('dialog[open]')) e.close();
  if (!here) begin(won ? pick(prefs.level, prefs.draw) : daily(d, prefs.draw), prefs.draw, { dk: d, own: d !== n, day: d === n && !won ? today() : '' });
};
$('cMonths').addEventListener('click', e => { const b = e.target.closest('.day'); if (b) pickDay(+b.dataset.d); });
$('cMonths').addEventListener('keydown', e => {
  const a = FIRST + cal.lap * LAP, to = { ArrowLeft: cal.day - 1, ArrowRight: cal.day + 1, ArrowUp: cal.day - 7, ArrowDown: cal.day + 7, Home: a, End: a + LAP - 1 }[e.key]; if (to === undefined) return;
  e.preventDefault(); if (to >= a && to < a + LAP) pickDay(to, true);
});
$('bOlder').onclick = () => { cal.lap--; fillCal(FIRST + cal.lap * LAP); }; $('bNewer').onclick = () => { cal.lap++; fillCal(cal.lap === lapOf(dayNow()) ? dayNow() : FIRST + cal.lap * LAP); };
$('dCal').addEventListener('close', () => { if ($('dCal').open) return; cal = null; for (const c of $('dCal').querySelectorAll('canvas')) c.width = 0; $('cMonths').textContent = ''; });
for (const id of ['rMenu', 'rNew', 'rWon']) $(id).onclick = openCal;
/* ---------- As an app: on a web page of its own the game can go on the Home Screen, and then it plays without a connection too ---------- */
const site = !window.claude && window.top === window && /^https?:$/.test(location.protocol), alone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;      // alone: opened from its own icon
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(navigator.userAgent);
let offer = null;                                                // Android and desktop Chrome can ask "Install?" themselves, once the page asks them to
const canGet = () => site && !alone && (iphone || android || !!offer);
function appRow() {
  $('rApp').hidden = !canGet(); $('bGet').hidden = !offer; $('onIphone').hidden = !iphone || !!offer; $('onAndroid').hidden = !android || !!offer;
}
if (site) {
  for (const i of document.querySelectorAll('#rApp img, #dApp img')) i.src = 'icons/icon-180.png';
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; appRow(); });
  addEventListener('appinstalled', () => { offer = null; appRow(); $('dApp').close(); toast('Solitaire is on your Home Screen. Play it from there.', [], 6000); });
  if (alone) addEventListener('pointerdown', () => { navigator.storage?.persist?.().catch(() => {}); }, { once: true });       // ask the phone to keep the saved games
}
appRow();
$('rApp').onclick = () => open('dApp'); $('bGet').onclick = () => { offer?.prompt(); };
function greet() {                                               // a word on the first visit, and once a day the new deck's name
  if (busy) return setTimeout(greet, 600); if (front() || D || G.won) return; const n = dayNow(), name = DECKS[deckNo(n)][0];
  if (canGet() && asked < 2) { asked++; keep(); return toast('Want this as an app?', [['Show me', () => open('dApp')]], 12000); }
  if (!prefsAt && !touched && !G.log.length && !stats()[1].p && !stats()[3].p) return toast('Tap a card and it goes where it fits. Dragging works too.', [], 6000);
  if (seen === n) return; seen = n; keep(); toast(G.dk === n ? `New deck: ${name}` : `New deck: ${name}. It comes with your next deal.`, [['Calendar', openCal]], 7000);
}

/* ---------- Start ---------- */
const svg = (box, d) => `<svg viewBox="${box}" aria-hidden="true"><path d="${d}"/></svg>`;
$('piles').innerHTML = Array.from({ length: PILES }, (_, p) => `<div class="slot${p >= TAB ? ' col' : ''}" id="p${p}" tabindex="-1" role="${p === STOCK ? 'button' : 'group'}">${p === STOCK ? svg('0 0 24 24', 'M4.5 12A7.5 7.5 0 0 1 17.5 6.9M19.5 12A7.5 7.5 0 0 1 6.5 17.1M17.8 2.8V7.2H13.4M6.2 21.2V16.8H10.6') : p > WASTE && p < TAB ? svg('0 0 24 24', PIP[p - FND]) : ''}</div>`).join('');
$('scene').innerHTML = valley();
for (let id = 0; id < 52; id++) {
  const el = document.createElement('canvas'); el.className = 'c'; el.id = 'c' + id; el.tabIndex = -1; el.setAttribute('role', 'button'); el.setAttribute('aria-label', cardName(id)); $('piles').append(el);
  V.push({ id, el, c: el.getContext('2d', { willReadFrequently: true }), x: 0, y: 0, r: 0, s: 1, up: null, side: false, hid: false, an: null, gh: null, ga: null, mid: 0, mute: null }); T.push({});
}
$('piles').append(live);
$('opts').innerHTML = OPTS.filter(([k]) => k !== 'hap' || buzzes || taps).map(([k, l]) => `<label for="o_${k}">${l}<input type="checkbox" role="switch" id="o_${k}"></label>`).join('');
function applyPrefs() { for (const [k] of OPTS) if ($('o_' + k)) $('o_' + k).checked = prefs[k]; app.classList.toggle('plain', !prefs.clock); }

function adopt(r) {                                              // what this person last saved, perhaps on another device
  if (!r) return false; let took = false;
  if (r.stats) base = base.synced ? full(r.stats) : joinStats(full(r.stats), base); base.synced = true;
  if (r.prefs && r.prefsAt > prefsAt) { Object.assign(prefs, r.prefs); prefsAt = r.prefsAt; applyPrefs(); for (const v of V) if (v.up) v.up = null; measure(); snow(); if (G) sync({ now: true }); }
  if (r.save && !touched && (!save?.log || r.save.at > save.at)) { const g = unpack(r.save); if (g) { save = r.save; resume(g, false); took = true; } }
  keep(); if (queue.length || (save && save.log && save.at > (r.save?.at || 0))) cloud.soon(1500); return took;
}
async function boot(hot) {
  applyPrefs(); measure(); tint(0); lit = 0; wake(); setTimeout(greet, 1700);
  const s = hot?.save && (!save || hot.save.at >= save.at) ? hot.save : save, g = s && unpack(s), first = cloud.open();
  if (g) { resume(g, true); first.then(adopt); return; }
  G = gathered(1, prefs.draw); dress(); sync({ now: true }); hud(); busy = true;         // the deck waits a moment for a game saved elsewhere
  const r = await Promise.race([first, new Promise(ok => setTimeout(ok, window.claude?.use ? 1200 : 0))]); busy = false;
  if (!adopt(r)) { begin(pick(prefs.level, prefs.draw), prefs.draw); touched = false; }
  if (r === undefined) first.then(adopt);
}
let sizeT = 0; addEventListener('resize', () => { cancelAnimationFrame(sizeT); sizeT = requestAnimationFrame(() => { if (!G || show) return; letFall(); measure(); sync({ now: true }); }); });
document.addEventListener('visibilitychange', () => {
  if (!G) return; if (document.hidden) { clock.stop(); if (!G.won && !busy) persistNow(); cloud.push(); return; }
  if (!show && !gone) {                                           // phones may drop bitmaps in the background: paint them again
    letFall(); if (!busy) dress(); paintBack(); for (const v of V) halt(v); for (const g of backs.splice(0)) g.remove();
    for (const v of V) v.up = null; sync({ now: true }); clock.start();
  }
  if (cal) fillCal(cal.day); wake(); stir(); setTimeout(greet, 900);
});
addEventListener('pagehide', () => { if (G && !G.won && !busy) persistNow(); });
{
  const hot = window.claude?.hot; let started = false; const go = d => { if (!started) { started = true; boot(d); } };
  hot?.snapshot?.(() => ({ save: G && !G.won && !busy ? { ...pack(G), t: Math.round(clock.now()) } : null }));
  if (hot?.ready) { hot.ready(go); setTimeout(go, 500); } else go(hot?.data);
}
