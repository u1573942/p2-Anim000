"""python sound.py   audio/voice.wav + audio/cues.json -> audio/mix.wav at -14 LUFS.
   A cue is {"t": seconds, "s": "pop", "v": 0.8, "p": 1.0, "x": -0.3}: v volume, p pitch, x left/right.
   To use recorded sounds, put name.wav in audio/sfx/ and it replaces the synth of that name. Optional: audio/music.wav (your own track) replaces the written music.
   audio/score.json (from the story) adds music by mood and the sound of each place by itself."""
import json, os, subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
SR, FF = 48000, os.environ.get("FFMPEG") or __import__("imageio_ffmpeg").get_ffmpeg_exe()
T = lambda d: np.arange(int(d * SR)) / SR
def noise(d, lo, hi, seed=1):
    return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), np.random.default_rng(seed).standard_normal(int(d * SR)))
def tone(f, d, k): t = T(d); return np.sin(2 * np.pi * np.cumsum(f(t) if callable(f) else np.full(len(t), f)) / SR) * np.exp(-k * t)
def pad(*xs): n = max(map(len, xs)); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def late(x, s): return np.concatenate([np.zeros(int(s * SR)), x])
def bell(x, a=.35): u = np.linspace(0, 1, len(x)); return x * np.where(u < a, (u / a) ** 2, ((1 - u) / (1 - a)) ** 1.5)
S = {  # p = pitch
 "pop":    lambda p: pad(tone(lambda t: p * (300 + 900 * np.exp(-t * 60)), .14, 34), .25 * noise(.02, 1500, 9000)),
 "tick":   lambda p: pad(tone(2300 * p, .04, 130), .3 * noise(.012, 3000, 12000)),
 "click":  lambda p: pad(tone(1500 * p, .05, 110), .5 * noise(.018, 2000, 9000), late(tone(1100 * p, .05, 110), .035)),
 "snap":   lambda p: pad(1.2 * noise(.03, 900, 9000), tone(420 * p, .09, 50), late(noise(.02, 2500, 11000), .02)),
 "thud":   lambda p: pad(1.3 * tone(lambda t: p * (70 + 110 * np.exp(-t * 40)), .28, 17), .35 * noise(.05, 150, 1400)),
 "clunk":  lambda p: pad(tone(210 * p, .16, 28), .6 * tone(530 * p, .1, 45), .4 * noise(.03, 500, 4000)),
 "whoosh": lambda p: bell(noise(.42, 350 * p, 2600 * p)),
 "swish":  lambda p: bell(noise(.2, 1200 * p, 7000 * p), .3),
 "paper":  lambda p: bell(noise(.5, 1800, 9500), .5) * (1 + .7 * np.sign(np.sin(2 * np.pi * 31 * T(.5)))) * .6,
 "drip":   lambda p: tone(lambda t: p * (520 + 1500 * np.clip(t / .07, 0, 1) ** 2), .1, 30),
 "splat":  lambda p: pad(noise(.13, 250, 3200) * np.exp(-T(.13) * 30), .8 * tone(lambda t: p * (240 - 700 * t), .13, 26), late(.4 * S["drip"](1.3 * p), .06)),
 "pour":   lambda p: bell(noise(.9, 260 * p, 1300 * p), .15) * (1 + .5 * np.sin(2 * np.pi * (9 * T(.9) + 2 * np.sin(5 * T(.9))))),
 "scratch":lambda p: bell(noise(.25, 2200 * p, 8000), .3) * (.6 + .4 * np.sin(2 * np.pi * 27 * T(.25))),
 "roll":   lambda p: bell(noise(.7, 120, 900 * p), .3) * (.6 + .4 * np.sin(2 * np.pi * 17 * T(.7))),
 "squeak": lambda p: bell(np.sin(2 * np.pi * np.cumsum(p * (700 + 500 * np.sin(np.pi * T(.18) / .18))) / SR), .4) * .5,
 "chime":  lambda p: pad(*[late(.5 * tone(f * p, .9, 5.5), i * .06) for i, f in enumerate([1046.5, 1318.5, 1568, 2093])]),
 "riser":  lambda p: noise(.8, 500, 6000) * np.linspace(0, 1, int(.8 * SR)) ** 3,
 "motor":  lambda p: bell(np.sign(np.sin(2 * np.pi * 47 * p * T(1.2))) * .35 + noise(1.2, 90, 700), .2) * (.7 + .3 * np.sin(2 * np.pi * 23 * p * T(1.2))),
 "spark":  lambda p: noise(.25, 3000, 12000) * (np.random.default_rng(3).random(int(.25 * SR)) > .985).astype(float).repeat(1) * 3 + .2 * noise(.25, 2500, 9000) * np.exp(-T(.25) * 25),
 "bubble": lambda p: pad(*[late(.6 * S["drip"](p * (.8 + .23 * i)), i * .07) for i in range(4)]),
 "fizz":   lambda p: bell(noise(1.0, 4000, 13000), .1) * .6,
 "wind":   lambda p: bell(noise(2.4, 180 * p, 900 * p), .45) * (1 + .4 * np.sin(2 * np.pi * .9 * T(2.4))),
 "steam":  lambda p: bell(noise(.8, 1800, 9000), .08),
 "zip":    lambda p: bell(noise(.35, 900, 7000), .5) * (.5 + .5 * np.sign(np.sin(2 * np.pi * np.cumsum(60 + 200 * T(.35)) / SR))),
 "step":   lambda p: pad(.8 * noise(.05, 300, 2600) * np.exp(-T(.05) * 70), .5 * tone(110 * p, .06, 60)),
 "stepin": lambda p: pad(.35 * noise(.04, 500, 3000) * np.exp(-T(.04) * 90), .9 * tone(150 * p, .08, 55)),
 "firework": lambda p: pad(1.4 * tone(lambda t: p * (45 + 70 * np.exp(-t * 14)), .8, 6), .5 * noise(.5, 200, 3000) * np.exp(-T(.5) * 9), late(.35 * noise(1.1, 3000, 11000) * np.exp(-T(1.1) * 3.5) * (np.random.default_rng(5).random(int(1.1 * SR)) > .8), .15)),
 "bell":   lambda p: pad(tone(660 * p, 2.2, 2.2), .5 * tone(1320 * p, 1.6, 3), .3 * tone(1985 * p, 1.1, 4.5)),
 "door":   lambda p: pad(bell(noise(.4, 200, 1800), .6) * .6, late(1.2 * tone(95 * p, .2, 22), .36)),
 "heart":  lambda p: pad(1.4 * tone(lambda t: 58 * p + 20 * np.exp(-t * 30), .2, 20), late(tone(lambda t: 50 * p + 16 * np.exp(-t * 30), .2, 20), .2)),
 "bark":   lambda p: bell(np.sign(np.sin(2 * np.pi * np.cumsum(p * (420 - 900 * T(.16))) / SR)) * .4 + noise(.16, 400, 3000) * .6, .15),
 "train":  lambda p: bell(noise(3.0, 60, 900 * p), .4) * (1 + .5 * np.sign(np.sin(2 * np.pi * 3.4 * T(3.0))) * (np.sin(2 * np.pi * 6.8 * T(3.0)) > .6)),
 "boom":   lambda p: pad(1.5 * tone(lambda t: p * (38 + 60 * np.exp(-t * 12)), .9, 5), .2 * noise(.1, 80, 700)),
}
rd = lambda p: (lambda r, x: x.astype(np.float32) / (32768 if x.dtype == np.int16 else 1))(*wavfile.read(p))
def db(x): return 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
cues = json.load(open("audio/cues.json")) if os.path.exists("audio/cues.json") else []; voice = rd("audio/voice.wav") if os.path.exists("audio/voice.wav") else np.zeros(SR // 10, np.float32)
n = max(len(voice), int((max([c["t"] for c in cues], default=0) + 1.5) * SR)); n = int(json.load(open("audio/score.json"))["duration"] * SR) if os.path.exists("audio/score.json") else n; voice = voice[:n]; out = np.zeros((n, 2)); used = {}
speech = voice[np.abs(voice) > .02]; vg = 10 ** ((-20 - db(speech)) / 20) if len(speech) else 1
out[: len(voice)] += (voice * vg)[:, None]
for c in cues:
    k = c["s"]; f = f"audio/sfx/{k}.wav"; used[k] = used.get(k, 0) + 1
    p = c.get("p", 1) * (1 + .07 * np.sin(used[k] * 2.4)); x = rd(f) if os.path.exists(f) else S[k](p); x = x.mean(1) if x.ndim > 1 else x
    x = x / (np.abs(x).max() + 1e-9) * .2 * c.get("v", .8); i = int(max(0, c["t"]) * SR); x = x[: n - i]; a = (c.get("x", 0) + 1) * np.pi / 4
    out[i: i + len(x)] += x[:, None] * np.array([np.cos(a), np.sin(a)]) * 1.414
score = json.load(open("audio/score.json")) if os.path.exists("audio/score.json") else {}
# ---- the sound of a place, crossfaded at each cut ----
def loop(x, m): f = SR // 2; x = x.copy(); x[:f] = x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f); return np.resize(x[:-f], m)
def birds(d, sd=2):
    r = np.random.default_rng(sd); o = np.zeros(int(d * SR)); t0 = .4
    while t0 < d - 1:
        f = r.uniform(2400, 4600)
        for k in range(r.integers(2, 6)):
            t = T(.09); w = np.sin(2 * np.pi * np.cumsum(f * (1 + r.uniform(-.25, .3) * t / .09)) / SR) * np.sin(np.pi * t / .09) ** 2 * r.uniform(.2, 1); i = int((t0 + k * .13) * SR); o[i:i + len(w)] += w[: len(o) - i]
        t0 += r.uniform(.9, 3.2)
    return o
def crickets(d): t = T(d); return np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 17 * t) > 0) * (np.sin(2 * np.pi * .9 * t) > -.2) * .5
def crowd(d): return noise(d, 200, 1500, 5) * (1 + .4 * np.sin(2 * np.pi * .37 * T(d)) + .3 * np.sin(2 * np.pi * 1.3 * T(d)))
def bed(a, d):
    x = np.zeros(int(d * SR)); add = lambda y, g: x.__iadd__(y[: len(x)] / (np.sqrt((y ** 2).mean()) + 1e-9) * g); p, tm = a["place"], a["time"]; dark = tm in ("night", "dusk"); inside = p in ("classroom", "bedroom", "home")
    if "rain" in a["air"] or tm == "rain": add(noise(d, 700, 9000, 3), .010 if not inside else .004); add(noise(d, 150, 700, 4), .006)
    elif p == "beach": add(noise(d, 150, 2600, 6) * (1.1 + np.sin(2 * np.pi * .11 * T(d) - 1)), .013)
    elif p in ("city", "shops"): add(noise(d, 60, 500, 7), .009); add(crowd(d), .002)
    elif p == "festival": add(crowd(d), .008)
    else: add(noise(d, 150, 800, 8) * (1 + .5 * np.sin(2 * np.pi * .13 * T(d))), .003)
    if p == "river": add(noise(d, 500, 3500, 9), .003)
    if not inside and tm not in ("rain", "snow"):
        if dark and p not in ("city", "shops"): add(crickets(d), .0022)
        elif not dark and p not in ("city", "shops"): add(birds(d, int(a["t"] * 7) % 99), .003)
    return x
