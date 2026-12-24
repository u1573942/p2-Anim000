"""python tools/voice.py     speaks every line in audio/score.json (made by: node render.mjs plan)
Each line is made once and kept in audio/lines/. Writes audio/voices.json (length and word times) and audio/voice.wav (all lines in place).
Your own recording: put it at the path that --list prints for that line; it is used instead (word times are spread by word length).
Voices: python tools/voice.py --voices hi      lists all voices of a language"""
import asyncio, hashlib, json, os, re, subprocess, sys
import numpy as np
from scipy.io import wavfile
SR = 48000; FF = os.environ.get('FFMPEG') or __import__('imageio_ffmpeg').get_ffmpeg_exe(); os.makedirs('audio/lines', exist_ok=True)
if '--voices' in sys.argv:
    import edge_tts; want = sys.argv[sys.argv.index('--voices') + 1] if len(sys.argv) > 2 else ''
    for v in asyncio.run(edge_tts.list_voices()):
        if v['ShortName'].lower().startswith(want.lower()): print(v['ShortName'], v['Gender'], ', '.join(v.get('VoiceTag', {}).get('VoicePersonalities', [])))
    sys.exit()
DEFAULT = ['en-US-AvaNeural', 'en-US-AndrewNeural', 'en-US-EmmaNeural', 'en-US-BrianNeural', 'en-GB-SoniaNeural', 'en-US-ChristopherNeural']
score = json.load(open('audio/score.json', encoding='utf8')); who = list(dict.fromkeys(l['who'] for l in score['lines']))
def load(p): return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
def path(l): return 'audio/lines/' + re.sub(r'\W+', '_', l['who']) + '_' + hashlib.md5(json.dumps([l['text'], l['voice'], l['rate'], l['pitch']]).encode()).hexdigest()[:10]
async def speak(l, p):
    import edge_tts
    c = edge_tts.Communicate(l['text'], l['voice'] or DEFAULT[who.index(l['who']) % len(DEFAULT)], rate=l['rate'], pitch=l['pitch'], boundary='WordBoundary'); got = []
    with open(p + '.mp3', 'wb') as f:
        async for m in c.stream():
            if m['type'] == 'audio': f.write(m['data'])
            elif m['type'] == 'WordBoundary': got.append([m['text'], m['offset'] / 1e7, (m['offset'] + m['duration']) / 1e7])
    json.dump(got, open(p + '.json', 'w', encoding='utf8'))
def spread(words, a, b):
    w = np.array([len(x) + 2.0 for x in words]); e = a + (b - a) * np.cumsum(w) / w.sum(); return [[float(s), float(t)] for s, t in zip(np.concatenate([[a], e[:-1]]), e)]
def times(words, heard, dur):  # the script keeps its spelling; times come from the voice
    n = lambda s: re.sub(r'[^\w]', '', s.lower()); out, i = [], 0; H = [(n(h[0]), h[1], h[2]) for h in heard]
    for w in words:
        k, a, b, t = n(w), None, None, ''
        while i < len(H) and k and t != k and k.startswith(t + H[i][0]): t += H[i][0]; a = H[i][1] if a is None else a; b = H[i][2]; i += 1
        out.append([a, b] if a is not None else None)
    if not heard or sum(o is None for o in out) > len(out) * .4: return spread(words, .02, dur - .05)
    for i, o in enumerate(out):
        if o is None: j = next((q for q in range(i, len(out)) if out[q]), None); a = out[i - 1][1] if i else 0; b = out[j][0] if j is not None else dur; m = (j if j is not None else len(out)) - i; out[i] = [a, a + max(.05, (b - a) / m)]
    return out
if '--list' in sys.argv: [print(path(l) + '.wav', '|', l['who'] + ':', l['text']) for l in score['lines']]; sys.exit()
V, wave = {}, {}
for l in score['lines']:
    p = path(l); own = os.path.exists(p + '.wav')
    if not own and not os.path.exists(p + '.json'): asyncio.run(speak(l, p)); print('spoken:', l['who'] + ':', l['text'], flush=True)
    x = load(p + ('.wav' if own else '.mp3')); loud = np.where(np.abs(x) > .01)[0]; a, b = (max(0, loud[0] - 960), min(len(x), loud[-1] + 2880)) if len(loud) else (0, len(x)); x = x[a:b]; x[:240] *= np.linspace(0, 1, min(240, len(x)))[:240]; x[-480:] *= np.linspace(1, 0, 480)
    heard = [] if own else [[h, max(0, s - a / SR), e - a / SR] for h, s, e in json.load(open(p + '.json', encoding='utf8'))]; words = l['text'].split(); T = times(words, heard, len(x) / SR); g = np.sqrt((x[np.abs(x) > .02] ** 2).mean()) if (np.abs(x) > .02).any() else 1; wave[l['key']] = x * (.1 / g)
    V[l['key']] = {'d': round(len(x) / SR, 3), 'words': [{'w': w, 's': round(t[0], 3), 'e': round(t[1], 3)} for w, t in zip(words, T)]}
json.dump(V, open('audio/voices.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
if all(l['timed'] and abs(l['d'] - V[l['key']]['d']) < .002 for l in score['lines']):
    out = np.zeros(int((score['duration'] + .1) * SR), np.float32)
    for l in score['lines']: i = int(l['t'] * SR); x = wave[l['key']][: len(out) - i] * l['vol']; out[i:i + len(x)] += x
    wavfile.write('audio/voice.wav', SR, (np.clip(out, -1, 1) * 32767).astype(np.int16)); print('audio/voice.wav', len(score['lines']), 'lines in place')
else: print('Times changed: run  node render.mjs plan  and this command once more.')
