"""Pack humanoid motion files into data/motions.bin + data/motions.json, made to fit any VRM character.
python pack_motion.py file.glb [more.glb ...] --out data      Needs numpy. Knows the Unreal-style names used by Quaternius' Universal Animation Library
and Mixamo names (convert FBX to GLB with Blender first). The first clip whose name contains 'TPose' is the rest pose; without one, the file's rest pose must be a T-pose."""
import json, struct, sys, base64, pathlib, numpy as np
A = sys.argv[1:]; out = pathlib.Path(A[A.index('--out') + 1] if '--out' in A else 'data'); files = [a for a in A if a.endswith(('.glb', '.gltf'))]; FPS = 30
F = {'thumb': ('Thumb', ['Metacarpal', 'Proximal', 'Distal']), 'index': ('Index', ['Proximal', 'Intermediate', 'Distal']), 'middle': ('Middle', ['Proximal', 'Intermediate', 'Distal']), 'ring': ('Ring', ['Proximal', 'Intermediate', 'Distal']), 'pinky': ('Little', ['Proximal', 'Intermediate', 'Distal'])}
MAP = {'pelvis': 'hips', 'spine_01': 'spine', 'spine_02': 'chest', 'spine_03': 'upperChest', 'neck_01': 'neck', 'Head': 'head'}; MIX = {'Hips': 'hips', 'Spine': 'spine', 'Spine1': 'chest', 'Spine2': 'upperChest', 'Neck': 'neck', 'Head': 'head'}
for s, S in (('l', 'left'), ('r', 'right')):
    C = S.capitalize(); MAP |= {f'clavicle_{s}': S + 'Shoulder', f'upperarm_{s}': S + 'UpperArm', f'lowerarm_{s}': S + 'LowerArm', f'hand_{s}': S + 'Hand', f'thigh_{s}': S + 'UpperLeg', f'calf_{s}': S + 'LowerLeg', f'foot_{s}': S + 'Foot', f'ball_{s}': S + 'Toes'}
    MIX |= {C + 'Shoulder': S + 'Shoulder', C + 'Arm': S + 'UpperArm', C + 'ForeArm': S + 'LowerArm', C + 'Hand': S + 'Hand', C + 'UpLeg': S + 'UpperLeg', C + 'Leg': S + 'LowerLeg', C + 'Foot': S + 'Foot', C + 'ToeBase': S + 'Toes'}
    for k, (n, js) in F.items():
        for i, j in enumerate(js): MAP[f'{k}_0{i + 1}_{s}'] = S + n + j; MIX[f'{C}Hand{k.capitalize()}{i + 1}'] = S + n + j
MAP |= {k: v for k, v in MIX.items() if k not in MAP} | {'mixamorig:' + k: v for k, v in MIX.items()} | {'mixamorig' + k: v for k, v in MIX.items()}
def mul(a, b):
    x, y, z, w = np.moveaxis(a, -1, 0); X, Y, Z, W = np.moveaxis(b, -1, 0); return np.stack([w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z], -1)
inv = lambda q: q * np.array([-1, -1, -1, 1.])
def rot(q, v): return mul(mul(q, np.concatenate([v, np.zeros(v.shape[:-1] + (1,))], -1)), inv(q))[..., :3]
def load(f):
    b = pathlib.Path(f).read_bytes()
    if f.endswith('.glb'): n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); return j, [b[28 + n:]]
    j = json.loads(b); return j, [base64.b64decode(q['uri'].split(',')[1]) if q['uri'].startswith('data:') else (pathlib.Path(f).parent / q['uri']).read_bytes() for q in j['buffers']]