runs = []
for a in score.get("amb", []):
    k = (a["place"], a["time"], tuple(a["air"]))
    if runs and runs[-1][0] == k: runs[-1][2] += a["d"]
    else: runs.append([k, a, a["d"]])
for k, a, d in runs:
    x = bed(a, d + .5); f = SR // 4; x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); i = max(0, int((a["t"] - .25) * SR)); x = x[: n - i]; out[i:i + len(x)] += x[:, None]
# ---- music written from a mood: soft piano, strings, bass and light drums, changing chord every bar ----
MOOD = {  # tempo, key (midi), chords as scale steps, major?, piano density, strings, drums
 "gentle": (76, 60, [0, 4, 5, 3], 1, 1.0, .7, 0), "hope": (88, 62, [5, 3, 0, 4], 1, 1.3, .9, .4), "happy": (112, 60, [0, 3, 4, 0, 5, 3, 4, 4], 1, 1.6, .4, .8), "sad": (62, 57, [0, 5, 2, 4], 0, .7, .9, 0), "tense": (96, 50, [0, 0, 5, 4], 0, .3, 1.0, .6), "action": (148, 52, [0, 5, 2, 6], 0, 1.4, .9, 1.3), "mystery": (70, 54, [0, 1, 0, 5], 0, .6, .9, 0), "night": (72, 58, [3, 4, 2, 5], 1, .8, .8, .2), "epic": (92, 50, [0, 5, 2, 6], 0, .8, 1.3, 1.0), "none": (60, 60, [0], 1, 0, 0, 0) }
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def key_(f, d, v): t = T(min(d + 1.6, 4)); return v * sum(np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) * t) * np.exp(-t * (1.3 + h * .9) * (f / 260) ** .35) / h ** 1.7 for h in range(1, 7)) * np.minimum(1, t / .004)
def string(f, d, v): t = T(d + .8); e = np.minimum(1, t / .7) * np.clip((d + .8 - t) / .8, 0, 1); ph = .004 * np.sin(2 * np.pi * 5.1 * t); return v * e * sum(np.sin(2 * np.pi * f * h * q * (t + ph / 40)) / h ** 1.9 for h in range(1, 6) for q in (.9985, 1.0015)) * .5
def compose(mood, d, seed=1):
    bpm, root, ch, major, dens, st, dr = MOOD.get(mood) or MOOD["gentle"]; sc = [0, 2, 4, 5, 7, 9, 11] if major else [0, 2, 3, 5, 7, 8, 10]; note = lambda s, o=0: root + sc[s % 7] + 12 * (s // 7 + o); beat = 60 / bpm; o = np.zeros((int((d + 5) * SR), 2)); r = np.random.default_rng(seed)
    def put(x, t, pan=0): i = int(t * SR); x = x[: len(o) - i]; a = (pan + 1) * np.pi / 4; o[i:i + len(x)] += x[:, None] * np.array([np.cos(a), np.sin(a)])
    bar, t, mel = 0, 0., 7
    while t < d and mood != "none":
        c = ch[bar % len(ch)]; L = 4 * beat; put(key_(hz(note(c, -2)), L, .5), t, -.1); put(string(hz(note(c, -1)), L, .16 * st), t, -.4); put(string(hz(note(c + 2, -1)), L, .13 * st), t, .4); put(string(hz(note(c + 4, -1)), L, .12 * st), t, .1)
        for k in range(8):  # broken chord
            if r.random() < .55 * dens or k == 0: put(key_(hz(note(c + [0, 2, 4, 7, 4, 2, 4, 2][k])), beat, .20 + .05 * (k % 2 == 0)), t + k * beat / 2 + r.uniform(0, .008), -.25 + k * .06)
        if bar % 8 >= 2:  # a tune that moves in small steps and rests
            for k in ([0, 1.5, 2, 3] if bar % 2 == 0 else [0, 2]):
                if r.random() < .75 * min(1, dens): mel = int(np.clip(min([c + 7, c + 9, c + 11, c + 14], key=lambda q: abs(q - mel - r.integers(-2, 3))), 6, 15)); put(key_(hz(note(mel)), beat, .34), t + k * beat, .2)
        if dr:
            for k in range(4):
                if k % 2 == 0 or dr > 1: put(tone(lambda q: 48 + 70 * np.exp(-q * 35), .25, 14) * .5 * dr, t + k * beat)
                put(noise(.05, 6000, 14000, k) * np.exp(-T(.05) * 80) * .05 * dr, t + (k + .5) * beat, .3)
                if k % 2: put(noise(.14, 900, 6000, 5) * np.exp(-T(.14) * 32) * .13 * dr, t + k * beat, -.1)
        t += L; bar += 1
    w = o.copy()  # a small hall
    for dl, g in ((.031, .28), (.047, .24), (.083, .18), (.127, .14), (.211, .09), (.317, .06)): k = int(dl * SR); w[k:] += o[:-k, ::-1] * g
    return w[: int(d * SR)]
if not os.path.exists("audio/music.wav") and score.get("music"):
    M = score["music"]; m = np.zeros((n, 2))
    for i, q in enumerate(M):
        e = M[i + 1]["t"] if i + 1 < len(M) else n / SR; x = compose(q["mood"], e - q["t"] + .8, 3 + i); f = int(.8 * SR)
        if not len(x) or q["mood"] == "none": continue
        x[:f] *= np.linspace(0, 1, f)[:, None]; x[-f:] *= np.linspace(1, 0, f)[:, None]; a = int(q["t"] * SR); x = x[: n - a]; m[a:a + len(x)] += x / (np.sqrt((x ** 2).mean()) + 1e-9) * 10 ** (-33 / 20) * q.get("vol", 1)
    env = np.convolve(np.pad(np.abs(voice), (0, max(0, n - len(voice))))[:n], np.ones(14400) / 14400, "same"); out += m * (1 - .45 * np.clip(env / .03, 0, 1))[:, None]
if os.path.exists("audio/music.wav"):  # music sits 18 dB under the voice and dips further while someone speaks
    m = rd("audio/music.wav"); m = m if m.ndim > 1 else np.stack([m, m], 1); m = np.resize(m, (n, 2)); m *= 10 ** ((-36 - db(m)) / 20)
    env = np.convolve(np.pad(np.abs(voice), (0, n - len(voice))), np.ones(9600) / 9600, "same"); out += m * (1 - .5 * np.clip(env / .03, 0, 1))[:, None]
wavfile.write("audio/raw.wav", SR, out.astype(np.float32))
f = "loudnorm=I=-14:TP=-1.5:LRA=7"  # two passes: measure, then one clean linear gain where possible
r = subprocess.run([FF, "-hide_banner", "-i", "audio/raw.wav", "-af", f + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(r[r.rindex("{"): r.rindex("}") + 1])
f += f":measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run([FF, "-v", "error", "-y", "-i", "audio/raw.wav", "-af", f, "-ar", str(SR), "-c:a", "pcm_s16le", "audio/mix.wav"], check=True)
print("audio/mix.wav", len(cues), "sounds,", round(n / SR, 2), "s")
