// One object from every site we built, then five of our own. Each is modelled here in code and stands about one unit tall.
import * as T from './vendor/three.min.js';

const std = o => new T.MeshPhysicalMaterial(o);
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
const smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

/* a photo studio for the reflections: soft boxes on white, dark cards so metal has an edge */
export function studio(renderer) {
  const s = new T.Scene(), box = (w, h, x, y, z, v, c = 0xffffff) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(v), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  s.background = new T.Color(0.62, 0.64, 0.67);
  box(7, 9, -7, 4, 5, 5.5); box(4, 10, 8, 2, 3, 3.6); box(12, 5, 0, 9, 1, 3.2); box(10, 3, 0, -8, 3, .75);
  box(2.4, 12, -3.4, 0, 8, .06, 0x223044); box(2, 12, 4.4, 0, 7, .1, 0x223044); box(5, 12, 0, 0, -9, .18, 0x334055);
  const p = new T.PMREMGenerator(renderer), env = p.fromScene(s, .035).texture; p.dispose(); return env;
}

/* a surface from a function of u and v, with colour per point */
function surface(nu, nv, at, paint) {
  const pos = [], col = [], idx = [], c = new T.Color();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv; pos.push(...at(u, v)); if (paint) { paint(c, u, v); col.push(c.r, c.g, c.b); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  if (paint) g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx); g.computeVertexNormals();
  // close the seam where v = 0 meets v = 1
  const n = g.attributes.normal;
  for (let i = 0; i <= nu; i++) { const a = i * (nv + 1), b = a + nv; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

/* ---------- the bun ---------- */
function bun() {
  const g = new T.Group(), TAU = Math.PI * 2, turns = 3.3;
  const wob = a => Math.sin(a * 3 + 1) * .5 + Math.sin(a * 5 + 2.2) * .3 + Math.sin(a * 9) * .2;
  const ridge = (r, a) => { const p = r * turns - a / TAU, f = p - Math.floor(p); const d = Math.min(f, 1 - f); return 1.02 - Math.exp(-d * d * 42); };
  // profile: over the top, round the shoulder, down the side, under
  const prof = u => {
    if (u < .5) { const r = u / .5 * .86; return [r, .36 + .05 * (1 - r * r), r]; }
    if (u < .62) { const t = (u - .5) / .12 * Math.PI / 2; return [.86 + .13 * Math.sin(t), .23 + .13 * Math.cos(t), 1]; }
    if (u < .9) { const t = (u - .62) / .28; return [.99 + .035 * Math.sin(t * Math.PI), .23 - .56 * t, 1]; }
    const t = (u - .9) / .1; return [.99 * (1 - t), -.33 - .06 * Math.sin(Math.min(1, t * 3) * Math.PI / 2), 1];
  };
  const dough = surface(140, 210, (u, v) => {
    const a = v * TAU; let [r, y, k] = prof(u);
    if (u < .5) y += (ridge(k, a) - .7) * .13 * smooth(0, .12, k); else r *= 1 + .012 * wob(a);
    if (u >= .5 && u < .62) y += (ridge(1, a) - .7) * .13 * (1 - (u - .5) / .12);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }, (c, u, v) => {
    const k = prof(u)[2], h = u < .5 ? ridge(k, v * TAU) : 1;
    c.set(0xd99a55); if (u > .6) c.lerp(new T.Color(0xa8622b), smooth(.6, .9, u) * .75); c.lerp(new T.Color(0x4a1d0b), 1 - smooth(.25, .75, h));
  });
  g.add(mesh(dough, std({ vertexColors: true, roughness: .62, clearcoat: .25, clearcoatRoughness: .5 })));
  // frosting: follows the swirl, spills over the edge in slow drips
  const drip = a => .1 + .34 * Math.pow(Math.max(0, Math.sin(a * 4 + Math.sin(a * 2) * 1.2) * .6 + Math.sin(a * 7 + 1) * .4), 1.6) + .06 * wob(a);
  const along = (u, L) => u < .7 ? u / .7 * .86 : u < .82 ? .86 + (u - .7) / .12 * .2 : 1.06 + (u - .82) / .18 * L;
  const cream = surface(150, 230, (u, v) => {
    const a = v * TAU, L = drip(a), s = along(u, L); let r, y, nr = 0, ny = 1;
    if (s < .86) { r = s; y = .36 + .05 * (1 - r * r) + (ridge(r, a) - .6) * .13 * smooth(0, .15, r); }
    else if (s < 1.06) { const t = (s - .86) / .2 * Math.PI / 2; r = .86 + .13 * Math.sin(t); y = .23 + .13 * Math.cos(t) + (ridge(1, a) - .6) * .13 * Math.cos(t); nr = Math.sin(t); ny = Math.cos(t); }
    else { r = 1.0; y = .23 - (s - 1.06); nr = 1; ny = 0; }
    const thick = .055 * Math.sqrt(Math.max(0, 1 - Math.pow(u, 7))) + .03 * smooth(.7, .93, u) * (1 - smooth(.95, 1, u)) - .012 * smooth(.97, 1, u);
    return [Math.cos(a) * (r + nr * thick), y + ny * thick, Math.sin(a) * (r + nr * thick)];
  }, (c, u, v) => {
    // cinnamon shows through where the frosting sinks into the swirl
    const a = v * TAU, s = along(u, drip(a)), k = s < .9 ? ridge(Math.min(s, .86), a) : 1;
    c.set(0xfff0d6).lerp(new T.Color(0xb9692f), (1 - smooth(.05, .6, k)) * .8 * smooth(.03, .15, s));
  });
  g.add(mesh(cream, std({ vertexColors: true, roughness: .28, clearcoat: .7, clearcoatRoughness: .18, side: T.DoubleSide })));
  g.scale.setScalar(.54); return [g, [.72, 0, .1]];
}

/* ---------- a slim can with a printed wrap ---------- */
function can(tint, ink, anis) {
  return tex => {
    const g = new T.Group(), P = (...a) => a.map(([x, y]) => new T.Vector2(x, y));
    const metal = std({ color: tint, metalness: 1, roughness: .24, side: T.DoubleSide });
    const body = metal.clone(); body.side = 0;
    if (tex) { tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; }
    const H = 2.1;
    g.add(mesh(new T.CylinderGeometry(1, 1, H * 2, 96, 1, true), body));
    if (tex) g.add(mesh(new T.CylinderGeometry(1.004, 1.004, H * 2, 96, 1, true), std({ map: tex, transparent: true, roughness: .45, metalness: ink, depthWrite: false })));
    g.add(mesh(new T.LatheGeometry(P([1, H], [.985, H + .1], [.93, H + .24], [.86, H + .36], [.845, H + .42], [.875, H + .47], [.9, H + .5], [.885, H + .535], [.85, H + .53], [.83, H + .44], [.79, H + .4], [.75, H + .43], [0, H + .43]), 96), metal));
    g.add(mesh(new T.LatheGeometry(P([0, -H - .16], [.6, -H - .18], [.7, -H - .3], [.76, -H - .3], [.86, -H - .2], [.97, -H - .08], [1, -H]), 96), metal));
    const tab = mesh(new T.TorusGeometry(.2, .05, 10, 40), metal, 0, H + .47, .12); tab.rotation.x = Math.PI / 2; tab.scale.set(.85, 1.35, .7); g.add(tab);
    g.scale.setScalar(.2); g.rotation.y = -Math.PI / 2; const o = new T.Group(); o.add(g); return [o, [.1, 0, -.24]];
  };
}

/* ---------- the star out of the Spark logo ---------- */
function star() {
  const g = new T.Group(), m = std({ color: 0xbccfff, metalness: 1, roughness: .16, flatShading: true });
  const spike = (a, len, w, tip = 0) => { const o = mesh(new T.OctahedronGeometry(1), m); o.scale.set(w, len, w); o.rotation.z = a; o.rotation.x = tip; return o; };
  for (let i = 0; i < 4; i++) g.add(spike(i * Math.PI / 4, i % 2 ? .4 : .66, i % 2 ? .07 : .095));
  const z = spike(0, .5, .09); z.rotation.x = Math.PI / 2; g.add(z);
  [[1, 1], [1, -1]].forEach(([a, b]) => { const q = mesh(new T.OctahedronGeometry(1), m); q.scale.set(.05, .36, .05); q.rotation.set(a * .9, 0, b * .9); g.add(q); });
  return [g, [.2, .35, .12]];
}

/* ---------- the stool ---------- */
function stool() {
  const g = new T.Group(), wood = std({ color: 0xe0b27a, roughness: .55, clearcoat: .2, clearcoatRoughness: .5 }), dark = std({ color: 0xa8733f, roughness: .7 });
  const top = std({ color: 0xe63208, roughness: .6, clearcoat: .15, clearcoatRoughness: .4, envMapIntensity: .45 });
  const seat = new T.Group();
  for (let i = 0; i < 5; i++) seat.add(mesh(new T.CylinderGeometry(.34 - (i % 2) * .003, .34 - (i % 2) * .003, .0135, 72), i % 2 ? dark : wood, 0, -i * .0135, 0));
  const V = (x, y) => new T.Vector2(x, y);
  seat.add(mesh(new T.LatheGeometry([V(.34, -.004), V(.342, .006), V(.337, .016), V(.325, .02), V(0, .02)], 72), top));
  const legs = new T.Group(), bars = new T.Group(), up = new T.Vector3(0, 1, 0);
  const rod = (parent, a, b, r0, r1) => { const d = b.clone().sub(a), o = mesh(new T.CylinderGeometry(r1, r0, d.length(), 24), wood); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, d.normalize()); parent.add(o); };
  const foot = i => { const a = i * Math.PI / 2 + Math.PI / 4; return [Math.cos(a), Math.sin(a)]; };
  for (let i = 0; i < 4; i++) { const [x, z] = foot(i); rod(legs, new T.Vector3(x * .34, -.9, z * .34), new T.Vector3(x * .235, 0, z * .235), .021, .031); }
  [0, 1].forEach(i => { const [x, z] = foot(i), y = -.56 + i * .035, k = .30; rod(bars, new T.Vector3(x * k, y, z * k), new T.Vector3(-x * k, y, -z * k), .017, .017); });
  g.add(seat, legs, bars); seat.position.y = .45; legs.position.y = bars.position.y = .4;
  return [g, [.32, .5, 0]];
}

/* ---------- the calendar for Skedjual ---------- */
function rounded(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function calendar() {
  const g = new T.Group(), c = document.createElement('canvas'); c.width = 768; c.height = 800;
  const x = c.getContext('2d'), now = new Date(); x.fillStyle = '#fff'; x.fillRect(0, 0, 768, 800);
  x.fillStyle = '#7cc4e8'; x.fillRect(0, 0, 768, 210); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#0d0f13'; x.font = '700 92px Onest, Arial'; x.fillText(now.toLocaleDateString('en-GB', { month: 'long' }), 384, 124);
  const first = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7, days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  x.font = '600 46px Onest, Arial';
  for (let d = 1; d <= days; d++) { const k = first + d - 1, px = 90 + (k % 7) * 98, py = 288 + Math.floor(k / 7) * 88; const on = d === now.getDate(); if (on) { x.fillStyle = '#0d0f13'; x.beginPath(); x.arc(px, py - 2, 41, 0, 7); x.fill(); } x.fillStyle = on ? '#fff' : '#0d0f13'; x.fillText(d, px, py); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const W = .84, H = .875, s = new T.ExtrudeGeometry(rounded(W, H, .11), { depth: .1, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 6, curveSegments: 20 });
  g.add(mesh(s, std({ color: 0xf6f9fb, roughness: .3, clearcoat: .6, clearcoatRoughness: .2 }), 0, 0, -.05));
  const f = new T.ShapeGeometry(rounded(W, H, .11), 20), p = f.attributes.position, uv = f.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + .5, p.getY(i) / H + .5);
  g.add(mesh(f, std({ map: t, roughness: .4, clearcoat: .4, clearcoatRoughness: .2 }), 0, 0, .0745));
  const steel = std({ color: 0xd9dde2, metalness: 1, roughness: .18 });
  [-.2, .2].forEach(px => { const r = mesh(new T.TorusGeometry(.085, .02, 14, 40), steel, px, .45, .02); r.rotation.y = Math.PI / 2; g.add(r); });
  return [g, [.12, -.45, .06]];
}

/* ---------- the house for Ridgeline. Its roof comes apart in layers ---------- */
function drawn(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
function house() {
  const g = new T.Group(), L = 1, D = .64, WH = .5, RISE = .35, Y = -.48;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const courses = (cols, rows, joint, shades) => drawn(512, 512, (x, w, h) => {
    x.fillStyle = joint; x.fillRect(0, 0, w, h); const bw = w / cols, bh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) { x.fillStyle = shades[Math.floor(rnd() * shades.length)]; x.fillRect((c + (r % 2) / 2) * bw + 1, r * bh + 1, bw - 2, bh - 2); if (c < 0 && r % 2) x.fillRect((cols - .5) * bw + 1, r * bh + 1, bw - 2, bh - 2); }
  });
  const brickTex = courses(8, 20, '#cdbfa6', ['#dccbaa', '#d3c09c', '#e2d3b5', '#cdb891', '#d9c7a4']);
  const slateTex = courses(14, 14, '#2c2f36', ['#4a4e58', '#424650', '#535762', '#3d414b', '#4d4c59']);
  const brick = (u, v) => { const t = brickTex.clone(); t.repeat.set(u, v); return std({ map: t, color: 0xc6c5c5, roughness: .95, envMapIntensity: .85 }); };
  const slate = std({ map: slateTex, color: 0xb9bcc4, roughness: .7 }); slateTex.repeat.set(2, 1);
  const white = std({ color: 0xf4f4f0, roughness: .5 }), wood = std({ color: 0xd9ab6c, roughness: .7 }), dark = std({ color: 0x1b1e24, roughness: .4 });
  const box = (w, h, d, m, x, y, z, to = g) => { const o = mesh(new T.BoxGeometry(w, h, d), m, x, y, z); to.add(o); return o; };
  const side = brick(1.6, 1.25), front = brick(2.5, 1.25);
  box(L, WH, D, [side, side, wood, wood, front, front], 0, Y + WH / 2, 0);
  box(L + .03, .03, D + .03, std({ color: 0xc9bfae, roughness: .9 }), 0, Y + .005, 0);
  // gable ends
  const tri = new T.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, RISE);
  const gm = brick(2.5, 2.5);
  [-1, 1].forEach(s => { const o = mesh(new T.ExtrudeGeometry(tri, { depth: .03, bevelEnabled: false }), gm, s > 0 ? L / 2 - .03 : -L / 2, Y + WH, 0); o.rotation.y = Math.PI / 2; g.add(o); });
  // sash windows and a door
  const sash = drawn(128, 176, (x, w, h) => { x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#22344a'); gr.addColorStop(1, '#0c1622'); x.fillStyle = gr; x.fillRect(12 + c * 36, 12 + r * 39 + (r > 1 ? 4 : 0), 32, 35); } });
  const glass = std({ map: sash, roughness: .2, clearcoat: .6 }), wg = new T.BoxGeometry(.125, .17, .012);
  const win = (x, y, z, ry) => { const o = mesh(wg, [white, white, white, white, glass, glass], x, Y + y, z); o.rotation.y = ry; g.add(o); const s = mesh(new T.BoxGeometry(.15, .016, .035), white, x, Y + y - .093, z); s.rotation.y = ry; g.add(s); };
  [1, -1].forEach(s => { const z = s * (D / 2 + .004), ry = s > 0 ? 0 : Math.PI; [-.32, 0, .32].forEach(x => win(x, .37, z, ry)); [-.32, .32].forEach(x => win(x, .14, z, ry)); });
  [1, -1].forEach(s => [.14, .37].forEach(y => win(s * (L / 2 + .004), y, 0, s * Math.PI / 2)));
  box(.13, .235, .012, white, 0, Y + .125, D / 2 + .004); box(.098, .205, .016, std({ color: 0x14283c, roughness: .35, clearcoat: .6 }), 0, Y + .112, D / 2 + .008);
  box(.19, .016, .07, white, 0, Y + .252, D / 2 + .034); box(.17, .02, .07, white, 0, Y + .01, D / 2 + .04);
  // roof: rafters stay, everything above them lifts
  const run = Math.hypot(D / 2, RISE), a = Math.atan2(RISE, D / 2), over = .045;
  const layer = name => { const o = new T.Group(); o.name = name; o.position.y = 0; g.add(o); return o; };
  const slope = (to, w, len, th, m, up, along = 0, x = 0) => [1, -1].forEach(s => {
    const mid = run / 2 + over / 2 - along, o = box(w, th, len, m, x, Y + WH + RISE - Math.sin(a) * mid + Math.cos(a) * up, s * (Math.cos(a) * mid + Math.sin(a) * up), to); o.rotation.x = s * a; return o; });
  for (let i = 0; i < 11; i++) slope(g, .018, run, .03, wood, .0, over / 2, -L / 2 + .06 + i * (L - .12) / 10);
  const felt = layer('l1'), batten = layer('l2'), top = layer('l3'), cap = layer('l4');
  slope(felt, L + .02, run + over, .006, std({ color: 0x8b93a0, roughness: .8 }), .022);
  for (let i = 0; i < 9; i++) slope(batten, L + .02, .012, .01, wood, .03, (i - 4) * (run / 8.4));
  slope(top, L + .06, run + over, .018, [slate, slate, slate, slate, slate, slate], .046);
  [1, -1].forEach(s => slope(top, .014, run + over, .05, white, .03, 0, s * (L / 2 + .032)));
  [1, -1].forEach(s => { const o = mesh(new T.CylinderGeometry(.014, .014, L + .07, 12), dark, 0, Y + WH - .035, s * (D / 2 + .05)); o.rotation.z = Math.PI / 2; g.add(o); });
  g.add(mesh(new T.CylinderGeometry(.01, .01, WH - .05, 10), dark, L / 2 - .02, Y + WH / 2 - .02, D / 2 + .02));
  const ridge = mesh(new T.CylinderGeometry(.02, .02, L + .07, 16), dark, 0, Y + WH + RISE + .062, 0); ridge.rotation.set(0, 0, Math.PI / 2); cap.add(ridge);
  box(.15, .3, .13, brick(.5, .8), -.26, Y + WH + RISE + .07, 0, cap); box(.175, .025, .155, white, -.26, Y + WH + RISE + .225, 0, cap); box(.2, .03, .18, dark, -.26, Y + WH + RISE - .06, 0, cap);
  const clay = std({ color: 0xc0643a, roughness: .8 }); [-.035, .035].forEach(d => cap.add(mesh(new T.CylinderGeometry(.022, .027, .085, 20), clay, -.26 + d, Y + WH + RISE + .275, 0)));
  return [g, [.2, -.55, 0]];
}
// k runs from a finished roof to one spread out in the air
export function openRoof(g, k) { [.07, .16, .27, .4].forEach((h, i) => { g.getObjectByName('l' + (i + 1)).position.y = h * k; }); }

/* ---------- the island green for Maray ---------- */
function island() {
  const g = new T.Group(), flat = (m, x, y, z, rx = 1, rz = 1) => { m.position.set(x, y, z); m.scale.set(rx, 1, rz); g.add(m); return m; };
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const turf = (a, b, n) => drawn(512, 512, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); if (n) for (let i = 0; i < n; i += 2) { x.fillStyle = b; x.fillRect(i * w / n, 0, w / n, h); } for (let i = 0; i < 9000; i++) { x.fillStyle = rnd() > .5 ? 'rgba(255,255,200,.07)' : 'rgba(10,50,10,.09)'; x.fillRect(rnd() * w, rnd() * h, 2, 3); } });
  const rough = std({ map: turf('#4a6b28', '#4a6b28', 0), roughness: .95 }), green = std({ map: turf('#6d9436', '#62882f', 0), roughness: .9 });
  const sand = std({ color: 0xefdcb0, roughness: 1 }), stone = [0xb9ab93, 0xa89a82, 0xc8bca6, 0x978a75].map(c => std({ color: c, roughness: .95 })), wood = std({ color: 0x9a6a43, roughness: .75 }), white = std({ color: 0xf6f4ee, roughness: .4 });
  // the island is an oval, a little lower at the front
  const A = .5, B = .36;
  flat(lathe([[0, -.05], [.44, -.05], [.475, .02], [.47, .045], [.44, .055], [0, .058]], rough, 96), 0, 0, 0, 1, B / A);
  flat(lathe([[.345, -.004], [.33, 0], [0, 0]], green, 80), -.03, .064, -.01, 1, .7);
  // a stone wall, two courses round the edge
  const rock = new T.SphereGeometry(.034, 9, 7);
  [[-.012, 60], [-.058, 56]].forEach(([y, n], c) => { for (let i = 0; i < n; i++) { const t = (i + c / 2) / n * TAU, m = mesh(rock, stone[Math.floor(rnd() * 4)], Math.cos(t) * (A - .018 + rnd() * .012), y, Math.sin(t) * (B - .018 + rnd() * .012)); m.scale.set(1 + rnd() * .3, .78, .9); m.rotation.y = -t + Math.PI / 2; g.add(m); } });
  // bunkers with a raised lip
  [[.16, .2, .115, .6], [-.27, .13, .085, .7], [.24, -.17, .08, .65]].forEach(([x, z, r, k]) => {
    flat(lathe([[r + .036, -.006], [r + .03, .004], [r + .012, .01], [r, 0]], rough, 48), x, .064, z, 1, k);
    flat(lathe([[r + .004, .008], [r * .7, .005], [0, .004]], sand, 48), x, .063, z, 1, k); });
  // the flag, the hole and a ball
  g.add(mesh(new T.CylinderGeometry(.0065, .0065, .5, 14), white, .02, .31, -.05));
  const cloth = new T.PlaneGeometry(.2, .125, 24, 8), at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) { const x = at.getX(i) + .1; at.setZ(i, Math.sin(x * 34) * .016 * x * 6); at.setY(i, at.getY(i) * (1 - x * 1.6)); }
  cloth.computeVertexNormals(); g.add(mesh(cloth, std({ color: 0xe8421c, roughness: .6, side: T.DoubleSide }), .125, .495, -.05));
  g.add(mesh(new T.CylinderGeometry(.018, .018, .002, 24), std({ color: 0x1c2a14, roughness: 1 }), .02, .066, -.05), mesh(new T.SphereGeometry(.0165, 24, 16), white, -.12, .082, .07));
  // the bridge to the shore
  const deck = new T.Group(); deck.position.set(.44, .03, .02); deck.rotation.y = -.22; g.add(deck);
  const box = (w, h, d, x, y, z, m = wood) => deck.add(mesh(new T.BoxGeometry(w, h, d), m, x, y, z));
  for (let i = 0; i < 12; i++) box(.021, .014, .12, .02 + i * .024, 0, 0);
  [-.056, .056].forEach(z => { box(.29, .01, .01, .145, .075, z, white); for (let i = 0; i < 4; i++) { box(.01, .08, .01, .02 + i * .086, .036, z, white); if (i) box(.018, .13, .018, .02 + i * .086, -.065, z); } });
  g.position.set(-.09, -.14, 0); const o = new T.Group(); o.add(g); return [o, [.42, -.35, 0]];
}

