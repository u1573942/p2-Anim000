"""Slim a VRM character for films: smaller textures (WebP), no normal maps or matcaps (the cel shader does not use them), no unused data.
python pack_cast.py hero.vrm --out data/cast/hero.vrm [--max 1024] [--face 2048]      Needs pillow. Typical result: 15 MB -> 3 MB."""
import json, struct, sys, io, argparse, pathlib
from PIL import Image
a = argparse.ArgumentParser(); a.add_argument('src'); a.add_argument('--out', required=True); a.add_argument('--max', type=int, default=1024); a.add_argument('--face', type=int, default=2048); o = a.parse_args()
b = pathlib.Path(o.src).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
v0 = j.get('extensions', {}).get('VRM'); keep = {}
def tex(i, why):
    if i is not None: s = j['textures'][i].get('source'); keep.setdefault(s, set()).add(why); 
for m in j['materials']:
    p = m.get('pbrMetallicRoughness', {}); tex(p.get('baseColorTexture', {}).get('index'), m['name']); m.pop('normalTexture', None); m.pop('emissiveTexture', None); m.pop('occlusionTexture', None); p.pop('metallicRoughnessTexture', None)
    mt = m.get('extensions', {}).get('VRMC_materials_mtoon'); 
    if mt: [mt.pop(k, None) for k in ('matcapTexture', 'rimMultiplyTexture', 'outlineWidthMultiplyTexture', 'uvAnimationMaskTexture', 'shadingShiftTexture')]; tex(mt.get('shadeMultiplyTexture', {}).get('index'), m['name'])
if v0:
    for m in v0['materialProperties']:
        t = m['textureProperties']; [t.pop(k) for k in list(t) if k not in ('_MainTex',)]; tex(t.get('_MainTex'), m['name'])
    v0['meta'].pop('texture', None)
elif 'VRMC_vrm' in j.get('extensions', {}): j['extensions']['VRMC_vrm']['meta'].pop('thumbnailImage', None)
new = bytearray(); views = []
def put(d, src=None):
    while len(new) % 4: new.append(0)
    v = dict(buffer=0, byteOffset=len(new), byteLength=len(d)); 
    if src: v |= {k: src[k] for k in ('byteStride', 'target') if k in src}
    new.extend(d); views.append(v); return len(views) - 1
def raw(i): v = j['bufferViews'][i]; q = v.get('byteOffset', 0); return B[q:q + v['byteLength']], v
used = set()
for m in j['meshes']:
    for p in m['primitives']:
        used |= {p.get('indices')} | {v for k, v in p['attributes'].items()}; p['attributes'].pop('TANGENT', None)
        for t in p.get('targets', []): t.pop('NORMAL', None); t.pop('TANGENT', None); used |= set(t.values())
used |= {s.get('inverseBindMatrices') for s in j.get('skins', [])}
mp = {}
for i, q in enumerate(j['accessors']):
    k = q.get('bufferView')
    if k is None: continue
    if i not in used: q.pop('bufferView'); q.pop('sparse', None); q['count'] = 1; q.pop('byteOffset', None); continue
    if k not in mp: mp[k] = put(*raw(k))
    q['bufferView'] = mp[k]
for i, im in enumerate(j['images']):
    d, _ = raw(im['bufferView']); im.pop('name', None)
    if i not in keep: p = Image.new('RGBA', (4, 4), 'white')
    else:
        p = Image.open(io.BytesIO(d)); p = p.convert('RGBA'); lim = o.face if any('Face_00_SKIN' in w or 'EYE' in w for w in keep[i]) else o.max
        if max(p.size) > lim: p.thumbnail((lim, lim), Image.LANCZOS)
    f = io.BytesIO(); p.save(f, 'WEBP', quality=88, method=6, exact=True); im['bufferView'] = put(f.getvalue()); im['mimeType'] = 'image/webp'
j['bufferViews'] = views; j['buffers'] = [{'byteLength': len(new)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); new += b'\0' * (-len(new) % 4)
pathlib.Path(o.out).parent.mkdir(parents=True, exist_ok=True); pathlib.Path(o.out).write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(new)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(new), 0x004E4942) + new); print(o.out, round((28 + len(js) + len(new)) / 1e6, 1), 'MB')
