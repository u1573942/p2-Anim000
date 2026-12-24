# Telling a story, also a complex one

## Build it in this order
1. **Promise.** One sentence: *Aki must tell Ren the truth before the last train leaves.* If you cannot say it, the film will not be clear.
2. **Two wants that clash.** Even a gentle story needs one.
3. **A thing.** A letter, an umbrella, a key. It appears three times and means something new each time. Objects carry a story better than lines.
4. **A turn.** The viewer learns something that changes what they saw before.
5. **Last picture = first picture, changed.** Same place, same framing, one difference.

| Length | Shots | Beats |
|---|---|---|
| 20 s | 6-7 | hook, trouble, answer |
| 30-45 s | 9-13 | hook, want, trouble, low point, choice, last picture |
| 60-90 s | 16-26 | the same, plus one second line or a flashback |
| Longer | parts of 60-90 s | each part ends on a question. One story file per part, same `cast` object in a shared file |

First two seconds: a face with a strong feeling, a question, or something already going wrong. Never an empty street with a title.

## Keep a complex plot clear
- **Give every time and place its own light.** Now = `day`, past = `gold`, dream = `night`. Never explain a jump with text if light can do it. `trans: 'fade'` for time passing, `'white'` for a memory, `'iris'` for a playful jump, a plain cut inside one scene.
- **Give every person one hair colour, one clothes colour, one voice.** Set `color` so the subtitle has it too.
- **One new fact per shot.** Two facts need two shots.
- **Two story lines:** swap at the moment of a question, not of an answer. Match the picture over the cut: a hand here, a hand there.
- **Secrets:** show the clue early, small, in a shot that is about something else.
- Test: read only the shot list without lines. If the story is still clear, build it.

## Directing: what to put in the picture
| Feeling | Shot |
|---|---|
| Small, alone, new place | `wide` or `far`, camera low, person in the lower third |
| Two people talk | `waist` or `knee` with both, then `over` one, then `over` the other |
| It hits them | `face`, `move: 'push'`, no line for a full second |
| A lie | show the hands or let the eyes leave first: `look(t, [x, 0, z])` |
| Power | camera under the chin: `high: -.15`; weakness: `high: .3` |
| Panic | `size: 'eyes'`, `s.shake`, `s.focus` |

- **Change size at every cut**, by at least two steps, or change the angle by 30 degrees or more. Else the cut looks like a jump.
- **Keep the line.** In a talk, A is always on the left. Do not turn the camera behind them without a reason.
- Shot length: 1.5 s for a blow, 2.5-3.5 s for a line, 4-5 s for a place. Not all the same.
- One camera move per shot, slow. Most shots use `push`; stand still in the most important one.
- The person who **listens** acts too: look, blink, small mood change half a second after the word.
- Order inside a movement: eyes, head, body, then the hand.

## Dialogue
At most 10 words a line. People avoid the point; the picture shows it. Leave silence after the important line: `s.wait(1)`. A narrator may say only what cannot be seen. Rough count: 2.5 words per second.

## Scene recipes
**Confession.** Wide of the two apart, `gold` light. Close on hands (`gesture(0, 9, 'heart')`). `face` of the speaker, line, stop. `face` of the listener for 1.5 s with `feel(0,'shock')` then `feel(1,'cry')`. Wide again, closer together. `music('hope')` begins on the answer, not the question.

**Quarrel.** Cuts get shorter, sizes get closer. Lines overlap: `s.say('b', '...', { t: l.e - .3 })`. End on the one who leaves: `go` away from the camera, the other stays sharp in front.

**Chase or late for the train.** `gait: 'Sprint'`, camera low and ahead of them (`turn: true`), `s.speed(0, 2)`, `music('action')`. Alternate runner, goal, runner. The gap gets smaller each time.

**Fight.** Three-beat rule: wind-up, hit, result. Each its own shot or at least 0.5 s. `play(t, 'Sword_Regular_A')`, other: `play(t + .35, 'Hit_Chest')`, `s.impact(t + .35)`, `s.speed`. Stand 1.2-1.6 m apart. Never more than three blows without a face.

**Flashback.** `trans: ['white', .6]`, `time: 'gold'`, `music('gentle')`, slower moves, no subtitles needed. Return with a hard cut on a sound.

**Grief.** Little motion. `feel(0,'sad')`, `play(0,'Idle')`, look down, rain. One gesture only: `eyes` or `mouth`. Long shot, no music for the first seconds (`music('none')`).

**Comedy.** Normal, normal, sudden: `s.emote('b','!?')`, `feel(t,'shock')`, `s.impact(t,.4)`, then a flat wide shot with `s.emote('b','sweat')`. The wait is the joke.

**Awe (view, magic, fireworks).** Faces first, then what they see, then both from behind with it in front of them.

**Meal or class.** Seat people with `sit(s.spots[n])`, give hands a job (`read`, `play(t,'Consume')`, a cup).

## Typical faults and cures
| You see | Do |
|---|---|
| Head cut off, hand misses | read the CHECK lines of `plan`; move the person or `shift` the camera |
| Stiff people | give each a `look` that changes and one gesture on a stressed word; `stance(1)` for weight on a leg |
| Same picture again and again | change size, hour, or side; put something in front (`over`, a pole, a branch) |
| Face dark or flat | face towards the sun of that hour, or other `time`; `light: { ... }` changes one shot |
| Feels like a slide show | someone enters, leaves or finishes an action across each cut |