/* ---------- the armchair for Stayput, in layers that lift apart ---------- */
function armchair() {
  const g = new T.Group(), loop = drawn(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { x.strokeStyle = r() > .5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * 3, 0, 5); x.stroke(); } });
  loop.colorSpace = '';
  const wool = (u, v) => { const t = loop.clone(); t.repeat.set(u, v); return std({ color: 0x64859f, roughness: 1, bumpMap: t, bumpScale: 2.2, sheen: .35, sheenRoughness: .6, sheenColor: new T.Color(0xcfe2f5), envMapIntensity: .8 }); };
  const foam = std({ color: 0xf6e6bd, roughness: .9 }), birch = std({ color: 0xd9ac74, roughness: .55, clearcoat: .25 }), steel = std({ color: 0xe3e6ea, metalness: 1, roughness: .14 });
  // a fat roll bent round the back, with rounded ends
  const roll = (R, r, tall, m, span = 1.9) => { const o = new T.Group(), a0 = Math.PI * 1.5 - span, a1 = Math.PI * 1.5 + span, P = t => new T.Vector3(Math.cos(t) * R, 0, Math.sin(t) * R);
    const path = new T.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => P(a0 + (a1 - a0) * i / 39)));
    o.add(mesh(new T.TubeGeometry(path, 120, r, 36), m)); [a0, a1].forEach(t => { const c = mesh(new T.SphereGeometry(r, 36, 28), m); c.position.copy(P(t)); o.add(c); }); o.scale.y = tall; return o; };
  const cushion = (R, h, m, soft = .5) => { const e = h * soft; return lathe([[0, -h / 2], ...arc(R - e, -h / 2 + e, e, -Math.PI / 2, 0, 10), ...arc(R - e, h / 2 - e, e, 0, Math.PI / 2, 10), [0, h / 2 + .008]], m, 80); };
  const back = roll(.3, .125, 1.12, wool(12, 5)), latex = roll(.3, .088, 1.1, foam, 1.84), seat = cushion(.305, .17, wool(12, 3)), disc = cushion(.27, .05, foam, .4);
  const shell = new T.Group(), wrap = new T.Shape(); { const a0 = Math.PI * 1.5 - 1.75, a1 = Math.PI * 1.5 + 1.75; wrap.absarc(0, 0, .315, a0, a1, false); wrap.absarc(0, 0, .297, a1, a0, true); }
  const ply = mesh(new T.ExtrudeGeometry(wrap, { depth: .12, bevelEnabled: false, curveSegments: 72 }), birch, 0, .06); ply.rotation.x = Math.PI / 2; shell.add(ply);
  const slats = new T.Group(), ring = mesh(new T.TorusGeometry(.262, .016, 14, 72), birch); ring.rotation.x = Math.PI / 2; slats.add(ring);
  for (let i = -3; i <= 3; i++) { const l = Math.sqrt(.262 ** 2 - (i * .068) ** 2) * 2; slats.add(mesh(new T.BoxGeometry(l, .008, .036), birch, 0, .006, i * .068), mesh(new T.BoxGeometry(.036, .008, l), birch, i * .068, -.004, 0)); }
  // one bent chrome tube each side, joined under the seat
  const frame = new T.Group(), tube = (pts, shut) => frame.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), !!shut, 'catmullrom', .35), 150, .0155, 16, !!shut), steel));
  [-1, 1].forEach(s => tube([[s * .2, .2, -.2], [s * .28, .195, .1], [s * .285, .18, .23], [s * .285, .05, .3], [s * .285, -.09, .345], [s * .28, -.11, .3], [s * .27, -.11, 0], [s * .265, -.11, -.24], [s * .2, -.11, -.29], [0, -.11, -.295]]));
  const hoop = mesh(new T.TorusGeometry(.225, .0135, 14, 72), steel, 0, .2); hoop.rotation.x = Math.PI / 2; frame.add(hoop);
  const all = [[back, .49, .5], [latex, .49, .335], [shell, .47, .235], [seat, .345, .16], [disc, .265, .1], [slats, .228, .04], [frame, 0, 0]];
  all.forEach(([m, y], i) => { const l = named(new T.Group(), 'c' + i); l.add(m); m.position.y = y; g.add(l); });
  g.position.y = -.28; const o = new T.Group(); o.add(g); openChair(o, 0); return [o, [.3, -.6, 0]];
}
const LIFT = [.42, .25, .14, .16, .1, .045, 0];
// k runs from a finished chair to one with its layers in the air; it sinks as it opens so it stays centred
export function openChair(g, k) { LIFT.forEach((h, i) => { const l = g.getObjectByName('c' + i); l.position.y = (h - .2) * k; l.visible = i === 0 || i === 3 || i === 6 || k > .01; }); }

