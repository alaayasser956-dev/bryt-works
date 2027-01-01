import { letter } from './type.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t), hold = f => ease(clamp((f - .2) / .6));
const calmQ = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(pointer: fine)');
const plain = root.hasAttribute('data-plain-links');
let calm = calmQ.matches, paused = false;
calmQ.addEventListener('change', () => { calm = calmQ.matches; });

const INK = '#0b0b0c', PAPER = '#ffffff', SUN = '#ffd60a';
const WORD = [...'BRYTWORKS'];
const sites = [
  { id: 'waterkind', x: .56, bg: '#c7c8ca' },
  { id: 'cinnabon', x: .76, bg: '#63cac9' },
  { id: 'halfmade', x: .4, bg: '#a8d3f3' },
  { id: 'spark', x: .62, bg: '#1f45e0' },
  { id: 'skedjual', x: .5, bg: '#b9d3e0', still: true },
];

/* ---------- colour ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const css = c => `rgb(${c.map(v => Math.round(v)).join()})`;
const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const lum = c => c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const inkOn = (c, was) => lum(c) > (was === PAPER ? .24 : .185) ? INK : PAPER;

/* ---------- pointer ---------- */
const mouse = { x: -1, y: -1, on: false };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = e.pointerType === 'mouse'; }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { mouse.on = false; });

/* ---------- a stage: nine elastic letters on one canvas ---------- */
class Stage {
  constructor(el, layout, paint) {
    this.el = el; this.canvas = $('canvas', el); this.ctx = this.canvas.getContext('2d');
    this.layout = layout; this.paint = paint;
    this.l = WORD.map(c => ({ c, x: 0, y: 0, w: 0, h: 0, k: 1, v: [0, 0, 0, 0, 0] }));
    this.fresh = true; this.size();
    new ResizeObserver(() => this.size()).observe(this.canvas.parentElement);
  }
  size() {
    const box = this.canvas.parentElement, d = Math.min(devicePixelRatio || 1, 2);
    this.w = box.clientWidth; this.h = box.clientHeight;
    this.canvas.width = this.w * d; this.canvas.height = this.h * d; this.d = d;
    this.fresh = true;
  }
  get at() {
    const r = this.el.getBoundingClientRect();
    return { p: clamp(-r.top / Math.max(1, r.height - innerHeight)), seen: r.top < innerHeight && r.bottom > 0, top: r.top };
  }
  tick(dt, now) {
    const at = this.at;
    if (!at.seen) return false;
    const goal = this.layout(at.p, now, this);
    const jump = this.fresh || calm;
    this.l.forEach((l, i) => {
      const g = goal[i], keys = ['x', 'y', 'w', 'h', 'k'];
      if (jump) { keys.forEach((q, j) => { if (!(q === 'k' && this.intro)) l[q] = g[j]; l.v[j] = 0; }); return; }
      for (let left = dt; left > 0; left -= .008) {
        const s = Math.min(left, .008);
        keys.forEach((q, j) => { const a = (g[j] - l[q]) * 190 - l.v[j] * 22; l.v[j] += a * s; l[q] += l.v[j] * s; });
      }
    });
    this.fresh = false;
    this.ctx.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.paint(this, at.p, now);
    return true;
  }
}

// share a run of space between letters; the nearer the pointer, the wider the letter
function flex(n, span, gap, bias) {
  const sum = bias.reduce((a, b) => a + b, 0), room = span - gap * (n - 1);
  let x = 0;
  return bias.map(b => { const w = room * b / sum, o = [x, w]; x += w + gap; return o; });
}
const pull = (n, at, amount, spread = .17) => Array.from({ length: n }, (_, i) => 1 + amount * Math.exp(-((((i + .5) / n - at) / spread) ** 2)));

/* ---------- stage one: BRYT WORKS becomes the work ---------- */
const media = sites.map(s => {
  const img = new Image(); img.src = `assets/${s.id}.jpg`;
  const v = document.createElement('video');
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'metadata', src: `assets/${s.id}.mp4` });
  v.setAttribute('playsinline', '');
  return { ...s, img, v, room: rgb(s.bg) };
});
const caps = $$('.cap'), doors = $$('.door'), hint = $('.first');
let scene = 0, dive = -1, over = -1;
const slab = { room: rgb(PAPER) };

