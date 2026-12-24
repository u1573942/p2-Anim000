// Live version of the films: everything is drawn in the browser, on the viewer's own graphics card.
import '@fontsource-variable/figtree/index.css'; import { films } from 'the-films'; import words from './audio/words.json'; import voices from './audio/voices.json';
import { createStage } from './kit/stage.js'; import { createOverlay, cueFinder } from './kit/overlay.js'; import { player } from './kit/player.js';
await document.fonts.load('800 40px "Figtree Variable"'); await document.fonts.load('650 40px "Figtree Variable"'); await document.fonts.ready;
const make = async (film, width, height, ss) => { const spoken = film.words || words, stage = (film.stage || createStage)({ width, height, look: film.look, ss }), f = await film.build({ stage, at: cueFinder(spoken), words: spoken, voices, width, height }), over = createOverlay(width, height, f.words || spoken, { caption: f.caption, stickers: f.stickers, font: f.font, paint: f.paint });
  const view = (t, turn, tilt, zoom) => { let c = f.camera(t); if (stage.flat) { turn = Math.max(-.09, Math.min(.09, turn)); tilt = Math.max(-.05, Math.min(.05, tilt)); const k = Math.max(.6, Math.min(1, zoom)); return { ...c, pos: [c.pos[0] + turn * 6, c.pos[1] + tilt * 6, c.pos[2] * k], look: [c.look[0] - turn * 6, c.look[1] - tilt * 6, c.look[2]] }; } // painted layers: a small parallax, never behind the picture
    if (turn || tilt || zoom !== 1) { const [x, y, z] = c.pos.map((v, i) => v - c.look[i]), r = Math.hypot(x, y, z), a = Math.atan2(x, z) + turn, e = Math.max(-.25, Math.min(1.4, Math.asin(y / r) + tilt)), d = r * zoom; c = { ...c, pos: [c.look[0] + d * Math.sin(a) * Math.cos(e), c.look[1] + d * Math.sin(e), c.look[2] + d * Math.cos(a) * Math.cos(e)], focus: (c.focus ?? r) * zoom }; } return c; };
  return { stage, duration: f.duration, ultra: !!stage.ultra, warm: f.warm || [], renderAt(t, turn = 0, tilt = 0, zoom = 1) { f.update(t); f.view = view(t, turn, tilt, zoom); stage.render(f.view, over.draw(t), t); },
    // one more light, lens and shutter sample of the frame at t; show = develop the result on screen
    refine(t, turn, tilt, zoom, i, show = true, shutter = 1 / 120) { const u = Math.max(0, t + (stage.jitter(i)[6] - .5) * shutter); f.update(u); stage.sample(view(u, turn, tilt, zoom), i); if (show) { f.view = view(t, turn, tilt, zoom); stage.develop(f.view, over.draw(t), t); } },
    dispose() { stage.renderer.dispose(); stage.renderer.forceContextLoss(); stage.canvas.remove(); } }; };
for (const { film } of films) if (film.load) await film.load();
player({ films, make });