/* ---------- our own objects, used everywhere outside the portfolio ---------- */
const V2 = (x, y) => new T.Vector2(x, y);
const lathe = (pts, m, n, x = 0, y = 0, z = 0) => mesh(new T.LatheGeometry(pts.map(p => V2(...p)), n), m, x, y, z);
const arc = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
const PI = Math.PI, TAU = PI * 2;
function named(o, name) { o.name = name; return o; }

/* a desk lamp. `n` is how finely it is cut, a coarse one is used for the drawing */
export function lamp(n = 96) {
  const g = new T.Group(), red = std({ color: 0xea3d1c, roughness: .32, clearcoat: .7, clearcoatRoughness: .16 }), steel = std({ color: 0xe3e6ea, metalness: 1, roughness: .2 });
  const few = Math.max(5, Math.round(n / 8)), k = n > 40 ? 14 : 4;
  g.add(lathe([[0, -.5], [.205, -.5], ...arc(.205, -.488, .012, -PI / 2, PI / 2, k > 4 ? 6 : 2), [.03, -.468], ...arc(.03, -.448, .02, -PI / 2, -PI, k > 4 ? 6 : 2), [0, -.448]], red, n));
  const rod = (a, b, r) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], 0), o = mesh(new T.CylinderGeometry(r, r, d.length(), Math.max(8, few * 2)), steel, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.add(o); };
  const elbow = [-.1, .16], head = [.2, .39];
  rod([0, -.46], elbow, .0115); rod(elbow, head, .0115);
  const pin = mesh(new T.CylinderGeometry(.03, .03, .05, Math.max(12, few * 2)), red, ...elbow); pin.rotation.x = PI / 2; g.add(pin);
  const s = new T.Group(); s.position.set(...head); s.rotation.z = .3; g.add(s);
  const dome = arc(0, -.21, .2, 0, PI * .42, k);
  s.add(lathe([...dome, [.04, -.012], [.034, .035], [.026, .043], [0, .043]], red, n));
  const inner = named(lathe(dome.map(([x, y]) => [Math.max(.001, x - .006), y - .003]), new T.MeshPhysicalMaterial({ color: 0xfff6e6, roughness: .6, side: T.DoubleSide, emissive: 0xffc56b, emissiveIntensity: 0 }), n), 'inner'); s.add(inner);
  s.add(named(mesh(new T.SphereGeometry(.052, Math.max(10, few * 3), Math.max(8, few * 2)), new T.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: .3, emissive: 0xffd58a, emissiveIntensity: 0 }), 0, -.165), 'bulb'));
  if (n > 40) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,214,140,.62)'); gr.addColorStop(.82, 'rgba(255,214,140,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const beam = named(mesh(new T.CylinderGeometry(.196, .46, .72, 64, 1, true), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false }), 0, -.57), 'beam'); beam.visible = false; beam.renderOrder = 3; s.add(beam);
  }
  g.position.x = -.06; const o = new T.Group(); o.add(g); return [o, [.16, -.38, 0]];
}
// the lamp switches on
export function light(g, k) {
  g.traverse(o => { if (o.name === 'bulb') o.material.emissiveIntensity = k * 2.2; if (o.name === 'inner') o.material.emissiveIntensity = k * .75; if (o.name === 'beam') { o.visible = k > .01; o.material.opacity = k; } });
}

