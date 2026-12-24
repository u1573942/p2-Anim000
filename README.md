# Anime film

A skill for AI agents. Tell it a story; it makes an anime video with real moving characters: they walk, run, talk, cry, sit, hold hands and look at each other, with voices, lip sync, music, sound and subtitles.

![Scenes from the two example stories](previews/scenes.jpg)

Short test clip: [previews/spring.mp4](previews/spring.mp4) (small size; the kit renders up to full HD and more).

**No video model. No still picture that is only zoomed or turned.** Every person has a skeleton, a face with real expressions, and hair and clothes that swing. The drawing style (ink lines, flat shadows, painted places) is computed for every frame.

## Install

**Claude Code:** copy this folder to `~/.claude/skills/anime-film/`.
**Any other agent:** give it this folder or a link to it and say: *"Read SKILL.md and follow it. My story: …"*

The agent needs to run commands (Node 20+, Python 3.10+) and should be able to look at images. A graphics card makes it much faster.

## Ask for things like

- *Two friends promise to meet at the station in ten years. Only one comes. Then the twist. 60 seconds.*
- *A girl finds a letter from her future self. Classroom, rooftop, night train. Hindi voices.*
- *A sword duel on a beach at sunset between a brother and a sister. Flashback in the middle.*
- *Slice of life: a boy, a cat and the last rainy day of the holidays. Quiet, no narrator.*

## What is inside

8 characters (all colours can change), 8 kinds of animals, 84 recorded motions, 22 gestures, 15 moods, 14 places, 8 hours and weathers, 15 props, music in 9 moods. You can add your own characters (any VRM file), places and motions.

## Good to know

- Without a graphics card it is slow: about 45 minutes for 30 seconds at a small size. The skill can also make a live page that plays the film on your own computer or phone.
- Voices use a free online service; your own recordings work too.
- Faces and motions are at the level of a good 3D anime (cel-shaded), not hand-drawn frame by frame.
- Read [LICENSES.md](LICENSES.md) before paid work.
