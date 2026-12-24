# Everything you can call

Axes: x right, y up, **z towards the camera**. Metres, degrees, seconds. `face`: 0 looks at +z (the default camera), 90 looks at +x, -90 at -x. Time inside a shot starts at 0.

## story({ ... })
| Key | Meaning |
|---|---|
| `cast` | `name: { file, voice, rate: '+5%', pitch: '-10Hz', color (subtitle), ...look }` or `name: { animal: 'shiba', file }` |
| look | `hair eyes top bottom shoes skin accent brows` = colours. `tint: ['top']` tints instead of repainting. `height` metres, `headSize`, `ears: true` (hana's cat ears), `art: { top: image }` own cloth texture, `ink` line colour |
| `voices` | speakers nobody sees: `narrator: { voice, color }` |
| `places` | `street: { tree: 'cherry' }`. Same place twice: `old: { use: 'street', tree: 'maple' }` |
| `music` | mood for the whole film; `s.music()` changes it in a shot |
| `captions` | `false`, or `{ size, y, max }` (words per line) |
| `setup({ st, cast, places })` | make props; return them, use as `s.props.x`. A prop is only visible in a shot where somebody holds it or `s.show()` places it |

Shot: `{ id, place, time, d, trans, wind: .25, light: {...}, look: { empty: true }, run(s) }`. `place` and `time` carry over. `trans`: `'fade' 'white' 'iris' 'wipe'` or `['fade', .6, '#colour']`. `light` changes values of the hour for this shot, for example `{ bloom: .2, lit: '#ffd0a0' }`.

## Cast (`data/cast/`)
`shibu` girl, white bob, navy school vest · `shino` girl, long straight hair, navy vest, blue bow · `hana` girl, twin tails, long-sleeved dress · `victoria` girl, side ponytail, frilly dress · `vivi` small child, green dress · `vita` girl, science-fiction suit · `yuto` tall boy, hoodie · `fumi` tall boy, school vest and tie. All colours can change, so one file can play different people.
Animals (`data/animals/`): `shiba husky wolf fox cat deer horse cow`. The cat uses `fox.glb`: `{ animal: 'cat', file: fox }`.

## People: `s.name.`… (all return the person, so you can chain)
| Call | Does |
|---|---|
| `at(x, z, face)` | stands there. `face` may be `[x,y,z]` to turn to a point |
| `go([[t,x,z],[t,x,z],...], { gait, end })` | goes there. Feet match the ground. Walk about 1.1 m/s, `Jog_Fwd` 3-5, `Sprint` 5-7. `end` = facing on arrival. Start before 0 to be already moving |
| `sit(s.spots[n], t)` / `stand(t)` | on a seat from the start, or sitting down at `t` |
| `play(t, clip, { part, until, loop, speed, fade })` | a recorded motion, on the whole body or only `'upper' 'left' 'right'` |
| `gesture(from, to, name, { hand })` | `wave point pointUp think heart mouth eyes hair chin hip up cheer offer shield phone read bag behind shrug down neck clasp`; hand `'right' 'left' 'both'`. Own: `{ to: [right, up, forward], pole, tip, palm, hand }` in arm lengths from the shoulder |
| `reach(from, to, target, { hand })` | hand goes to a point, `t => point`, or a body part: `['ren', 'rightHand']` |
| `look(t, target)` | `'camera'`, a name, `[x,y,z]`, `null`. Eyes lead, head follows |
| `feel(t, mood, strength)` | `neutral joy smile soft sad worry angry firm shock awe shy cry tired calm closed` |
| `hold(prop, hand, { at, turn, from, to })` | from/to let it be handed over |
| `hands(t, pose)` | `relaxed open fist point peace hold soft pinch` |
| `blink(t)`, `jump(t, height)`, `stance(1)`, `bend(t => ({ spine: [x,y,z] }))` | small extras. Blinking, breathing, hair and cloth run by themselves |

**Motions for `play`:** Idle Idle_Talking Idle_FoldArms Idle_No Yes Idle_TalkingPhone Idle_Rail Idle_Rail_Call Idle_Lantern Idle_Torch Dance · Sitting_Enter Sitting_Idle Sitting_Talking Sitting_Exit LayToIdle · Interact PickUp_Table Push Fixing_Kneeling Chest_Open Consume OverhandThrow ClimbUp_1m TreeChopping Farm_Harvest Farm_PlantSeed Farm_Watering Driving · Walk Walk_Formal Walk_Carry Jog_Fwd Sprint Crouch_Idle Crouch_Fwd Swim_Idle Swim_Fwd Roll Slide_Start Slide Slide_Exit Jump_Start Jump Jump_Land NinjaJump_Start NinjaJump_Idle NinjaJump_Land · Punch_Jab Punch_Cross Melee_Hook Sword_Idle Sword_Attack Sword_Block Sword_Dash Sword_Heavy_Combo Sword_Regular_A/B/C Sword_Regular_Combo Idle_Shield Shield_Dash Spell_Simple_Enter/Idle/Shoot/Exit Pistol_Idle/Shoot/Reload Hit_Chest Hit_Head Hit_Knockback Death01 · Zombie_Idle Zombie_Walk_Fwd Zombie_Scratch

**Animals:** `at`, `go(points, { gait: 'Walk' | 'Gallop' })`, `play(t, 'Idle' | 'Idle_2' | 'Eating' | 'Idle_2_HeadLow' | 'Gallop_Jump')`, `look`, `jump`, `wag(from, to)`.

## The shot: `s.`…
| Call | Does |
|---|---|
| `say(who, text, { t, gap, mood, off, vol })` | speaks at the running clock and moves it on. Returns `{ s, e, word('share') }`. `t` = overlap at an exact time. `off: true` = heard, not seen speaking |
| `wait(d)`, `end(d)` | moves the clock on |
| `cam({ on, size, from, move })` | `size`: `eyes face bust waist knee full wide far`. `from`: degrees around them. Also `high` (up/down), `shift` (left/right), `fov`, `follow: false`, `turn: true` (keeps in front of a moving person), `world` (fixed direction), `back: true` |
| `cam({ on: ['a','b'], ... })` | both in the picture, whatever the format |
| walls | cameras made with `on` never go through a wall: they stop in front of it and use a wider lens (`walls: false` switches this off). A camera with your own `pos` is only checked by `plan` |
| `cam({ on: 'a', over: 'b', side: 1 or -1 })` | over the shoulder |
| `cam({ track: 'aki', pos, look })` | camera walks along with somebody; `pos` and `look` are for the start of the shot |
| `cam({ pos, look, fov })`, `cam([[t, {...}], [t, {...}]])`, `cam(t => ({...}))` | free camera, camera path, own function |
| `move` | `push pull orbit pan rise tilt` with `amount`. Extra: `focus` (metres), `blur` (0 = all sharp) |
| `air(kind)` | `petals leaves rain snow dust fireflies embers bubbles`. Call it in each shot that needs it |
| `fireworks([[t, x, y, z, colour, size]])` | with sound |
| `title(text, { t, d, y, size })` | big title |
| `focus(a, b)`, `speed(a, b, { dir })`, `bars()` | focus lines, speed lines, cinema bars |
| `impact(t, k)`, `shake(t, k)`, `flash(t, k)` | hit with sound, shaking, white flash |
| `emote(who, kind, t, d)` | `! !! ? !? dots note heart sweat anger sparkle` next to the head |
| `music(mood)` | `gentle hope happy sad tense action mystery night epic none` |
| `sfx(t, name)` | `step firework bell door heart bark train boom whoosh swish pop click snap thud clunk paper drip splat pour squeak chime riser spark bubble wind steam zip`. Own sound: `audio/sfx/name.wav`. Steps, rain, birds, crickets, sea and crowd come by themselves |
| `show(object, at, turn)` | puts a prop or train in the scene; values or functions of time |
| `paint((g, t, { w, h, cam }) => {})` | draw on top (2D canvas, 1080 units on the short side): phone messages, signs |

## Places and where to stand
| Place | Notes |
|---|---|
| `street` | road x -1.5 to 1.5 runs to -z. `tree: 'cherry' 'green' 'maple'` |
| `shops` | shopping street, best at dusk, night, rain. `signs: [...]` |
| `city` | tall buildings, crossing at z -3 |
| `meadow` | hills, flowers, big tree at x 4, z -7 |
| `forest` | path along z; `kind: 'maple'` or `'cherry'` |
| `beach` | sand z > -6, sea behind |
| `river` | path along x at z 0, rail and water behind, grass in front |
| `classroom` | windows left, board at z -4, `spots[row * 5 + col]`, `text` on the board |
| `bedroom`, `home` | rooms with `spots`; `wall`, `accent` colours |
| `rooftop`, `shrine` | fence and sky; red gate at z -9 |
| `station` | platform; `train(st)` from `kit/world.js` runs at z -3.4, move it along x |
| `festival` | stalls and lanterns, best at `dusk` or `night` |

Hours (`time`): `morning day gold dusk night rain snow room`. `snow` is cold light and falling flakes; the ground stays bare. Use `room` inside by day; `night` inside turns lamps on.
Props: `phone book openbook cup can letter umbrella bag flower bouquet ball sword lantern gift key`, colour with `{ c }`.
Umbrella that stays over the head: `hold(umbrella).gesture(-1, 99, { to: [-.10, -.10, .34], pole: [.4, -1, -.1], tip: [-.9, .2, .3], palm: [0, .3, 1], hand: 'fist' })`.

## Commands
`node render.mjs` + `plan` · `shots [--mid] [--only id,id]` · `stills 1.2 3` · `sheet 8 --from 1 --to 3` (motion, frame by frame) · `check` · `video` · `page`. Options: `--film F --w --h --fps --ss --from --to --lowmem --gpu --jobs 2 --blur 4 --crf 15 --hdr`. `--film` is `film.js` if left out.
`node make.mjs film.js [--sound] [same options]` runs plan, voices, sound and video.
`python tools/voice.py --voices ja` lists voices of a language. `--list` prints where to put your own recording for each line.
