import * as THREE from 'three';
import { clamp, ease, seg, spring } from './motion.js';
// words: [{w, s, e}]. Pages are laid out in full before anything shows, so words never jump.
export function makePages(words, max = 6) {
  const pages = []; let p = [];
  words.forEach((w, i) => { p.push(w); const n = words[i + 1];
    if (!n || /[.!?,:]$/.test(w.w) || p.length >= max || n.s - w.e > .35) { pages.push({ words: p, s: p[0].s, e: Math.max(w.e + .1, Math.min(n ? n.s : Infinity, w.e + .6)) }); p = []; } });
  return pages;
}
export function createOverlay(width, height, words, { paint, font = 'Figtree Variable, Figtree, sans-serif', caption = {}, stickers = [] } = {}) {
  const C = { y: .185, size: 74, maxW: 760, max: 6, color: '#ffffff', now: 800, then: 650, shadow: 'rgba(24,16,34,.8)', box: '#3b82f6', boxWords: [], ...(caption.style === 'pop' ? { y: .74, size: 104, max: 2, now: 900, then: 900, edge: '#17151a', box: null } : {}), ...caption };
  const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d', { willReadFrequently: true }), k = Math.min(width, height) / 1080, cx = width / k / 2;
  const tx = new THREE.CanvasTexture(c); tx.premultiplyAlpha = true; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter;
  const setFont = (wt, s) => { g.font = `${wt} ${s}px ${font}`; };
  const pages = makePages(words, C.max), clean = s => s.toLowerCase().replace(/[^a-z0-9']/g, ''), report = [];
  setFont(C.now, C.size); const sp = C.size * (C.style === 'pop' ? .42 : .25);
  for (const p of pages) { const L = [[]]; let x = 0;
    for (const w of p.words) { const W = g.measureText(w.w).width; if (x && x + W > C.maxW) { L.push([]); x = 0; } L[L.length - 1].push({ ...w, x, W }); x += W + sp; }
    p.lines = L.map(l => ({ l, W: l[l.length - 1].x + l[l.length - 1].W })); if (L.length > 2) report.push(`caption over 2 lines at ${p.s.toFixed(2)}s`);
    if (p.lines.some(l => l.W > 920)) report.push(`caption too wide at ${p.s.toFixed(2)}s`); }
  for (const s of stickers) { s.size ??= 128; setFont(900, s.size); const W = g.measureText(s.text).width; s.size *= Math.min(1, 900 / W); s.y ??= .77; s.x ??= .5; if (s.y > .8 || s.y < .14) report.push(`sticker "${s.text}" is outside the safe area`); }
  function draw(t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, width, height); g.scale(k, k); g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (paint) { g.save(); paint(g, t, { w: width / k, h: height / k, words }); g.restore(); }
    const p = pages.find(q => t >= q.s - .02 && t < q.e);
    if (p) { const lh = C.size * 1.14, y0 = height / k * C.y - (p.lines.length - 1) * lh / 2;
      p.lines.forEach(({ l, W }, i) => { const pv = C.style === 'pop' ? l.reduce((m, w) => { const a = seg(t, w.s - .05, .12, ease.out); return m + (w.x + w.W - m) * a; }, 0) : W, x0 = cx - pv / 2, y = y0 + i * lh;
        for (const w of l) { const a = seg(t, w.s - .03, .13, ease.out); if (a <= 0) continue; const now = t < w.e + .05, x = x0 + w.x;
          if (C.boxWords.includes(clean(w.w))) { const b = spring(t - w.s - .08, 4, .7); if (b > 0) { g.save(); g.globalAlpha = clamp(b); g.fillStyle = 'rgba(16,24,58,.72)'; g.strokeStyle = C.box; g.lineWidth = 3.5;
              const X = x - 14, Y = y - C.size * .56, w2 = (w.W + 28) * (.85 + .15 * b), h2 = C.size * 1.1; g.beginPath(); g.roundRect(X, Y, w2, h2, 7); g.fill(); g.stroke();
              for (const [hx, hy] of [[X, Y], [X + w2, Y + h2]]) { g.beginPath(); g.arc(hx, hy, 9, 0, 7); g.fillStyle = C.box; g.fill(); g.strokeStyle = '#fff'; g.stroke(); } g.restore(); } }
          if (C.style === 'pop') { const z = .7 + .3 * spring(t - w.s + .04, 4.5, .55); g.save(); g.translate(x + w.W / 2, y); g.scale(z, z); g.textAlign = 'center'; setFont(900, C.size); g.strokeStyle = C.edge; g.lineWidth = C.size * .2; g.strokeText(w.w, 0, C.size * .035); g.strokeText(w.w, 0, 0); g.fillStyle = (C.hot || {})[clean(w.w)] || C.color; g.fillText(w.w, 0, 0); g.restore(); continue; }
          g.save(); g.globalAlpha = a * (now ? 1 : .88); g.filter = a < 1 ? `blur(${(1 - a) * 8 * k}px)` : 'none'; setFont(now ? C.now : C.then, C.size); g.shadowColor = C.shadow; g.shadowOffsetY = 2 * k; g.fillStyle = C.color; for (const b of [30, 12, 5]) { g.shadowBlur = b * k; g.fillText(w.w, x, y); } g.restore(); } }); }
    for (const s of stickers) { const z = t >= s.out ? 1 - seg(t, s.out, .15, ease.in) : spring(t - s.t, 3.6, .5); if (t < s.t || z <= .01) continue;
      g.save(); g.translate(2 * cx * s.x, height / k * s.y); g.rotate(((s.rot ?? -2.5) + 5 * (1 - Math.min(1, z))) * Math.PI / 180); g.scale(z, z); g.textAlign = 'center'; setFont(900, s.size);
      g.fillStyle = g.strokeStyle = s.edge || '#231c12'; g.lineWidth = s.size * .24; g.strokeText(s.text, 0, s.size * .05); g.lineWidth = s.size * .2; g.strokeText(s.text, 0, 0); g.fillStyle = s.color || '#ffd23c'; g.fillText(s.text, 0, 0); g.restore(); }
    tx.needsUpdate = true; return tx;
  }
  return { draw, pages, report, canvas: c };
}
// Look up spoken moments instead of typing seconds: at('honey'), at('honey', 2) = second time it is said, at('lid', 1, 'e') = end
export const cueFinder = words => (word, nth = 1, edge = 's') => { const m = words.filter(w => w.w.toLowerCase().replace(/[^a-z0-9']/g, '') === word.toLowerCase()); if (!m[nth - 1]) throw new Error(`No spoken word "${word}" #${nth}`); return m[nth - 1][edge]; };
