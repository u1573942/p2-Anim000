# Bring your own

## Characters
- **Any VRM works** (`.vrm`, version 0 or 1): made in the free VRoid Studio, or downloaded with a licence that allows it. Put it in `data/cast/` and import it. Read its licence first: many models forbid commercial use, changes or passing on.
- Big file? `python tools/pack_cast.py hero.vrm --out data/cast/hero.vrm` makes the textures smaller (15 MB becomes about 3 MB) and keeps bones, face shapes and hair.
- **A new person without a new model:** change `hair`, `eyes`, `top`, `bottom`, `shoes`, `height`. Two people from one file need two different hair colours, heights and clothes, and should not stand side by side.
- **Own clothes pattern:** `art: { top: image }`, an image in the same layout as the model's texture. This is a good use for an image tool: give it the original texture, ask for the same layout with a new fabric.

## AI images: allowed and not allowed
Allowed: mood board, colour palette, costume idea, a pattern for clothes, a poster on a wall, a painting inside the story. Take colours from a mood picture and put them in `light`, `cast` and place options. **Not allowed:** showing the image as the scene and moving it or the camera over it.

## Places
```js
places: { cafe: { build(st) { const P = parts(st);               // import { parts, sky, ground, trees, grass, water } from './kit/world.js'
  sky(st); P.floor(6, 6, [0, 0, 0], '#c99660'); P.box(6, 2.8, .2, [0, 0, -3], '#f3e3d0'); P.soft(1, .7, .6, [1, 0, -1], '#8a5a3c'); P.bake();
  return { spots: [{ x: 0, z: -1, seat: .45, face: 0 }], lamps: [{ at: [0, 2.3, -1], color: '#ffc070' }] }; } } }
```
Look at `PLACES` in `kit/world.js` for how the ready ones are made. Good places have something near, a middle and a far layer, small worn details, and one strong light direction. `P.box(w, h, d, [x, y, z], colour)` stands on y.

Downloaded 3D models (`.glb`) can be placed too: load with GLTFLoader and give each mesh `st.material({ map, color })`, so it gets the same light and brush look. `kit/beast.js` shows how.

## Motions
`python tools/pack_motion.py a.glb b.glb --out data` packs `.glb` motions (Mixamo or Unreal bone names) into `data/motions.bin`. It **replaces** the packed set and its hand-tuned walking speeds, so work on a copy. Everything can also be written by hand: `gesture` with your own target, `bend`, `reach` with a function of time.

## Languages and voices
Any language that the voice service speaks: `python tools/voice.py --voices hi`. Write the lines in that script and set `voice`. Subtitles use the same text. For scripts other than Latin and Devanagari set `font` in `story()` to a font on the machine.
**Own recordings:** `python tools/voice.py --list` prints a file name per line. Put a recording there and it is used. **Own music:** save `audio/music.wav`; it replaces the written music.
The voice service (edge-tts) needs internet and is free but unofficial; for a commercial film check its terms or use recordings.

## Long films
One shared `cast.js` for all parts, one story file per part, render each, then join:
`ffmpeg -f concat -safe 0 -i parts.txt -c copy film.mp4` (`parts.txt`: one line `file 'part1.mp4'` each).