// on phones the letters get exactly the space the text leaves
const room4 = { first: 220, cap: 200 };
function measure() {
  room4.first = hint.offsetHeight + 40;
  room4.cap = Math.max(...caps.map(c => c.offsetHeight)) + 36;
}
addEventListener('resize', measure); document.fonts?.ready.then(measure); measure();
function frameOf(st) {
  const tall = st.w < 760, pad = tall ? 16 : Math.max(24, st.w * .03125), top = tall ? 64 : 76;
  return { tall, pad, top, gap: tall ? 5 : Math.max(8, st.w * .007) };
}
function heroAt(st, now) {
  const { tall, pad, top, gap } = frameOf(st), foot = tall ? room4.first : clamp(st.h * .19, 128, 180);
  const H = st.h - top - foot, W = st.w - pad * 2;
  let mx = .5 + .42 * Math.sin(now * .00055), my = .5 + .22 * Math.sin(now * .00083), amt = .75;
  if (mouse.on && mouse.y < st.h - foot) { mx = (mouse.x - pad) / W; my = clamp((mouse.y - top) / H); amt = 1.35; }
  else if (calm || paused) amt = 0;
  const up = amt ? lerp(.62, .38, my) : .5, h1 = (H - gap) * up, h2 = H - gap - h1;
  const a = flex(4, W, gap, pull(4, mx, amt * (my < .5 ? 1 : .55), .22)), b = flex(5, W, gap, pull(5, mx, amt * (my < .5 ? .55 : 1), .18));
  return [...a.map(([x, w]) => [pad + x, top, w, h1, 0]), ...b.map(([x, w]) => [pad + x, top + h1 + gap, w, h2, 0])];
}
function workAt(st, n) {
  const { tall, pad, top, gap } = frameOf(st), W = st.w - pad * 2, out = [];
  const a = flex(4, W, gap, [1, 1, 1, 1]);
  a.forEach(([x, w]) => out.push([pad + x, top, w, 0, 0]));
  const foot = tall ? room4.cap : clamp(st.h * .21, 128, 200), H = st.h - top - foot;
  const slim = tall ? clamp(W * .068, 22, 40) : Math.max(44, W * .04);
  const pw = Math.min(tall ? W : H * 1.6, W - gap * 4 - 4 * slim), s = (W - pw - gap * 4) / 4;
  let x = pad;
  for (let i = 0; i < 5; i++) { const w = i === n ? pw : s; out.push([x, top, w, H, i === n ? 1 : 0]); x += w + gap; }
  return out;
}
const one = new Stage($('#works'), (p, now, st) => {
  if (dive >= 0) return st.l.map((l, i) => i === dive + 4 ? [0, 0, st.w, st.h, 1] : [l.x < st.l[dive + 4].x ? -l.w - 20 : i > dive + 4 ? st.w + 20 : l.x, l.y, l.w, l.h, l.k]);
  scene = p * 5;
  if (calm) scene = Math.round(scene);
  const i = Math.min(4, Math.floor(scene)), f = scene - i;
  const A = i === 0 ? heroAt(st, now) : workAt(st, i - 1), B = workAt(st, i), t = hold(f);
  let g = A.map((a, n) => a.map((v, j) => lerp(v, B[n][j], t)));
  if (st.intro) g = g.map((q, n) => [q[0], q[1], q[2], q[3], now - st.intro > 260 + n * 70 ? q[4] : 1]);
  return g;
}, (st, p, now) => {
  const { ctx } = st, near = clamp(Math.round(scene), 0, 5);
  const want = near === 0 ? rgb(PAPER) : media[near - 1].room;
  slab.room = mixc(slab.room, want, calm ? 1 : .24);
  const ink = inkOn(slab.room, st.ink);
  ctx.fillStyle = css(slab.room); ctx.fillRect(0, 0, st.w, st.h);
  st.bg = css(slab.room); st.ink = ink; if (st.bg !== st.shown) st.el.style.backgroundColor = st.shown = st.bg;
  st.l.forEach((l, i) => {
    if (l.w < .5 || l.h < .5 || l.y + l.h < 0) return;
    const path = letter(l.c, l.x, l.y, l.w, l.h, l.k), n = i - 4;
    if (n < 0) { ctx.fillStyle = ink; ctx.fill(path, 'evenodd'); return; }
    const a = Math.max(clamp(1.15 - scene * 2.6), clamp(l.k * 2.2 - .1)), cut = l.h * (1 - a);
    if (a < 1) { ctx.save(); ctx.beginPath(); ctx.rect(l.x - 1, l.y - 1, l.w + 2, cut + 1); ctx.clip(); ctx.fillStyle = ink; ctx.fill(path, 'evenodd'); ctx.restore(); }
    if (a > .01) {
      const m = media[n], live = m.v.readyState >= 2 && !m.v.seeking && !(m.still && scene < 4.3), src = live ? m.v : m.img;
      const sw = live ? 1280 : m.img.naturalWidth, sh = live ? 800 : m.img.naturalHeight;
      if (!sw) { ctx.fillStyle = css(m.room); ctx.fill(path, 'evenodd'); return; }
      const s = Math.max(l.w / sw, l.h / sh), w = l.w / s, h = l.h / s;
      ctx.save();
      if (a < 1) { ctx.beginPath(); ctx.rect(l.x - 1, l.y + cut, l.w + 2, l.h - cut + 1); ctx.clip(); }
      ctx.clip(path, 'evenodd');
      ctx.drawImage(src, clamp(m.x * sw - w / 2, 0, sw - w), (sh - h) / 2, w, h, l.x - .5, l.y - .5, l.w + 1, l.h + 1);
      ctx.restore();
    }
  });
  // text and links follow the letters
  root.style.setProperty('--first', clamp(1 - scene * 3.2));
  hint.inert = scene > .3;
  caps.forEach((c, i) => { const on = Math.abs(scene - i - 1) < .34 && dive < 0; if (c.classList.contains('on') !== on) { c.classList.toggle('on', on); c.inert = !on; } });
  doors.forEach((d, i) => {
    const l = st.l[i + 4]; d.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px)`;
    d.style.width = `${Math.max(0, l.w).toFixed(1)}px`; d.style.height = `${Math.max(0, l.h).toFixed(1)}px`;
    const open = near === i + 1; if (d.open !== open) { d.open = open; d.dataset.cursor = open ? `Visit ${d.dataset.name}` : d.dataset.name; }
  });
  // only play what can be seen
  if (now - (st.fed || 0) > 70) {
    st.fed = now;
    media.forEach((m, i) => {
      const run = !calm && !paused && (scene < .6 || Math.abs(scene - i - 1) < .8);
      if (run && m.v.paused) m.v.play().catch(() => {}); else if (!run && !m.v.paused) m.v.pause();
      if (near === i + 1 && !m.still && m.v.readyState >= 2) m.room = edge(m.v) || m.room;
    });
  }
});
one.intro = calm || scrollY > 40 ? 0 : performance.now();
if (!one.intro) one.l.forEach(l => { l.k = 0; });

// the room takes the colour at the edge of the site that is playing
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
probe.canvas.width = 2; probe.canvas.height = 8;
function edge(v) {
  try {
    probe.drawImage(v, 4, 0, 24, 800, 0, 0, 2, 8);
    const d = probe.getImageData(0, 0, 2, 8).data, px = [];
    for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
    px.sort((a, b) => lum(a) - lum(b)); return px[8];
  } catch { return null; }
}
const toScene = n => { const r = $('#works').getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * n / 5, behavior: calm ? 'instant' : 'smooth' }); };
doors.forEach((d, i) => {
  d.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!d.open) { e.preventDefault(); toScene(i + 1); return; }
    go(e, i, d.href);
  });
});
$$('.cap .btn').forEach((a, i) => a.addEventListener('click', e => { if (!(e.metaKey || e.ctrlKey || e.shiftKey)) go(e, i, a.href); }));
function go(e, i, href) {
  if (plain || calm) return;
  e.preventDefault(); dive = i; root.classList.add('diving');
  setTimeout(() => { location.href = href; }, 620);
}
addEventListener('pageshow', () => { dive = -1; root.classList.remove('diving'); });

/* ---------- stage two: the poster turns into sunlight ---------- */
const two = new Stage($('#bright'), (p, now, st) => {
  const { tall, pad, top, gap } = frameOf(st), t = ease(clamp((p - .3) / .55)), P = lerp(pad, 0, t), F = lerp(92, 0, t), G = lerp(gap, 0, t), T = lerp(top, 0, t);
  const W = st.w - P * 2, H = st.h - T - F;
  const mx = mouse.on ? mouse.x / st.w : .5 + .45 * Math.sin(now * .0006), amt = calm || paused ? 0 : (tall ? 1 : 2.2) * (1 - t);
  if (tall) {
    const h = (H - G) / 2;
    return [...flex(4, W, G, pull(4, mx, amt, .22)).map(([x, w]) => [P + x, T, w, h, t]), ...flex(5, W, G, pull(5, 1 - mx, amt, .2)).map(([x, w]) => [P + x, T + h + G, w, h, t])];
  }
  return flex(9, W, G, pull(9, mx, amt, .1)).map(([x, w]) => [P + x, T, w, H, t]);
}, (st, p) => {
  const { ctx } = st; ctx.fillStyle = INK; ctx.fillRect(0, 0, st.w, st.h);
  ctx.fillStyle = SUN;
  st.l.forEach(l => ctx.fill(letter(l.c, l.x - .3, l.y, l.w + .6, l.h, l.k), 'evenodd'));
  if (p > .97) ctx.fillRect(0, 0, st.w, st.h);
  st.ink = p > .8 ? INK : PAPER;
  root.classList.toggle('flood', p > .36 && p < .84);
});

/* ---------- the stool: scroll builds it, dragging turns it ---------- */
const N = 58, turn = $('#three-d'), tc = $('canvas', turn), tx = tc.getContext('2d'), frames = [];
let tf = 0, drag = 0, held = null, drawn = -1;
new IntersectionObserver((e, o) => {
  if (!e.some(x => x.isIntersecting)) return;
  o.disconnect();
  for (let i = 0; i < N; i++) { const m = new Image(); m.src = `assets/turn/${String(i).padStart(3, '0')}.jpg`; m.onload = () => { drawn = -1; }; frames[i] = m; }
}, { rootMargin: '150% 0px' }).observe(turn);
tc.addEventListener('pointerdown', e => { held = { x: e.clientX, d: drag }; tc.setPointerCapture(e.pointerId); });
tc.addEventListener('pointermove', e => { if (held) drag = held.d + (e.clientX - held.x) / 14; });
['pointerup', 'pointercancel'].forEach(n => tc.addEventListener(n, () => { held = null; }));
function stool() {
  const r = turn.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
  const p = clamp((innerHeight * .35 - r.top) / (r.height - innerHeight * .75));
  drag = clamp(drag, -p * (N - 1), (1 - p) * (N - 1));
  tf = calm ? N - 1 : lerp(tf, clamp(p * (N - 1) + drag, 0, N - 1), .2);
  let i = Math.round(tf); while (i > 0 && !(frames[i] && frames[i].naturalWidth)) i--;
  if (i !== drawn && frames[i] && frames[i].naturalWidth) { drawn = i; tx.drawImage(frames[i], 0, 0, tc.width, tc.height); }
}

/* ---------- the CMS: edit the page you are looking at ---------- */
const page = $('#full'), big = $('#o-name'), rooms = { tomato: '#a8d3f3', natural: '#b9dcb0', plum: '#f7aebf' };
function fit() {
  big.style.fontSize = '100px'; big.style.fontVariationSettings = '"wdth" 125';
  const box = big.parentElement.clientWidth, most = innerHeight * .5;
  let w = big.scrollWidth || 1, size = 97 * box / w;
  if (size > most) size = most;
  big.style.fontSize = `${size}px`;
}
const ro = new ResizeObserver(fit); ro.observe(page); document.fonts?.ready.then(fit);
$('#c-name').addEventListener('input', e => { big.textContent = e.target.value.trim() || 'Untitled'; fit(); });
$('#c-price').addEventListener('input', e => { $('#o-price').textContent = e.target.value === '' ? 'Price to come' : `$${clamp(+e.target.value || 0, 0, 99999)}`; });
$$('[name=finish]').forEach(r => r.addEventListener('change', () => {
  page.style.setProperty('--room', rooms[r.value]); $$('.cms-img img').forEach(m => m.classList.toggle('on', m.dataset.f === r.value));
}));

/* ---------- the planner: push one booking and the day makes room ---------- */
const plan = $('.plan'), DAY = 16; // half hours from 9 to 5
const clock = s => { const m = 540 + s * 30, h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}`; };
const rows = $$('.lane', plan).map(lane => $$('.slot', lane).map(el => ({ el, s: +el.dataset.s, n: +el.dataset.n })));
function settle(row, k, to) {
  const pos = row.map(b => b.s); let e = 0;
  const before = row.slice(0, k).reduce((a, b) => a + b.n, 0), after = row.slice(k + 1).reduce((a, b) => a + b.n, 0);
  pos[k] = clamp(to, before, DAY - after - row[k].n);
  for (let i = k - 1; i >= 0; i--) pos[i] = Math.min(pos[i], pos[i + 1] - row[i].n);
  for (let i = k + 1; i < row.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + row[i - 1].n);
  return pos;
}
function put() {
  rows.flat().forEach(b => {
    b.el.style.left = `${b.s / DAY * 100}%`; b.el.style.width = `calc(${b.n / DAY * 100}% - 4px)`;
    $('.when', b.el).textContent = clock(b.s); b.el.setAttribute('aria-label', `${b.el.dataset.who}, ${clock(b.s)} to ${clock(b.s + b.n)}. Use left and right arrow keys to move.`);
  });
}
rows.forEach(row => row.forEach((b, k) => {
  let from = null;
  const move = to => { const pos = settle(row, k, to); if (pos.some((s, i) => s !== row[i].s)) { const old = row.map(q => q.el.getBoundingClientRect().left); row.forEach((q, i) => { q.s = pos[i]; }); put(); if (!calm) row.forEach((q, i) => { const dx = old[i] - q.el.getBoundingClientRect().left; if (Math.abs(dx) > 1) q.el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.35,.4,1)' }); }); } };
  b.el.addEventListener('pointerdown', e => { from = { x: e.clientX, s: b.s }; b.el.setPointerCapture(e.pointerId); });
  b.el.addEventListener('pointermove', e => { if (from) move(from.s + Math.round((e.clientX - from.x) / (b.el.parentElement.clientWidth / DAY))); });
  ['pointerup', 'pointercancel'].forEach(n => b.el.addEventListener(n, () => { from = null; }));
  b.el.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); move(b.s + d); } });
}));
put();

/* ---------- rolling text on links and buttons ---------- */
$$('[data-roll]').forEach(el => {
  const t = el.textContent; el.setAttribute('aria-label', t); el.textContent = '';
  const s = document.createElement('span'); s.className = 'roll'; s.setAttribute('aria-hidden', 'true');
  [...t].forEach((c, i) => { const q = document.createElement('i'); q.textContent = c === ' ' ? '\u00a0' : c; q.dataset.c = q.textContent; q.style.setProperty('--i', i); s.append(q); });
  el.append(s);
});

/* ---------- labelled cursor and magnetic buttons ---------- */
const cur = $('.cursor'), tag = $('.cursor b'), cp = { x: 0, y: 0, vx: 0, vy: 0 };
function cursor(dt) {
  if (!fine.matches || calm) return;
  for (let left = dt; left > 0; left -= .008) { const s = Math.min(left, .008); cp.vx += ((mouse.x - cp.x) * 620 - cp.vx * 42) * s; cp.vy += ((mouse.y - cp.y) * 620 - cp.vy * 42) * s; cp.x += cp.vx * s; cp.y += cp.vy * s; }
  cur.style.transform = `translate(${cp.x}px,${cp.y}px)`;
  const el = mouse.on ? document.elementFromPoint(mouse.x, mouse.y)?.closest('[data-cursor]') : null, text = el?.dataset.cursor;
  if (text) { if (tag.textContent !== text) tag.textContent = text; }
  cur.classList.toggle('on', !!text);
}
const pullers = $$('.btn').map(el => ({ el, x: 0, y: 0 }));
function magnets() {
  if (!fine.matches || calm) return;
  pullers.forEach(m => {
    let x = 0, y = 0;
    if (m.el.matches(':hover')) { const r = m.el.getBoundingClientRect(); x = (mouse.x - r.left - r.width / 2 + m.x) * .3; y = (mouse.y - r.top - r.height / 2 + m.y) * .4; }
    if (Math.abs(x - m.x) + Math.abs(y - m.y) < .05) return;
    m.x = lerp(m.x, x, .16); m.y = lerp(m.y, y, .16); m.el.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
  });
}

/* ---------- reveals, navigation colour, pause ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.rise').forEach(el => io.observe(el));
const parts = $$('[data-ink]'), pause = $('.pause');
function tint() {
  const s = parts.find(p => { const r = p.getBoundingClientRect(); return r.top <= 36 && r.bottom > 36; });
  const st = s === one.el ? one : s === two.el ? two : null;
  const ink = st ? st.ink : s?.dataset.ink === 'light' ? PAPER : INK;
  if (ink && root.dataset.bar !== ink) { root.dataset.bar = ink; root.style.setProperty('--bar', ink); }
  // over scrolling text the menu sits on the section's own colour
  const base = st || !s ? 'transparent' : getComputedStyle(s).backgroundColor;
  if (base !== barBase) { barBase = base; root.style.setProperty('--bar-bg', base); }
  const still = calm || !idle.some(q => q.at.seen && q.at.top <= 0 && (q === one || q.at.p < .97));
  if (pause.hidden !== still) pause.hidden = still;
  if (one.ink && one.was !== one.ink) { one.was = one.ink; one.el.style.setProperty('--fg', one.ink); one.el.style.setProperty('--bg', one.ink === INK ? PAPER : INK); }
}
const idle = [one, two];
let barBase = '';
pause.addEventListener('click', () => { paused = !paused; pause.setAttribute('aria-label', paused ? 'Play motion' : 'Pause motion'); pause.classList.toggle('off', paused); });

let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  one.tick(dt, now); if (one.intro && now - one.intro > 1600) one.intro = 0;
  two.tick(dt, now); stool(); tint(); cursor(dt); magnets();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__works = { get scene() { return scene; }, toScene };
