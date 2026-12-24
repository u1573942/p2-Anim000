// node make.mjs film.js            the whole film: plan, voices, sound, picture -> out/film.mp4 (1080x1920, 60 fps)
// node make.mjs film.js --sound    only voices and sound; then look at pictures with: node render.mjs shots --film film.js
// Other options go to the renderer: --w 1920 --h 1080 --fps 30 --ss 1.5 --lowmem --gpu --jobs 2
import { spawnSync } from 'child_process'; import fs from 'fs';
const a = process.argv.slice(2), film = a[0] && !a[0].startsWith('--') ? a.shift() : 'film.js', only = a.indexOf('--sound'); if (only >= 0) a.splice(only, 1); const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const env = { ...process.env }; if (!env.FFMPEG) { const r = spawnSync(py, ['-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())'], { encoding: 'utf8' }); if (r.status === 0) env.FFMPEG = r.stdout.trim(); }
const run = (c, x) => { console.log('>', x.join(' ')); const r = spawnSync(c, x, { stdio: 'inherit', env }); if (r.status) process.exit(r.status || 1); };
const plan = () => run('node', ['render.mjs', 'plan', '--film', film]), lines = () => JSON.parse(fs.readFileSync('audio/score.json', 'utf8')).lines.length;
plan(); if (lines()) { run(py, ['tools/voice.py']); plan(); run(py, ['tools/voice.py']); } else fs.rmSync('audio/voice.wav', { force: true }); run(py, ['tools/sound.py']); if (only < 0) run('node', ['render.mjs', 'video', '--film', film, ...a]);