BONES = list(dict.fromkeys(MAP.values())); blob = bytearray(); clips = {}; restH = None
for f in files:
    j, B = load(f); N = j['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); d = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; ty = {5126: ('f4', 1), 5122: ('i2', 32767), 5120: ('i1', 127)}[a['componentType']]
        return (np.frombuffer(B[v.get('buffer', 0)], '<' + ty[0], a['count'] * d, o).astype(float) / ty[1]).reshape(-1, d)
    def world(tr, n):  # tr: node -> (rot Tx4, pos Tx3); chain up to the root
        R = P = None; i = n; ch = []
        while i is not None: ch.append(i); i = par.get(i)
        for i in reversed(ch): r, p = tr(i); s = np.array(N[i].get('scale', [1, 1, 1])); R, P, Sc = (r, p, s) if R is None else (mul(R, r), P + rot(R, p * Sc), Sc * s)
        return R, P
    def sampler(anim):
        ch = {}; D = 0
        for c in anim['channels']:
            s = anim['samplers'][c['sampler']]; ti = acc(s['input'])[:, 0]; ch[(c['target']['node'], c['target']['path'])] = (ti, acc(s['output'])); D = max(D, ti[-1])
        T = np.arange(int(round(D * FPS)) + 1) / FPS
        def tr(i):
            r = np.tile(np.array(N[i].get('rotation', [0, 0, 0, 1.])), (len(T), 1)); p = np.tile(np.array(N[i].get('translation', [0, 0, 0.])), (len(T), 1))
            for k in ('rotation', 'translation'):
                if (i, k) in ch:
                    ti, v = ch[(i, k)]; a = np.clip(np.searchsorted(ti, T, 'right') - 1, 0, len(ti) - 1); b = np.minimum(a + 1, len(ti) - 1); u = np.where(b > a, (T - ti[a]) / np.maximum(ti[b] - ti[a], 1e-9), 0).clip(0, 1)[:, None]; x, y = v[a], v[b]
                    if k == 'rotation': y = np.where((x * y).sum(1, keepdims=True) < 0, -y, y); q = x + (y - x) * u; r = q / np.linalg.norm(q, axis=1, keepdims=True)
                    else: p = x + (y - x) * u
            return r, p
        return tr, T
    tp = next((a for a in j['animations'] if 'TPose' in a['name']), None); rest = sampler(tp)[0] if tp else (lambda i: (np.array([N[i].get('rotation', [0, 0, 0, 1.])]), np.array([N[i].get('translation', [0, 0, 0.])])))
    node = {MAP[n.get('name')]: i for i, n in enumerate(N) if n.get('name') in MAP}; Wr = {b: world(rest, i)[0][:1] for b, i in node.items()}; Pr = world(rest, node['hips'])[1][0]; restH = Pr[1]
    pb = lambda b: next((q for q in iter_par(b)), None)
    def iter_par(b):
        i = par.get(node[b]); rev = {v: k for k, v in node.items()}
        while i is not None:
            if i in rev: yield rev[i]
            i = par.get(i)
    for a in j['animations']:
        if a is tp: continue
        tr, T = sampler(a); W = {b: world(tr, i) for b, i in node.items()}; off = len(blob); used = []; G = {b: mul(W[b][0], inv(Wr[b])) for b in node}  # world turn away from the T-pose
        P = (W['hips'][1] / restH).astype('<f4'); blob += P.tobytes()
        for b in BONES:
            if b not in node: continue
            p = pb(b); q = mul(inv(G[p]), G[b]) if p else G[b]; q[1:] *= np.cumprod(np.where((q[1:] * q[:-1]).sum(1) < 0, -1, 1))[:, None]; blob += (q * 32767).round().astype('<i2').tobytes(); used.append(BONES.index(b))
        n = a['name'].replace('_Loop', ''); clips[n] = dict(o=off, n=len(T), b=used, loop='_Loop' in a['name'])
        if 'Walk' in n or 'Jog' in n or 'Sprint' in n or 'Crouch_Fwd' in n or 'Swim_Fwd' in n:  # ground speed from the planted foot, in hip heights per second
            L = np.stack([world(tr, node[s + 'Toes'])[1] for s in ('left', 'right')]) / restH; v = np.gradient(L, 1 / FPS, axis=1); low = L[:, :, 1] < L[:, :, 1].min() + .035; clips[n]['speed'] = round(float(-np.median(v[:, :, 2][low])), 3)
out.mkdir(exist_ok=True); (out / 'motions.bin').write_bytes(blob); (out / 'motions.json').write_text(json.dumps(dict(fps=FPS, bones=BONES, clips=clips), separators=(',', ':')))
print(len(clips), 'clips,', round(len(blob) / 1e6, 2), 'MB', {k: v['speed'] for k, v in clips.items() if 'speed' in v}, 'rest hip', restH)
