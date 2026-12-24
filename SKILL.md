---
name: anime-film
description: Makes high-quality anime story videos from an idea or script, including long and complex stories with several characters, places, time jumps and dialogue. Real rigged anime characters walk, run, talk, sit, touch, cry and look at each other in detailed painted-looking worlds, with voices, lip sync, music, sound and subtitles. No video model and no moving still pictures. Use when the user asks for an anime video, anime episode, manga or light-novel scene, animated love/drama/adventure/slice-of-life story, or a character story for Reels, Shorts, TikTok or YouTube.
---

# Anime film

Idea in, anime film out. You write a **story file**: a cast, places and a list of shots. The kit does the drawing, walking, lip sync, hair, light, voices, music and sound.

## Rules that never bend

1. **Never move a still picture.** No AI image that is zoomed, panned, rotated, warped or cut into layers and called animation. No video models. Everything on screen is really built and really moves. AI images may only be **reference**: a mood board, colours, a poster, a cloth pattern for `look.art`.
2. **Somebody acts in every shot.** Walking, turning, reaching, a hand to the chest, eyes that move first. A camera move alone is not a shot.
3. **Smooth and even motion.** 24 frames per second or more, no pose-to-pose jumps. Give an action time: 0.4 s for a glance, 0.8 s to sit, 1.1 m/s to walk.
4. **Show it, then say it.** The story must be clear with the sound off. Cut any line the picture already tells.
5. **Look at your own pictures.** `plan` finds mistakes in numbers, `shots` shows them. Fix, look again. Code that runs proves nothing.
6. **The user's story wins.** Their names, looks, language and ending. The examples show the level, not a template.

## 1. Set up (once)

```bash
python3 <this folder>/start.py my-film && cd my-film
npm install && npx playwright install chromium
pip install -r requirements.txt          # voices and sound. Python 3.10 or newer
```

No system ffmpeg is needed. If `python3` is not where you installed, set `PYTHON=/path/to/python`.

## 2. Write the story before any code

Fill in this short table and show it to the user only if they want a say:

- **One sentence:** who wants what, what stands in the way, what changes?
- **Cast:** 1 to 4 people, each with one clear shape, one colour and one habit.
- **Beats:** hook, want, trouble, lowest point, choice, last picture. For 30 s about 8 to 10 shots, for 60 s about 16 to 20.
- **Shot list:** for each shot: place and hour, who does what, the line (6 to 10 words at most), size of the shot.

For flashbacks, secrets, two story lines, fights or several episodes read **`references/story.md`** first. It also has the recipe for each kind of scene.

## 3. Write `film.js`

```js
import { story } from './kit/story.js'; import { prop } from './kit/props.js';
import girl from './data/cast/shino.vrm'; import boy from './data/cast/yuto.vrm';
export default story({ title: 'The Umbrella', music: 'gentle',
  cast: { aki: { file: girl, hair: '#4a3a6a', eyes: '#8a6ae0', voice: 'en-US-AvaNeural', color: '#e0c4ff' },
          ren: { file: boy, hair: '#34406c', top: '#6fa8d8', voice: 'en-US-BrianNeural', color: '#a8d4ff' } },
  places: { street: { tree: 'cherry' }, station: {} },
  setup: ({ st }) => ({ umbrella: prop(st, 'umbrella') }),
  shots: [
    { id: 'open', place: 'street', time: 'rain', d: 4, run(s) {        // d = shortest length in seconds; speech makes it longer
        s.air('rain'); s.aki.go([[-1, 0, -8], [5, 0, -2]]);            // [second, x, z]
        s.cam({ pos: [.6, 1, 3], look: [0, 1.4, -4], fov: 36, move: 'rise' }); } },
    { id: 'ask', run(s) {                                              // place and time carry over
        s.air('rain'); s.aki.at(-.5, 0, 90).look(0, 'ren'); s.ren.at(.5, 0, -90).feel(0, 'shy').hold(s.props.umbrella)
          .gesture(-1, 99, { to: [-.10, -.10, .34], pole: [.4, -1, -.1], tip: [-.9, .2, .3], palm: [0, .3, 1], hand: 'fist' });
        s.wait(.4); const l = s.say('ren', 'Do you want to share?', { mood: 'smile' });
        s.ren.gesture(l.s, l.e + .8, 'offer', { hand: 'left' });       // the gesture sits on the line
        s.aki.feel(l.word('share'), 'awe');                            // or on one spoken word
        s.cam({ on: ['aki', 'ren'], size: 'waist', from: 10, move: 'push' }); } },
  ] });
```

Everything else (every gesture, mood, motion, place, camera, effect, prop, sound) is in **`references/api.md`**. Read it once before you write. Names that do not exist stop with a list of the ones that do.

## 4. Check cheaply, then make it

```bash
node render.mjs plan                       # real shot times + CHECK: cut-off heads, hands that miss, nobody in the picture
node render.mjs shots --mid                # one picture per shot -> out/shots_01.png. Look at it
node make.mjs film.js --sound              # voices, music, sound. Shots now follow the real voices
node render.mjs shots                      # start, middle, end of every shot. Look again
node render.mjs video --from 4 --to 6 --w 432 --h 768 --fps 24 --ss 1.5   # two seconds in motion
node make.mjs film.js                      # the finished film: out/film.mp4, 1080x1920, 60 fps
```

`--w 1920 --h 1080` gives wide. `--fps 24` looks most like broadcast anime; 60 is smoothest.

**Go through this list for every shot:** Whose moment is it, and can I see their face? Any head, hand or prop cut off? Do they look at the right thing? Is the horizon or a pole growing out of a head? Is it a different size or angle than the shot before? Is there a front, a middle and a back?

## 5. Speed, and what to hand over

| Machine | About |
|---|---|
| Two CPU cores, no graphics card | 3 to 5 s per frame at 540x960. A 30 s film at 24 fps takes about 45 minutes. Use `--lowmem --ss 1.5 --fps 24` |
| Graphics card | add `--gpu`; far faster, use 1080x1920 at 60 fps |

- Time ten frames first and tell the user the estimate. A stopped render continues when you run the same command again. Start it in the background and report progress.
- If the full size is too slow here, deliver a smaller MP4 **and** the live page: `node render.mjs page --film film.js` makes `out/player.html`, one offline file that plays the film in real time on the user's own graphics card and saves MP4 there.
- Four different people in one film work with 2 GB of memory. More need more memory, or split the film into parts with `--from` and `--to` and one story file per part.

## More

| Need | Read |
|---|---|
| Structure, complex plots, directing, recipes for confession, fight, chase, flashback, comedy | `references/story.md` |
| Every command and option | `references/api.md` |
| Own characters, clothes, places, animals, motions, languages, recorded voices, AI images as reference | `references/extend.md` |
| Who made the characters and motions, and what you may do | `LICENSES.md` |

`examples/spring.js` is a small complete scene. `examples/festival.js` is a story with four characters, four places, a jump in time, a train, a touch and fireworks.
