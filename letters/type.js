// The BRYT alphabet. Every letter is drawn to fill any box, at any width, height or weight.
// Each point is [letter x, letter y, solid x, solid y, corner radius]. Weight 0 is the letter, weight 1 is a solid block.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const shapes = {
  B(w, h, a, b, r) {
    const n = Math.min(a, b) * 0.5, c = (h - 3 * b) / 2;
    return [
      [[0, 0, 0, 0, 0], [w * .97, 0, w, 0, r], [w * .97, h / 2 - n * .2, w, h / 2, r], [w - n, h / 2, w, h / 2, 0], [w, h / 2 + n * .2, w, h / 2, r], [w, h, w, h, r], [0, h, 0, h, 0]],
      hole(a, b, w * .97 - a, b + c, r), hole(a, 2 * b + c, w - a, h - b, r),
    ];
  },
  R(w, h, a, b, r) {
    const c = (h - 3 * b) / 2, m = 2 * b + c, n = Math.min(a, b) * .5;
    return [
      [[0, 0, 0, 0, 0], [w, 0, w, 0, r], [w, m - b * .5, w, h / 2, r], [w - n, m - b * .4, w, h / 2, 0], [w, m, w, h / 2, r * .6], [w, h, w, h, 0], [w - a, h, w / 2, h, 0], [w - a, m, w / 2, h, r * .5], [a, m, w / 2, h, 0], [a, h, w / 2, h, 0], [0, h, 0, h, 0]],
      hole(a, b, w - a, b + c, r),
    ];
  },
  Y(w, h, a) {
    const m = w / 2, v = h * .4, s = h * .62, k = a * .54;
    return [[[0, 0, 0, 0, 0], [a * 1.08, 0, m, 0, 0], [m, v, m, 0, 0], [w - a * 1.08, 0, m, 0, 0], [w, 0, w, 0, 0], [m + k, s, w, h * .5, 0], [m + k, h, w, h, 0], [m - k, h, 0, h, 0], [m - k, s, 0, h * .5, 0]]];
  },
  T(w, h, a, b) {
    const l = w / 2 - a * .54, e = w / 2 + a * .54;
    return [[[0, 0, 0, 0, 0], [w, 0, w, 0, 0], [w, b, w, h * .5, 0], [e, b, w, h * .5, 0], [e, h, w, h, 0], [l, h, 0, h, 0], [l, b, 0, h * .5, 0], [0, b, 0, h * .5, 0]]];
  },
  W(w, h, a0) {
    const a = Math.min(a0, w * .225), q = (w - a) / 4, t = (w / 2 - 1.5 * a) / (w / 2 - a / 2);
    const vx = a + q * t, p = Math.max(0, a / (2 * q));
    return [[[0, 0, 0, 0, 0], [a, 0, a, 0, 0], [vx, h * t, vx, 0, 0], [w / 2 - a / 2, 0, w / 2 - a / 2, 0, 0], [w / 2 + a / 2, 0, w / 2 + a / 2, 0, 0], [w - vx, h * t, w - vx, 0, 0], [w - a, 0, w - a, 0, 0], [w, 0, w, 0, 0], [w - q, h, w, h, 0], [w - q - a, h, w - q - a, h, 0], [w / 2, h * p, w / 2, h, 0], [q + a, h, q + a, h, 0], [q, h, 0, h, 0]]];
  },
  O(w, h, a, b, r) {
    return [[[0, 0, 0, 0, r * 1.7], [w, 0, w, 0, r * 1.7], [w, h, w, h, r * 1.7], [0, h, 0, h, r * 1.7]], hole(a, b, w - a, h - b, r)];
  },
  K(w, h, a) {
    const k = a * 1.18, x = clamp(w * .3 + a * 1.05, a * 1.3, w * .8);
    return [[[0, 0, 0, 0, 0], [a, 0, w / 2, 0, 0], [a, h * .36, w / 2, 0, 0], [w - k, 0, w / 2, 0, 0], [w, 0, w, 0, 0], [x, h / 2, w, h / 2, 0], [w, h, w, h, 0], [w - k, h, w / 2, h, 0], [a, h * .64, w / 2, h, 0], [a, h, w / 2, h, 0], [0, h, 0, h, 0]]];
  },
  S(w, h, a, b, r) {
    const g = (h - 3 * b) / 2, u = b + g * .62, p = b + g / 2, d = h - p;
    return [[[0, 0, 0, 0, r], [w, 0, w, 0, r], [w, u, w, p, 0], [w - a, u, w, p, 0], [w - a, b, w, p, r * .5], [a, b, w, p, r * .5], [a, b + g, w, p, r * .5], [w, b + g, w, p, r], [w, h, w, h, r], [0, h, 0, h, r], [0, h - u, 0, d, 0], [a, h - u, 0, d, 0], [a, h - b, 0, d, r * .5], [w - a, h - b, 0, d, r * .5], [w - a, h - b - g, 0, d, r * .5], [0, h - b - g, 0, d, r]]];
  },
};
function hole(x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [[x0, y0, cx, cy, r * .55], [x0, y1, cx, cy, r * .55], [x1, y1, cx, cy, r], [x1, y0, cx, cy, r]];
}

export function letter(ch, x, y, w, h, k) {
  const path = new Path2D();
  if (w < .5 || h < .5) return path;
  const a = Math.min(w * .31, h * .9), b = Math.min(h * .2, w * .42), r = Math.min(w, h) * .3;
  const mix = clamp(k, 0, 1);
  for (const c of shapes[ch](w, h, a, b, r)) {
    const p = c.map(q => [x + q[0] + (q[2] - q[0]) * mix, y + q[1] + (q[3] - q[1]) * mix, q[4] * (1 - mix)]);
    const n = p.length, m = (i, j) => [(p[i][0] + p[j][0]) / 2, (p[i][1] + p[j][1]) / 2];
    path.moveTo(...m(n - 1, 0));
    for (let i = 0; i < n; i++) {
      const A = p[(i + n - 1) % n], P = p[i], N = p[(i + 1) % n];
      const room = Math.min(Math.hypot(A[0] - P[0], A[1] - P[1]), Math.hypot(N[0] - P[0], N[1] - P[1])) / 2;
      const rr = Math.min(P[2], room * .99);
      if (rr > .5) path.arcTo(P[0], P[1], ...m(i, (i + 1) % n), rr); else path.lineTo(P[0], P[1]);
    }
    path.closePath();
  }
  return path;
}
