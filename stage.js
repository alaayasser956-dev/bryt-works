// The 3D objects. One see-through canvas covers the window, and every object is placed over a
// spot in the page, in pixels, so it can step out of the preview it belongs to.
import * as T from './vendor/three.min.js';
import { objects, studio, openRoof, openChair, version, lamp, light, phones, vase, GLAZE } from './objects.js?v=202612272304';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, canvas = $('.stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => reduced.matches || root.classList.contains('still-all');
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const SIZE = { cinnabon: .7, slowsun: .98, waterkind: .98, spark: .92, halfmade: 1, ridgeline: .66, maray: .72, stayput: .82, skedjual: .84, lamp: .98, phones: .96, vase: .9, cup: .9, bell: .92 };

let renderer;
try { renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch { /* the page works without it */ }
if (renderer) start();

async function start() {
  renderer.toneMapping = T.NeutralToneMapping; renderer.localClippingEnabled = true;
  const scene = new T.Scene(), FOV = 20, cam = new T.PerspectiveCamera(FOV, 1, 10, 9000);
  scene.environment = studio(renderer);
  const sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(-2, 4, 5); scene.add(sun);
  const parts = await objects();

  // soft shadow under each object
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, .42], [.35, .24], [.7, .06], [1, 0]].forEach(([s, a]) => gr.addColorStop(s, `rgba(14,22,40,${a})`));
  sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const shade = new T.CanvasTexture(sc), quad = new T.PlaneGeometry(1, 1);

  let W = 0, H = 0, dirty = true;
  const size = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 760 ? 2 : 1.75)); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.position.z = H / 2 / Math.tan(FOV / 2 * Math.PI / 180); cam.updateProjectionMatrix();
  };
  root.classList.add('gl'); size(); addEventListener('resize', () => { size(); dirty = true; });

  /* an actor is one object somewhere in the page */
  const actors = [];
  function actor(name, model) {
    const holder = new T.Group(), g = model || parts[name].clone(); holder.add(g);
    const shadow = new T.Mesh(quad, new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
    shadow.renderOrder = -1; scene.add(shadow, holder); holder.visible = shadow.visible = false;
    const a = { name, g, holder, shadow, tilt: (model || parts[name]).userData.tilt, spin: 0, vel: 0, held: false, out: 0, ov: 0, k: Math.random() * 9 };
    actors.push(a); return a;
  }
  // x, y in window pixels, s the height in pixels
  function place(a, x, y, s, { rx = 0, ry = 0, rz = 0, shadow = 1, z = 0, ground = 0 } = {}) {
    const on = s > 2 && y > -s && y < H + s && x > -s && x < W + s;
    a.holder.visible = on; a.shadow.visible = on && shadow > 0;
    if (!on) return false;
    a.holder.position.set(x - W / 2, H / 2 - y, z); a.holder.scale.setScalar(s * SIZE[a.name]);
    a.holder.rotation.set(a.tilt[0] + rx, a.tilt[1] + ry, a.tilt[2] + rz); a.g.rotation.y = a.spin;
    a.shadow.position.set(x - W / 2 + s * .05, H / 2 - y - s * .3, -s); a.shadow.scale.set(s * 1.15, s * .95, 1);
    a.shadow.material.opacity = shadow;
    // things that stand on something get a flat shadow under them
    if (ground) { a.shadow.position.set(x - W / 2 + s * .03, H / 2 - y - s * ground, -s); a.shadow.scale.set(s * .95, s * .2, 1); }
    return true;
  }
  // a turned object keeps going, then comes back round to face you
  function turn(a, dt) {
    if (a.held) return;
    const home = Math.round(a.spin / TAU) * TAU;
    a.vel += (home - a.spin) * dt * (Math.abs(a.vel) > 2.5 ? 0 : 14); a.vel *= Math.exp(-dt * 2.6); a.spin += a.vel * dt;
    if (Math.abs(a.vel) < .001 && Math.abs(home - a.spin) < .001) { a.spin = home; a.vel = 0; }
  }
  // springs out with a little overshoot
  function pop(a, to, dt) {
    if (still()) { a.out = to; a.ov = 0; return; }
    a.ov += ((to - a.out) * 90 - a.ov * 12) * dt; a.out += a.ov * dt;
  }

  /* pointer */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, px: -1e4, py: -1e4 };
  addEventListener('pointermove', e => {
    mouse.px = e.clientX; mouse.py = e.clientY;
    if (e.pointerType === 'mouse') { mouse.tx = e.clientX / W * 2 - 1; mouse.ty = e.clientY / H * 2 - 1; }
  }, { passive: true });
  function handle(el, a, click) {
    let x = 0, t = 0, far = 0;
    el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); a.held = true; a.vel = 0; x = e.clientX; t = e.timeStamp; far = 0; });
    el.addEventListener('pointermove', e => {
      if (!a.held) return;
      const d = (e.clientX - x) * .011, dt = Math.max(8, e.timeStamp - t) / 1000;
      a.spin += d; a.vel = mix(a.vel, clamp(d / dt, -16, 16), .5); far += Math.abs(e.clientX - x); x = e.clientX; t = e.timeStamp; dirty = true;
    });
    const up = e => { if (!a.held) return; a.held = false; if (reduced.matches) { a.spin = a.vel = 0; dirty = true; } if (e.type === 'pointerup' && far < 6 && click) click(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  /* the wall: whichever site faces you, its object steps out of the screen */
  const wall = window.wall, heroEl = $('.hero');
  const hero = wall.panels.map(p => actor(p.dataset.obj));
  const intro = { t: scrollY < 80 && !still() ? 0 : 99, last: 2.5 };
  const seats = [[.1, .4], [.9, .43], [.22, .6], [.78, .6], [.06, .74], [.94, .74], [.5, .62], [.36, .78], [.64, .78]];

  /* every preview further down */
  const works = $$('.show').map(el => {
    const grab = $('.grab', el), a = actor(grab.dataset.obj), frame = $('.frame', el), link = $('.shot', el);
    handle(grab, a, () => link.click());
    return { el, grab, a, frame, side: el.closest('.left') ? -1 : 1, small: !!el.closest('.small') };
  });

  // an object of its own, with parts the page can move
  const own = make => { const [g, tilt] = make(), o = new T.Group(); o.add(g); o.userData.tilt = tilt; return [o, g]; };

  /* the vase in the editor */
  const [potModel, pot] = own(vase), nine = actor('vase', potModel), nineEl = $('.cms-img .grab'); handle(nineEl, nine);
  const want = new T.Color(GLAZE.tomato); let tall = 1, tallTo = 1;
  const readTall = () => { tallTo = mix(.56, 1.04, ($('#c-tall').value - 18) / 16); dirty = true; };
  $('#c-tall').addEventListener('input', readTall); readTall(); tall = tallTo;
  const readFinish = () => { want.set(GLAZE[$('[name=finish]:checked').value]); if (!still()) nine.vel = 9; dirty = true; };
  $$('[name=finish]').forEach(r => r.addEventListener('change', readFinish));

  /* the cup on the sample page, and the three things in the finder */
  const mug = actor('cup'), mugEl = $('.fp-obj');
  addEventListener('fit', () => { dirty = true; });
  const picks = $$('.pick-things i').map(el => ({ el, a: actor(el.dataset.obj), x: null }));
  $$('[name=want]').forEach(w => w.addEventListener('change', () => { dirty = true; }));

  /* the drift under the last question: push them around */
  const pile = $('.pile'), drift = ['lamp', 'phones', 'bell', 'cup', 'vase'].map((n, i) =>
    ({ a: actor(n), x: 0, y: 0, vx: 0, vy: 0, i, hx: i < 3 ? .17 + i * .33 : .33 + (i - 3) * .35, hy: i < 3 ? .37 : .83, z: 0, w: 0 }));
  let pileOn = false;
  $('.ask').addEventListener('change', () => { if (!still()) drift.forEach(d => { d.vy -= 160 + Math.random() * 200; d.a.vel += (d.i % 2 ? 1 : -1) * 7; }); });

  /* objects standing in the sentence */
  const words = $$('.slot').map(el => ({ el, a: actor(el.dataset.obj) }));

  /* the same headphones, with three amounts of motion */
  const lvl = $('.lvl-page'), lvlEl = $('.lvl-obj'), sunEl = $('.lvl-sun'), skies = $$('.sky', lvl), [tinModel, set] = own(phones), tin = actor('phones', tinModel); let lt = 0; handle(lvlEl, tin);
  $$('[name=lvl]').forEach(r => r.addEventListener('change', () => { lt = 0; tin.out = +r.value && !still() ? 0 : 1; tin.ov = tin.vel = tin.spin = 0; dirty = true; }));

  /* the lamp, from drawing to switched on */
  const top1 = new T.Plane(), low1 = new T.Plane(), top2 = new T.Plane(), low2 = new T.Plane(), plot = new T.Group(), mockEl = $('.mock-obj');
  const coarse = new T.Group(); coarse.add(lamp(16)[0]);
  const layers = [version(coarse, 'paper', [low1]), version(parts.lamp, 'clay', [top1, low2]), version(parts.lamp, 'real', [top2])];
  plot.add(...layers); plot.userData.tilt = parts.lamp.userData.tilt; const home = actor('lamp', plot); let lit = 0;

  let last = 0, clock = 0, blank = false;
  addEventListener('scroll', () => { dirty = true; }, { passive: true });

  /* the previews lie back, then stand up to meet you */
  function lay(w) {
    if (w.frame.classList.contains('live')) return;
    if (reduced.matches) { w.frame.style.transform = ''; return; }
    const r = w.el.getBoundingClientRect(); if (r.top > H * 1.3 || r.bottom < -H * .3) return;
    const p = ease((H * 1.02 - r.top) / (H * .82)), q = 1 - p;
    w.frame.style.transform = q < .001 ? '' : `perspective(1500px) translateY(${q * 60}px) rotateX(${q * 34}deg) rotateY(${q * (w.small ? 0 : -14 * w.side)}deg) scale(${1 - q * .1})`;
  }

  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
    if (document.hidden) return;
    const quiet = still();
    if (quiet && !dirty && !actors.some(a => a.held || a.vel)) return;
    dirty = false; if (!quiet) clock += dt;
    const m = quiet ? 0 : 1 - Math.exp(-dt * 5); mouse.x += (mouse.tx - mouse.x) * m; mouse.y += (mouse.ty - mouse.y) * m;
    let any = false;

    // hero
    const hr = heroEl.getBoundingClientRect();
    if (hr.bottom > 0) {
      intro.t += dt; const phone = W < 760;
      hero.forEach((a, i) => {
        const d = wall.offset(i), r = wall.panels[i].getBoundingClientRect();
        const ph = wall.panels[i].offsetHeight, away = clamp(-hr.top / (H * .7));
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        if (intro.t < intro.last && !phone) {
          // opening: they all arrive, then dive into their screens
          const s = seats[i], q = clamp((intro.t - i * .06) / .75), go = ease((intro.t - 1.15 - i * .07) / .75);
          const back = 1 + 2.2 * Math.pow(q - 1, 3) + 1.2 * Math.pow(q - 1, 2);
          const x = mix(s[0] * W, clamp(cx, -80, W + 80), go), y = mix(s[1] * H - scrollY, cy, go) - Math.sin(go * Math.PI) * 50;
          a.spin = (1 - q) * -4 + go * 3; if (q < 1 || go < 1) { any = place(a, x, y, H * .24 * back * (1 - go), { shadow: .22 * back * (1 - go), rx: mouse.y * .2, ry: mouse.x * .3, z: 200 }) || any; return; }
          a.spin = 0; a.out = 0; a.holder.visible = a.shadow.visible = false; return;
        }
        pop(a, Math.abs(d) < .42 ? 1 : 0, dt);
        const o = Math.max(0, a.out);
        if (o < .01) { a.holder.visible = a.shadow.visible = false; return; }
        if (a.name === 'ridgeline') openRoof(a.g, quiet ? 0 : ease(.5 - Math.cos(clock * .9) * .8));
        if (a.name === 'stayput') openChair(a.g, 0);
        const bob = quiet ? 0 : Math.sin(clock * 1.1 + a.k), S = ph * (phone ? .7 : .8);
        const pw = wall.panels[i].offsetWidth;
        any = place(a, cx + o * (pw * (phone ? .37 : .47)) + mouse.x * 14, cy + o * ph * (phone ? .13 : .04) + bob * 7 - away * 90, S * (.15 + .85 * o) * Math.min(1, o * 3),
          { rx: mouse.y * .3 + bob * .05, ry: mouse.x * .55 + (1 - o) * -3 + away * 1.4, rz: Math.sin(clock * .8 + a.k) * (quiet ? 0 : .05), shadow: clamp(o), z: 160 }) || any;
      });
    } else hero.forEach(a => { a.holder.visible = a.shadow.visible = false; });

    // previews
    works.forEach(w => {
      lay(w);
      const r = w.grab.getBoundingClientRect(), a = w.a;
      if (!r.height || r.top > H * 1.2 || r.bottom < -H * .2) { a.holder.visible = a.shadow.visible = false; if (r.top > H * 1.2) a.out = 0; return; }
      const f = w.el.getBoundingClientRect(), mid = (f.top + f.bottom) / 2;
      pop(a, f.top < H * .62 && f.bottom > H * .12 ? 1 : 0, dt); turn(a, dt);
      const o = Math.max(0, a.out), q = quiet ? 0 : clamp((H / 2 - mid) / H, -1, 1), bob = quiet ? 0 : Math.sin(clock * 1.2 + a.k);
      if (a.name === 'ridgeline') openRoof(a.g, quiet ? .6 : ease(.62 + q * 1.7));
      if (a.name === 'stayput') openChair(a.g, quiet ? 0 : ease(.15 + q * 1.9));
      const cx = f.left + f.width / 2, x = mix(cx, r.left + r.width / 2, o), y = mix(mid, r.top + r.height / 2, o) - q * r.height * .22 + bob * 6;
      any = place(a, x, y, r.height * .98 * o, { rx: -q * .5 + mouse.y * .1, ry: q * 1.7 * w.side + mouse.x * .3 + (1 - o) * -3 * w.side, rz: bob * .04 - q * .12 * w.side, shadow: clamp(o) * .9, z: 160 }) || any;
    });

    // the sentence
    words.forEach(({ el, a }) => {
      const r = el.getBoundingClientRect(); if (r.bottom < -80 || r.top > H + 80) { a.holder.visible = a.shadow.visible = false; return; }
      pop(a, el.classList.contains('lit') ? 1 : 0, dt); const o = Math.max(0, a.out), bob = quiet ? 0 : Math.sin(clock * 1.3 + a.k);
      any = place(a, r.left + r.width / 2, r.top + r.height / 2 + bob * 3, r.height * 1.45 * o, { ry: (1 - o) * -4 + mouse.x * .5, rx: mouse.y * .3, rz: bob * .06, shadow: 0, z: 60 }) || any;
    });

    // the same headphones, three ways
    {
      const r = lvlEl.getBoundingClientRect(), mode = +lvl.dataset.mode;
      if (r.bottom > 0 && r.top < H && r.height) {
        lt += quiet ? 0 : dt; if (mode) pop(tin, 1, dt); else tin.out = 1;
        // night falls, the moon comes down, and the headphones turn and come apart
        const u = mode === 2 ? .5 - Math.cos(lt / 9 * TAU) * .5 : 0;
        sunEl.style.transform = mode === 2 ? `translateY(${(ease(u) * 215).toFixed(1)}%)` : '';
        skies[0].style.opacity = ease(u * 2); skies[1].style.opacity = ease(u * 2 - 1); lvl.classList.toggle('night', u > .72);
        turn(tin, dt); const bob = mode && !quiet ? Math.sin(lt * 1.3) : 0, o = Math.max(0, tin.out), big = Math.min(r.height * .92, r.width * 1.12); set.userData.open(mode === 2 ? ease(Math.sin(u * Math.PI) * 1.25 - .2) : 0);
        any = place(tin, r.left + r.width / 2, r.top + r.height / 2 + (1 - o) * 120 + bob * (mode === 2 ? 14 : 5), big * (.7 + .3 * o), {
          ry: mode === 2 ? u * TAU + mouse.x * .4 : 0, rx: mode === 2 ? bob * .12 : 0, rz: mode === 2 && !quiet ? (u - .5) * .5 : 0, shadow: .5, z: 60 }) || any;
      } else tin.holder.visible = tin.shadow.visible = false;
    }

    // the lamp goes up with the process, and comes on at launch
    {
      const r = mockEl.getBoundingClientRect(), p = window.build.p;
      if (r.height > 40 && r.bottom > 0 && r.top < H) {
        const base = H / 2 - r.bottom, high = r.height * 1.12, y1 = base - 10 + ease(p - .1) * high, y2 = base - 10 + ease(p - 1.1) * high;
        // each plane keeps what is under (top) or over (low) its height
        top1.normal.set(0, -1, 0); top1.constant = y1; low1.normal.set(0, 1, 0); low1.constant = -y1;
        top2.normal.set(0, -1, 0); top2.constant = y2; low2.normal.set(0, 1, 0); low2.constant = -y2;
        layers[0].visible = p < 1.1; layers[1].visible = p > .1 && p < 2.1; layers[2].visible = p > 1.1;
        const on = p > 2.5 ? 1 : 0; lit = quiet ? on : mix(lit, on, 1 - Math.exp(-dt * 9)); light(layers[2], lit);
        const s = Math.min(r.height * .97, r.width * .9);
        any = place(home, r.left + r.width / 2 - s * .05, r.top + r.height * .5, s, { ry: quiet ? 0 : (p - 1.5) * .3 + mouse.x * .2, shadow: 0, z: 0 }) || any;
      } else home.holder.visible = home.shadow.visible = false;
    }

    // the sample page and the finder
    {
      const r = mugEl.getBoundingClientRect(), s = Math.min(r.width * .98, r.height * 1.05);
      any = place(mug, r.left + r.width / 2, r.top + r.height / 2, s, { rx: mouse.y * .1, ry: mouse.x * .5 + (quiet ? 0 : Math.sin(clock * .5) * .25), shadow: .7, ground: .3, z: 60 }) || any;
      picks.forEach(q => {
        const b = q.el.getBoundingClientRect(), bob = quiet ? 0 : Math.sin(clock * 1.1 + q.a.k);
        if (b.bottom < -50 || b.top > H + 50 || !b.height) { q.a.holder.visible = q.a.shadow.visible = false; q.x = null; return; }
        const off = q.el.classList.contains('off'), to = b.left + b.width / 2; pop(q.a, off ? 0 : 1, dt);
        q.x = q.x === null || quiet || q.a.out < .02 ? to : mix(q.x, to, 1 - Math.exp(-dt * 7));
        const full = q.el.parentElement.clientWidth / Math.max(1, picks.filter(z => !z.el.classList.contains('off')).length);
        q.s = q.s && !quiet ? mix(q.s, Math.min(b.height * .95, full * .98), 1 - Math.exp(-dt * 7)) : Math.min(b.height * .95, full * .98);
        any = place(q.a, q.x, b.top + b.height * .48 + bob * 5, q.s * Math.max(0, q.a.out), { ry: mouse.x * .4 + (1 - clamp(q.a.out)) * -3, rx: mouse.y * .12, shadow: clamp(q.a.out) * .6, ground: .5, z: 60 }) || any;
      });
    }

    // editor
    {
      const r = nineEl.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) {
        turn(nine, dt); pot.userData.glaze.color.lerp(want, quiet ? 1 : 1 - Math.exp(-dt * 7));
        tall = quiet ? tallTo : mix(tall, tallTo, 1 - Math.exp(-dt * 9)); pot.userData.raise(tall);
        const s = Math.min(r.height * .7, r.width * .95);
        any = place(nine, r.left + r.width / 2, r.top + r.height * .56, s, { ry: mouse.x * .35, rx: mouse.y * .08, shadow: 0, z: 60 }) || any;
        nine.shadow.visible = true; nine.shadow.position.set(r.left + r.width / 2 - W / 2 + s * .04, H / 2 - (r.top + r.height * .56) - s * .43, -s); nine.shadow.scale.set(s * .7, s * .2, 1); nine.shadow.material.opacity = .9;
      } else nine.holder.visible = nine.shadow.visible = false;
    }

    // drift
    {
      const r = pile.getBoundingClientRect(), near = r.height && r.top < H * 1.05 && r.bottom > -40;
      if (near) {
        const s = Math.min(r.width * .33, r.height * .44), R = s * .42;
        if (!pileOn) { pileOn = true; drift.forEach(d => { d.x = d.hx * r.width; d.y = quiet ? d.hy * r.height : r.height + 200 + d.i * 60; d.vx = d.vy = 0; d.a.spin = quiet ? 0 : -5; }); }
        const mx = mouse.px - r.left, my = mouse.py - r.top;
        if (quiet) drift.forEach(d => { d.x = d.hx * r.width; d.y = d.hy * r.height; });
        else drift.forEach(d => {
          const hx = d.hx * r.width + Math.sin(clock * .5 + d.i * 2) * 14, hy = d.hy * r.height + Math.cos(clock * .6 + d.i * 1.7) * 14;
          d.vx += (hx - d.x) * 9 * dt; d.vy += (hy - d.y) * 9 * dt;
          const dx = d.x - mx, dy = d.y - my, l = Math.hypot(dx, dy) || 1;
          if (l < R * 1.7) { const f = (1 - l / (R * 1.7)) * 3600 * dt; d.vx += dx / l * f; d.vy += dy / l * f; d.a.vel += Math.sign(dx) * f * .035; d.w += dx / l * f * .003; }
          drift.forEach(e => { if (e.i <= d.i) return; const ex = e.x - d.x, ey = e.y - d.y, n = Math.hypot(ex, ey) || 1, over = R * 1.85 - n; if (over > 0) { const k = over * 24 * dt; d.vx -= ex / n * k; d.vy -= ey / n * k; e.vx += ex / n * k; e.vy += ey / n * k; } });
          const drag = Math.exp(-dt * 2.4); d.vx *= drag; d.vy *= drag; d.x += d.vx * dt; d.y += d.vy * dt;
          d.w += (-d.z * 12 - d.w * 3) * dt; d.z += d.w * dt;
        });
        drift.forEach(d => { turn(d.a, dt); any = place(d.a, r.left + d.x, r.top + d.y, s, { rz: d.z, rx: mouse.y * .15, ry: mouse.x * .3, shadow: .32 }) || any; });
      } else { if (r.top > H * 1.05) pileOn = false; drift.forEach(d => { d.a.holder.visible = d.a.shadow.visible = false; }); }
    }

    if (any || !blank) { renderer.render(scene, cam); blank = !any; }
  }
  actors.forEach(a => { a.holder.visible = true; }); renderer.compile(scene, cam); actors.forEach(a => { a.holder.visible = false; });
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('gl'));
  requestAnimationFrame(frame);
}