/* headphones. The cups come apart along their own axis */
export function phones() {
  const g = new T.Group(), shell = std({ color: 0xf4efe6, roughness: .34, clearcoat: .55, clearcoatRoughness: .2 }), soft = std({ color: 0x23262d, roughness: .82 }), steel = std({ color: 0xdfe3e8, metalness: 1, roughness: .18 }), red = std({ color: 0xea3d1c, roughness: .35, clearcoat: .6 });
  const R = .36, curve = (r, a, b, y = 0) => new T.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const t = a + (b - a) * i / 23; return new T.Vector3(Math.cos(t) * r, Math.sin(t) * r * 1.12 + y, 0); }));
  const band = mesh(new T.TubeGeometry(curve(R, .02, PI - .02, .02), 90, .0115, 14), steel); g.add(band);
  const pad = mesh(new T.TubeGeometry(curve(R - .004, .62, PI - .62, .02), 70, .034, 20), soft); pad.scale.z = 1.5; g.add(pad);
  [[.62, 1], [PI - .62, -1]].forEach(([a]) => { const c = mesh(new T.SphereGeometry(.035, 24, 16), soft, Math.cos(a) * (R - .004), Math.sin(a) * (R - .004) * 1.12 + .02); c.scale.z = 1.5; g.add(c); });
  const sides = [-1, 1].map(s => {
    const c = new T.Group(); c.position.set(s * R, -.14, 0); c.rotation.z = s * .07; g.add(c);
    c.add(mesh(new T.CylinderGeometry(.013, .013, .22, 14), steel, 0, .13));
    const parts = [
      [lathe([[0, 0], [.13, 0], [.158, .012], [.166, .03], [.164, .046], [.15, .06], [.13, .064], [0, .064]], shell, 72), 0],
      [lathe([[0, 0], [.112, 0], [.112, .012], [.1, .022], [.06, .028], [0, .029]], red, 72), .11],
      [lathe(arc(.112, 0, .046, 0, PI * 2, 24), soft, 72), -.15],
    ];
    parts.forEach(([m, far], i) => { m.rotation.z = -s * PI / 2; m.userData.far = far * s; m.userData.at = s * [-.02, .042, -.045][i]; m.position.x = m.userData.at; if (i === 2) m.scale.set(1, .85, 1.12); if (i < 2) m.scale.z = 1.12; c.add(m); });
    return parts.map(p => p[0]);
  }).flat();
  g.userData.open = k => sides.forEach(m => { m.position.x = m.userData.at + m.userData.far * k; });
  g.position.y = -.04; const o = new T.Group(); o.add(g); o.userData.open = g.userData.open; return [o, [.12, -.5, .06]];
}

