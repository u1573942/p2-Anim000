"""Turns low-poly animals (Quaternius .gltf, CC0) into smooth, small ones: two rounds of Loop subdivision with skin weights, few clips.
python pack_animal.py OUT_DIR a.gltf b.gltf ..."""
import json, sys, base64, struct, os
import numpy as np
from collections import defaultdict
KEEP = ['Idle', 'Idle_2', 'Walk', 'Gallop', 'Gallop_Jump', 'Eating', 'Idle_2_HeadLow', 'Idle_Headlow']
T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
out = sys.argv[1]; os.makedirs(out, exist_ok=True); info = {}
for f in sys.argv[2:]:
    j = json.load(open(f)); B = [base64.b64decode(b['uri'].split(',')[1]) for b in j['buffers']]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = N[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride'); t = np.dtype(T[a['componentType']])
        if st and st != t.itemsize * n: return np.stack([np.frombuffer(B[v['buffer']], t, n, o + k * st) for k in range(a['count'])])
        return np.frombuffer(B[v['buffer']], t, a['count'] * n, o).reshape(a['count'], n)
    mn = next(i for i, n in enumerate(j['nodes']) if 'skin' in n); mesh = j['meshes'][j['nodes'][mn]['mesh']]; nb = len(j['skins'][j['nodes'][mn]['skin']]['joints'])
    P, W, F, M = [], [], [], []; look = {}
    for p in mesh['primitives']:
        a = p['attributes']; pos = acc(a['POSITION']).astype(float); J = acc(a['JOINTS_0']).astype(int); w = acc(a['WEIGHTS_0']).astype(float); w /= max(1, w.max()) if w.max() > 1 else 1
        D = np.zeros((len(pos), nb)); [np.add.at(D, (np.arange(len(pos)), J[:, k]), w[:, k]) for k in range(4)]; D /= np.maximum(D.sum(1, keepdims=True), 1e-9); idx = acc(p['indices']).ravel(); m = []
        for q, ww in zip(pos, D):
            k = tuple(np.round(q, 4))
            if k not in look: look[k] = len(P); P.append(q); W.append(ww)
            m.append(look[k])
        t = np.array(m)[idx].reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; F.append(t); M += [p['material']] * len(t)
    P, W, F, M = np.array(P), np.array(W), np.concatenate(F), np.array(M)
    for _ in range(2):
        E = {}; opp = defaultdict(list)
        for t in F:
            for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)): opp[tuple(sorted((t[a], t[b])))].append(t[c])
        n = len(P); nb_ = defaultdict(set); bd = defaultdict(set); EP, EW = [], []
        for (a, b), o in opp.items():
            E[(a, b)] = n + len(EP); nb_[a].add(b); nb_[b].add(a)
            if len(o) == 2: EP.append(.375 * (P[a] + P[b]) + .125 * (P[o[0]] + P[o[1]]))
            else: EP.append(.5 * (P[a] + P[b])); bd[a].add(b); bd[b].add(a)
            EW.append(.5 * (W[a] + W[b]))
        Q = P.copy()
        for v, s in nb_.items():
            if v in bd: Q[v] = .75 * P[v] + .25 * P[list(bd[v])].mean(0)
            else: k = len(s); be = 3 / 16 if k == 3 else 3 / (8 * k); Q[v] = (1 - k * be) * P[v] + be * P[list(s)].sum(0)
        g = lambda a, b: E[(a, b) if a < b else (b, a)]; F2, M2 = [], []
        for t, m in zip(F, M): a, b, c = t; x, y, z = g(a, b), g(b, c), g(c, a); F2 += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]; M2 += [m] * 4
        P, W, F, M = np.concatenate([Q, EP]), np.concatenate([W, EW]), np.array(F2), np.array(M2)
    nn = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(nn, F[:, k], fn) for k in range(3)]; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)
    top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1); w4 /= w4.sum(1, keepdims=True); w8 = np.round(w4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    bufs, views, accs = [], [], []; off = 0
    def add(arr, typ, norm=False, target=None, mm=False):
        global off
        ct = next(k for k, v in T.items() if v == arr.dtype.type); b = arr.tobytes(); b += b'\0' * (-len(b) % 4); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), **({'target': target} if target else {})}); a = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(arr), 'type': typ, **({'normalized': True} if norm else {})}
        if mm: a['min'] = np.atleast_1d(arr.min(0)).tolist(); a['max'] = np.atleast_1d(arr.max(0)).tolist()
        accs.append(a); bufs.append(b); off += len(b); return len(accs) - 1
    at = {'POSITION': add(P.astype(np.float32), 'VEC3', target=34962, mm=True), 'NORMAL': add(nn.astype(np.float32), 'VEC3', target=34962), 'JOINTS_0': add(top.astype(np.uint8), 'VEC4', target=34962), 'WEIGHTS_0': add(w8.astype(np.uint8), 'VEC4', True, 34962)}
    prims = [{'attributes': at, 'indices': add(F[M == m].ravel().astype(np.uint16 if len(P) < 65535 else np.uint32), 'SCALAR', target=34963), 'material': int(m)} for m in sorted(set(M))]
    sk = j['skins'][0]; sk['inverseBindMatrices'] = add(acc(sk['inverseBindMatrices']).astype(np.float32), 'MAT4'); an = []; feet = {}
    for a in j['animations']:
        nm = a['name'].split('|')[-1]
        if nm not in KEEP: continue
        S, C, times = [], [], {}
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; t, v = acc(s['input']).astype(np.float32).ravel(), acc(s['output']); path = c['target']['path']; name = j['nodes'][c['target']['node']]['name']
            if path == 'scale': continue
            if name in ('FF.L', 'FF.R', 'IKFrontLeg.L') and path == 'translation': feet[(nm, name)] = (t, v)
            if np.ptp(v, 0).max() < 1e-4: t, v = t[:1], v[:1]
            key = t.tobytes(); times.setdefault(key, None)
            if times[key] is None: times[key] = add(t, 'SCALAR', mm=True)
            v = np.round(np.clip(v, -1, 1) * 32767).astype(np.int16) if path == 'rotation' else v.astype(np.float32); S.append({'input': times[key], 'output': add(v, 'VEC4' if path == 'rotation' else 'VEC3', path == 'rotation'), 'interpolation': 'LINEAR'}); C.append({'sampler': len(S) - 1, 'target': c['target']})
        an.append({'name': nm, 'samplers': S, 'channels': C})
    J2 = {'asset': {'version': '2.0', 'copyright': 'Quaternius, CC0'}, 'scene': 0, 'scenes': j['scenes'], 'nodes': j['nodes'], 'skins': [sk], 'meshes': [{'primitives': prims}], 'materials': [{'name': m['name'], 'pbrMetallicRoughness': {'baseColorFactor': m['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1, 1])}} for m in j['materials']], 'animations': an, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': off}]}; j['nodes'][mn]['mesh'] = 0
    js = json.dumps(J2, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bb = b''.join(bufs); name = os.path.basename(f).split('.')[0].lower().replace('inu', ''); open(f'{out}/{name}.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bb), 0x4E4942) + bb)
    print(name, len(F), 'triangles', os.path.getsize(f'{out}/{name}.glb') // 1024, 'KB', [a['name'] for a in an], 'height', np.ptp(P, 0).round(2), {k: np.ptp(v[1], 0).round(3).tolist() for k, v in feet.items() if k[0] in ('Walk', 'Gallop')})
