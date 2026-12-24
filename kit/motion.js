// Pure functions of time. No state, no Math.random, no clock.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u;
export const ease = {
  linear: u => u,
  in: u => u * u * u,
  out: u => 1 - (1 - u) ** 3,
  inOut: u => u * u * u * (u * (u * 6 - 15) + 10),          // zero speed AND zero acceleration at both ends
  outExpo: u => u >= 1 ? 1 : 1 - 2 ** (-10 * u),
  outBack: u => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2, // about 8 % overshoot
  inBack: u => 2.4 * u ** 3 - 1.4 * u * u,                   // dips the other way first: anticipation
};
// 0 to 1 starting at t0, lasting d seconds
export const seg = (t, t0, d, e = ease.inOut) => e(clamp((t - t0) / d));
// Closed-form spring from 0 to 1. f = bounces per second, z = damping (.35 toy, .55 solid, .8 heavy)
export const spring = (t, f = 3, z = 0.5) => {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * f, d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z / Math.sqrt(1 - z * z) * Math.sin(d * t));
};
// Scale of something that pops in at a and shrinks away at b
export const show = (t, a, b = Infinity, f = 3.2, z = 0.5) =>
  t >= b ? 1 - seg(t, b, 0.16, ease.in) : Math.max(0, spring(t - a, f, z));
// Wobble after an impact at t0. 0 before it, fades by itself.
export const kick = (t, t0, amp = 1, f = 4, decay = 6) =>
  t < t0 ? 0 : amp * Math.exp(-decay * (t - t0)) * Math.sin(2 * Math.PI * f * (t - t0));
// Height of a dropped object that LANDS at tLand, then bounces n times
export const drop = (t, tLand, h, floor = 0, { fall = 0.38, bounce = 0.28, n = 2 } = {}) => {
  const u = (t - (tLand - fall)) / fall;
  if (u <= 0) return floor + h;
  if (u < 1) return floor + h * (1 - u * u);
  let s = t - tLand, H = h * bounce * bounce, D = 2 * fall * bounce;
  for (let i = 0; i < n; i++, H *= bounce * bounce, D *= bounce) {
    if (s < D) return floor + 4 * H * (s / D) * (1 - s / D);
    s -= D;
  }
  return floor;
};
// Volume-preserving squash: s < 1 flat and wide, s > 1 tall and thin
export const squash = s => [1 / Math.sqrt(s), s, 1 / Math.sqrt(s)];
export const arc = (a, b, h, u) => { const p = lerp(a, b, u); p[1] += 4 * h * u * (1 - u); return p; };
// keys(t, [[0, v0], [1.2, v1, ease.out], ...]) numbers or arrays
export const keys = (t, k) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0])
    return lerp(k[i - 1][1], k[i][1], (k[i][2] || ease.inOut)((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
};
export const rng = seed => () => { // mulberry32
  seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, seed = 0) => { // smooth, -1 to 1
  const i = Math.floor(x), f = x - i;
  return lerp(hash(i + seed * 57), hash(i + 1 + seed * 57), ease.inOut(f)) * 2 - 1;
};
// Distance at which a w x h object fills `fill` of a frame (vertical fov in degrees)
export const fitDist = (w, h, fov, aspect, fill = 0.6) => {
  const k = 2 * Math.tan(fov * Math.PI / 360) * fill; return Math.max(h / k, w / (k * aspect));
};
// Camera as a chain of moves in orbit terms. Each shot: {t, d, look:[x,y,z], az, el, dist, fov, push, focus}
// Moves blend into each other, so a new move may start before the last one ends. d:0 is a hard cut.
export const cameraAt = (t, shots, drift = 1) => {
  const at = s => { const a = Math.max(0, t - s.t);
    return [...s.look, s.az, s.el, Math.log(s.dist * (1 - 0.08 * (1 - Math.exp(-a * (s.push ?? 0.25) / 0.6)))), s.fov ?? 30, s.focus ?? 0]; };
  let c = at(shots[0]);
  for (const s of shots.slice(1)) if (t >= s.t) c = lerp(c, at(s), s.d ? seg(t, s.t, s.d) : 1);
  const [x, y, z, az0, el0, ld, fov, focus] = c, r = Math.PI / 180, dist = Math.exp(ld);
  const az = (az0 + drift * 1.1 * noise(t * 0.32, 1)) * r, el = (el0 + drift * 0.6 * noise(t * 0.27, 2)) * r;
  return { pos: [x + dist * Math.sin(az) * Math.cos(el), y + dist * Math.sin(el), z + dist * Math.cos(az) * Math.cos(el)],
    look: [x, y, z], fov, focus: dist + focus };
};