/* a ribbed vase whose colour and height the page can change */
export const GLAZE = { tomato: 0xe8421c, sand: 0xe6c99c, plum: 0x64122f };
export function vase() {
  const g = new T.Group(), glaze = std({ color: GLAZE.tomato, roughness: .34, clearcoat: .5, clearcoatRoughness: .25, side: T.DoubleSide });
  const line = new T.CatmullRomCurve3([[.12, 0], [.2, .1], [.235, .26], [.19, .46], [.095, .6], [.085, .66], [.118, .72]].map(p => new T.Vector3(...p, 0)));
  const at = (u, v) => { const p = line.getPoint(Math.min(1, u)), a = v * PI * 2, rib = 1 + .032 * Math.cos(a * 22) * Math.min(1, u * 9) * smooth(1, .86, u); return [Math.cos(a) * p.x * rib, p.y, Math.sin(a) * p.x * rib]; };
  const pot = new T.Group(); pot.add(mesh(surface(90, 352, at), glaze)); pot.add(lathe([[0, .002], [.12, .002]], glaze, 48));
  pot.add(lathe([[.112, .7], [.08, .655], [.07, .6], [0, .56]], std({ color: 0x2a1812, roughness: .9, side: T.DoubleSide }), 48));
  const stems = new T.Group(), green = std({ color: 0x6f8a4e, roughness: .7 }), yellow = std({ color: 0xf5bd1f, roughness: .85 });
  [[-.13, .4, .03, .05], [.03, .5, -.03, .058], [.17, .35, .02, .046], [.09, .25, .08, .04]].forEach(([x, y, z, r]) => {
    stems.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0, -.12, 0], [x * .25, y * .35, z * .4], [x, y - r, z]].map(p => new T.Vector3(...p))), 24, .006, 8), green), mesh(new T.SphereGeometry(r, 28, 20), yellow, x, y, z));
  });
  g.add(pot, stems); g.userData = { glaze, raise(k) { pot.scale.y = k; pot.position.y = -.5; stems.position.y = -.5 + .7 * k; } }; g.userData.raise(.8);
  return [g, [.14, .2, 0]];
}

