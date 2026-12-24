import words from './audio/words.json'; import voices from './audio/voices.json';
import '@fontsource-variable/figtree/index.css';
import { createStage } from './kit/stage.js';
import { createOverlay, cueFinder } from './kit/overlay.js';
import { cameraAt } from './kit/motion.js';
import film from 'the-film'; // --film picks the file, default film.js
const q = new URLSearchParams(location.search), num = (k, d) => +(q.get(k) || d);
const width = num('w', 540), height = num('h', 960);
await document.fonts.load('800 40px "Figtree Variable"'); await document.fonts.load('650 40px "Figtree Variable"'); await document.fonts.ready;
const spoken = film.words || words, at = cueFinder(spoken);
if (film.load) await film.load();
const stage = (film.stage || createStage)({ width, height, look: q.get('look') || film.look, ss: num('ss', 2), hdr: q.get('hdr') === '1' });
const f = await film.build({ stage, at, words: spoken, voices, width, height });
const over = createOverlay(width, height, f.words || spoken, { caption: f.caption, stickers: f.stickers, font: f.font, paint: f.paint });
const ultra = num('ultra', 0), renderAt = t => { if (ultra && stage.ultra) { let c; for (let i = 0; i < ultra; i++) { const u = t + stage.jitter(i)[6] * num('shutter', 1 / 60); f.update(u); stage.sample(c = f.camera(u), i); } f.view = f.camera(t); return stage.develop(c, over.draw(t), t); } f.update(t); const cam = f.view = f.camera(t); stage.render(cam, over.draw(t), t); };
window.film = { duration: f.duration, cues: f.cues || [], report: over.report, renderAt, cameraAt,
  async send(id, t, sub = 1, dt = 0) { // sub > 1 = motion blur made from several moments inside the shutter
    let out; if (sub === 1) { renderAt(t); out = stage.read(); }
    else { let acc; for (let i = 0; i < sub; i++) { renderAt(t + dt * i / sub); const b = stage.read(), v = q.get('hdr') === '1' ? new Uint16Array(b.buffer) : b; acc ||= new Uint32Array(v.length); for (let j = 0; j < v.length; j++) acc[j] += v[j]; }
      const v = q.get('hdr') === '1' ? new Uint16Array(acc.length) : new Uint8Array(acc.length); for (let j = 0; j < v.length; j++) v[j] = acc[j] / sub; out = new Uint8Array(v.buffer); }
    await fetch('/frame/' + id, { method: 'POST', body: out }); } };
if (q.get('render')) { const id = q.get('render'), post = (k, b) => fetch(`/${k}/${id}`, { method: 'POST', body: b }); stage.canvas.addEventListener('webglcontextlost', () => post('lost', ''));
  (async () => { try { await post('hello', JSON.stringify({ duration: f.duration, cues: f.cues || [], score: f.score || null, report: [...over.report, ...(f.report || [])] })); for (;;) { const j = await (await fetch('/next/' + id)).json(); if (!j) break; await window.film.send(id, j.t, j.sub, j.dt); } } catch (e) { post('fail', e.stack || String(e)); } })(); }
window.gl = stage.renderer; window.ready = true;