/* a cup of coffee on its saucer */
export function cup() {
  const g = new T.Group(), clay = std({ color: 0xf7f3ea, roughness: .25, clearcoat: .8, clearcoatRoughness: .12, side: T.DoubleSide }), blue = std({ color: 0x2456c9, roughness: .3, clearcoat: .7, side: T.DoubleSide });
  const round = (pts, n) => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p, 0))).getPoints(n).map(p => [Math.max(0, p.x), p.y]);
  g.add(lathe([[0, 0], [.12, 0], ...round([[.13, .004], [.15, .024], [.222, .1], [.266, .22], [.282, .35], [.285, .368], [.278, .379], [.27, .37], [.26, .32], [.24, .2], [.18, .09], [.08, .05]], 60), [0, .046]], clay, 96));
  g.add(lathe([[0, 0], [.2, 0], [.36, .035], [.43, .07], [.436, .078], [.428, .083], [.35, .052], [.2, .02], [0, .02]], blue, 96, 0, -.03));
  g.add(lathe([[.258, .327], [.2, .325], [0, .325]], std({ color: 0x5a2c12, roughness: .3, clearcoat: .6 }), 64));
  g.add(lathe([[.2, .3262], [.17, .3275], [.12, .328], [0, .328]], std({ color: 0xcf9a62, roughness: .5 }), 64));
  const ear = mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[.255, .3], [.36, .325], [.425, .25], [.39, .15], [.29, .11], [.22, .12]].map(p => new T.Vector3(...p, 0))), 60, .024, 18), clay); ear.scale.z = 1.15; g.add(ear);
  const o = new T.Group(); g.position.set(-.04, -.2, 0); g.scale.setScalar(1.12); o.add(g); return [o, [.42, -.5, 0]];
}

/* the bell on the front desk */
export function bell() {
  const g = new T.Group(), brass = std({ color: 0xf0bd55, metalness: 1, roughness: .17 }), dark = std({ color: 0x1c1f26, roughness: .35, clearcoat: .6 });
  g.add(lathe([[0, -.03], [.4, -.03], [.418, -.015], [.418, .025], [.4, .045], [0, .045]], dark, 96));
  g.add(lathe([[.33, .075], [.352, .08], [.352, .095], ...arc(0, .1, .335, 0, PI * .46, 30), [.03, .436], [0, .438]], brass, 96));
  const top = named(new T.Group(), 'press'); top.add(lathe([[0, .43], [.018, .43], [.018, .49], [.05, .495], [.058, .51], [.05, .53], [0, .537]], brass, 48)); g.add(top);
  const o = new T.Group(); g.position.y = -.27; g.scale.setScalar(1.08); o.add(g); return [o, [.24, .3, 0]];
}

/* ---------- build them once ---------- */
export async function objects() {
  const wrap = ([o, tilt]) => { const g = new T.Group(); g.add(o); g.userData.tilt = tilt; return g; };
  const load = n => new Promise(r => new T.TextureLoader().load(`assets/label-${n}.webp`, r, undefined, () => r(null)));
  const [w, s] = await Promise.all([load('waterkind'), load('slowsun')]);
  await document.fonts?.load?.('700 92px Onest').catch(() => {});
  const out = { cinnabon: bun(), slowsun: can(0xf2b457, .2)(s), waterkind: can(0xdfe2e6, .2)(w), spark: star(), halfmade: stool(), ridgeline: house(), maray: island(), stayput: armchair(), skedjual: calendar(), lamp: lamp(), phones: phones(), vase: vase(), cup: cup(), bell: bell() };
  // `tilt` is the pose each object looks best in
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, wrap(v)]));
}

/* ---------- a copy with its own cutting planes: finished, grey clay, or drawn in lines ---------- */
export function version(src, kind, planes) {
  const g = src.clone(), seen = new Map();
  const fill = new T.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, clippingPlanes: planes, toneMapped: false });
  const line = new T.LineBasicMaterial({ color: 0x16181d, transparent: true, opacity: .34, clippingPlanes: planes, toneMapped: false });
  const clay = new T.MeshPhysicalMaterial({ color: 0xcfd3da, roughness: .85, clippingPlanes: planes, side: T.DoubleSide });
  const own = m => { if (!seen.has(m)) { const c = m.clone(); c.clippingPlanes = planes; seen.set(m, c); } return seen.get(m); };
  const meshes = []; g.traverse(o => { if (o.isMesh) meshes.push(o); });
  meshes.forEach(o => {
    if (kind === 'real') { o.material = own(o.material); return; }
    if (o.material.transparent) { o.removeFromParent(); return; }
    if (kind === 'clay') { o.material = clay; return; }
    o.material = fill; o.add(new T.LineSegments(new T.EdgesGeometry(o.geometry, 1), line));
  });
  return g;
}
