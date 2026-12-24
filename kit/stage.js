// The picture maker. Real 3D actors and sets, drawn like 2D: cel shading, ink lines, painted backgrounds, light.
// Order of one frame: shadow map -> set -> brush filter and lens blur on the set only -> actors with ink lines -> bloom, light shafts, colour.
import * as THREE from 'three'; import { clamp } from './motion.js';
const U = value => ({ value }), HEAD = 'precision highp float; precision highp sampler2D; in vec2 u; out vec4 o;\n';
export const L = { SET: 0, ACTOR: 1, INK: 2, SKY: 3, FX: 4 }; // layers
export const col = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace); // colours are used as painted, no conversion
export const NOISE = `uniform highp sampler2D uNz;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = p - i; return texture(uNz, (i + f * f * (3. - 2. * f) + .5) / 256.).r; } // one lookup, about 4 times faster than hashing
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }\n`;
// Hour and weather. lit: colour of sunlight, shade: what shadows are multiplied with, amb: light on the set in shadow, sky: top to horizon
export const TIMES = {
  morning: { sun: [-.42, .6, .62], lit: '#fffaf0', shade: '#c3c8f0', amb: '#9fb2e6', sky: ['#2f7fe0', '#7dbcf4', '#d5effb', '#fff3dc'], cloud: ['#ffffff', '#cfdcf5', '#9db4e2'], fog: '#d4eafa', haze: .010, rim: '#fff4d8', rimK: .55, bloom: .07, beams: .1, sat: 1.05 },
  day: { sun: [-.42, .8, .55], lit: '#fffdf6', shade: '#bcc2f2', amb: '#9fb2ea', sky: ['#1565d6', '#3d98ee', '#92d2fa', '#dff4ff'], cloud: ['#ffffff', '#d4e2f8', '#94b2e4'], fog: '#bfe2fa', haze: .007, rim: '#ffffff', rimK: .45, bloom: .06, beams: .06, sat: 1.08 },
  gold: { sun: [-.86, .3, -.36], lit: '#ffe3b4', shade: '#c49ac0', amb: '#8f7fc4', sky: ['#4466c0', '#9c8fd2', '#f7ac8a', '#ffe09a'], cloud: ['#fff0c8', '#f7a98c', '#9a82bc'], fog: '#ffc79c', haze: .014, rim: '#ffe6a4', rimK: 1.1, bloom: .13, beams: .3, sat: 1.08 },
  dusk: { sun: [.8, .2, -.5], lit: '#d9b8ea', shade: '#8f8ad0', amb: '#5f62ae', sky: ['#20245e', '#4a3f92', '#b0609c', '#ff9c7c'], cloud: ['#ffb2a2', '#a5649e', '#4a4088'], fog: '#9a6aa8', haze: .014, rim: '#ffb490', rimK: .9, bloom: .16, beams: .1, sat: 1.06, lamps: 1 },
  night: { sun: [.45, .75, .45], lit: '#9ab2e6', shade: '#7f86cc', amb: '#34458e', sky: ['#070f38', '#12276a', '#2c4f9c', '#5f86c4'], cloud: ['#7f9fe0', '#3e5aa4', '#1e2f6e'], fog: '#26407e', haze: .014, rim: '#bcd8ff', rimK: .8, bloom: .2, beams: 0, sat: 1.04, stars: 1, lamps: 1 },
  rain: { sun: [-.25, .8, .55], lit: '#d9e4ee', shade: '#aebade', amb: '#7f94ba', sky: ['#6b83a6', '#8da5c0', '#b4c8d6', '#d2dfe4'], cloud: ['#c3d0dc', '#92a6bf', '#6f86a6'], fog: '#b3c6d4', haze: .013, rim: '#e6f4ff', rimK: .6, bloom: .12, beams: 0, sat: 1.04, over: 1, wet: 1, lamps: .75 },
  snow: { sun: [-.35, .7, .6], lit: '#fbfaff', shade: '#bcc6ee', amb: '#a3b4e0', sky: ['#8fa9d2', '#b2c8e6', '#d5e3f3', '#eef4fb'], cloud: ['#ffffff', '#d3def0', '#a8bade'], fog: '#dbe7f5', haze: .018, rim: '#ffffff', rimK: .5, bloom: .1, beams: 0, sat: 1.0, over: 1 },
  room: { sun: [-.7, .55, .45], lit: '#fff6e4', shade: '#d3c6e4', amb: '#d6cce2', sky: ['#3d98ee', '#7dc2f6', '#bfe6fb', '#f1fbff'], cloud: ['#ffffff', '#dbe7f9', '#a8c0e8'], fog: '#fff0dc', haze: .004, rim: '#fff2cf', rimK: .6, bloom: .09, beams: .12, sat: 1.05 },
};
// ---- one shader for actors and sets ----
const VERT = `#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
uniform float uTime, wind, uInk, uH; uniform vec2 uRes; uniform vec4 gust; out vec3 wp, wn, op; out vec2 uvv; out vec3 vc; out float vd; invariant gl_Position;
#ifdef TINTED
in vec3 color;
#endif
${NOISE}
void main(){ uvv = uv; vec3 objectNormal = normal; vc = vec3(1.);
#ifdef TINTED
  vc = color;
#endif
#ifdef USE_INSTANCING_COLOR
  vc *= instanceColor;
#endif
#include <morphinstance_vertex>
#include <skinbase_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
  op = position; mat4 M = modelMatrix;
#ifdef USE_INSTANCING
  M = M * instanceMatrix;
#endif
  vec4 w = M * vec4(transformed, 1.); vec3 n = normalize(mat3(M) * objectNormal);
  if (wind > 0.) { // bends more towards the tip. Tips are marked by uv.y = 1
    float g = n2(w.xz * .16 - vec2(uTime * gust.z, 0.)), f = sin(uTime * 2.6 + w.x * 1.3 + w.z * .9) * .3 + sin(uTime * 5.3 + w.x * 3.1 + w.z * 2.3) * .12; float k = wind * uv.y * uv.y * (g * 1.5 + f); w.x += k * gust.x; w.z += k * gust.y; w.y -= k * k * .3; }
#ifdef CARD
  { vec3 C = (M * vec4(0., 0., 0., 1.)).xyz; float g = n2(C.xz * .3 - vec2(uTime * .8, 0.)); vec4 vC = viewMatrix * vec4(C, 1.); float s = length(M[0].xyz), a = h12(C.xy * 7.3 + C.z) * 6.28 + (g - .5) * .35 * wind + sin(uTime * 2.2 + C.x * 2. + C.y * 3.) * .05 * wind; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s; vC.xy += q + vec2(g - .5, sin(uTime * 1.7 + C.x + C.z) * .15) * .16 * wind; w = inverse(viewMatrix) * vC; n = normalize(mat3(M) * vec3(0., 0., 1.)); }
#endif
  wp = w.xyz; wn = n; vec4 p = projectionMatrix * viewMatrix * w; vd = p.w;
#ifdef INK
  vec3 vn = normalize(mat3(viewMatrix) * n); float px = uInk * uH / 1000. * clamp(2.6 / p.w * uH * 0. + 1., .5, 1.) * clamp(3.2 / p.w, .35, 1.15); p.xy += normalize(vn.xy + 1e-5) * px / uRes * 2. * p.w * min(1., length(vn.xy) * 1.4); p.z += .0006 * p.w;
#endif
  gl_Position = p; }`;
const FDEPTH = `in vec3 wp, wn, op; in vec2 uvv; in vec3 vc; in float vd; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o1; uniform sampler2D map; uniform vec3 color; uniform float hasMap, alphaTest, glow, uPass; void main(){ vec4 t = vec4(1.);
#ifdef CUT
  t = texture(map, uvv); if (t.a < alphaTest) discard;
#endif
#ifdef CARD
  if (uPass > 1.5) { o = vec4(t.rgb * color * vc, 1.); o1 = vec4(normalize(wn) * .5 + .5, 1.); return; }
#endif
  o1 = vec4(0.); if (uPass < 1.5 && glow > 1.) discard; o = uPass > 1.5 ? vec4(0.) : vec4(gl_FragCoord.z, 0., 0., 1.); }`;
const FRAG = `precision highp sampler2D; out vec4 o;
#ifdef LEAF
  vec3 wp, wn, op, vc; vec2 uvv; float vd; uniform sampler2D uA, uB; uniform mat4 uInv; uniform vec2 uNF;
#else
  in vec3 wp, wn, op; in vec2 uvv; in vec3 vc; in float vd;
#endif

uniform sampler2D map, uSh; uniform highp sampler2D uZ; uniform mat4 uShM; uniform float hasMap, uPass, alphaTest, opacity, kind, recolor, refL, uTime, uShOn, uRimK, uHaze, glow, uLamps, brush, soft, uWet, uFlash; uniform vec3 color, shadeC, uSun, uLit, uShade, uAmb, uRim, uFog, headP, headF, headU, inkC, uEye, tintC; uniform vec4 lampP[6]; uniform vec3 lampC[6]; uniform float bk;
${NOISE}
const vec2 TAP[4] = vec2[4](vec2(-.9, -.35), vec2(.35, -.9), vec2(.9, .35), vec2(-.35, .9));
float shSet(vec3 p, vec3 n){ if (uShOn < .5) return 1.; vec3 c = (uShM * vec4(p + n * .012 + uSun * .01, 1.)).xyz * .5 + .5; if (c.x < .002 || c.y < .002 || c.x > .998 || c.y > .998 || c.z > 1.) return 1.; float s = 0.; for (int i = 0; i < 4; i++) s += step(c.z - .0012, texture(uSh, c.xy + TAP[i] * .0011).r); return s * .25; }
float shCast(vec3 p, vec3 n, float sp){ if (uShOn < .5) return 1.; vec4 q = uShM * vec4(p + n * .012 + uSun * .01, 1.); vec3 c = q.xyz * .5 + .5; if (c.x < .002 || c.y < .002 || c.x > .998 || c.y > .998 || c.z > 1.) return 1.; float s = 0.; for (int i = 0; i < 9; i++) { vec2 d = vec2(i % 3 - 1, i / 3 - 1) * sp / 2048.; s += step(c.z - .0012, texture(uSh, c.xy + d).r); } return s / 9.; }
void main(){
#ifdef LEAF
  ivec2 ip = ivec2(gl_FragCoord.xy); vec4 t = texelFetch(uA, ip, 0); if (t.a < .5) discard; float al = 1.; o = vec4(0.);
  for (int go = t.a > .5 ? 1 : 0; go > 0; go--) { float zz = texelFetch(uZ, ip, 0).r * 2. - 1.; vec4 wq = uInv * vec4(gl_FragCoord.xy / vec2(textureSize(uZ, 0)) * 2. - 1., zz, 1.); wp = wq.xyz / wq.w; vd = 2. * uNF.x * uNF.y / (uNF.y + uNF.x - zz * (uNF.y - uNF.x)); wn = texelFetch(uB, ip, 0).xyz * 2. - 1.; vc = vec3(1.);
#else
  vec4 t = hasMap > .5 ? texture(map, uvv) : vec4(1.); float al = t.a;
#endif
#ifndef SOLID
  if (al < alphaTest) discard;
#endif
#ifdef SOLID
  o = vec4(0.); // a loop, not an if: a software renderer skips loops only, so hidden points cost nothing
  for (int go = gl_FragCoord.z <= texelFetch(uZ, ivec2(gl_FragCoord.xy), 0).r + 1e-6 ? 1 : 0; go > 0; go--) {
#endif
  vec3 c = t.rgb; if (recolor > 0.) { float l = dot(c, vec3(.3, .59, .11)) / refL; vec3 k = color * min(l, 1.12); k = mix(k, vec3(1.), clamp(l - 1.12, 0., .8) * .7); c = mix(c * color, k, recolor); } else c *= color; c *= vc;
#ifdef INK
  o = vec4(mix(c * .42, inkC, .5) * mix(uShade, vec3(1.), .5), 1.); o.rgb = mix(o.rgb, uFog, 1. - exp(-max(vd - 3., 0.) * uHaze)); return;
#endif
  vec3 N = normalize(wn), V = normalize(cameraPosition - wp); 
#ifndef LEAF
  if (!gl_FrontFacing) N = -N;
#endif
  float nl, sh = 1.; vec3 rim = vec3(0.);
#ifdef ACTOR
  { // ---- actor ----  kind 1 cloth 2 body skin 3 face 4 hair 5 eye 6 face lines
    vec3 S = normalize(wp - headP); if (kind == 3.) { vec3 R = cross(headU, headF); vec3 q = vec3(dot(S, R), dot(S, headU) * .35 + .12, dot(S, headF)); N = normalize(R * q.x * 1.05 + headU * q.y + headF * (abs(q.z) + .25) + N * .22); } if (kind == 4.) N = normalize(mix(N, S, .55));
    nl = dot(N, uSun); float cs = kind == 5. || kind == 6. ? 1. : shCast(wp + V * .015 * step(2.5, kind) , normalize(wn), 1.3); float e = kind == 3. ? .05 : .035; sh = smoothstep(-e, e, nl - (kind == 3. ? .02 : .08)) * smoothstep(.4, .6, cs);
    if (kind == 3.) sh = max(sh, .28 * smoothstep(-.6, .1, nl)); if (kind >= 5.) sh = kind == 5. ? 1. : .6; vec3 dark = shadeC * mix(uShade, vec3(1.), .42); float deep = kind == 1. || kind == 4. ? smoothstep(-.42, -.5, nl) : 0.; c = mix(c * dark * mix(1., .88, deep), c * uLit, sh);
    if (kind == 4.) { float y = dot(S, headU), a = y - .52 + dot(normalize(V - headU * dot(V, headU)), S) * -.12, z = n2(vec2(uvv.x * 90., 1.)) * .06; float band = smoothstep(.035, .028, abs(a + z - .03) - .012 - z * .5); c += band * (.16 + .2 * sh) * (c + .25) * uLit; }
    if (kind == 2. || kind == 3.) { c = mix(c, c * vec3(1.04, .90, .88), smoothstep(.5, .0, abs(nl)) * .25 * sh); }
    float fr = 1. - max(dot(normalize(wn), V), 0.); vec3 Lv = uSun; float back = clamp(.35 - dot(V, Lv) * .8, 0., 1.); float rk = smoothstep(.60, .68, fr + .22 * dot(normalize(wn), Lv)) * smoothstep(-.25, .15, dot(normalize(wn), Lv)); if (kind < 5.) rim = uRim * rk * uRimK * (.25 + back) * smoothstep(.2, .6, cs * .7 + .3) * (kind == 3. ? .5 : 1.);
    vec3 la = vec3(0.); for (int i = 0; i < 6; i++) { if (lampP[i].w <= 0.) break; vec3 d = lampP[i].xyz - wp; float r = length(d), k = lampP[i].w / (1. + r * r * .6); la += lampC[i] * smoothstep(-.05, .12, dot(N, d / r)) * k; rim += lampC[i] * smoothstep(.62, .7, fr) * step(0., dot(normalize(wn), d / r)) * min(k, .8) * .5; }
    c += c * la * .38 / (.38 + max(la.r, max(la.g, la.b))) ; c += rim * (.35 + .65 * c); o = vec4(c, al * opacity); }
#else
  { // ---- set: soft-edged, with brush variation; the brush filter does the rest ----
#ifdef CARD
    N = normalize(mix(N, normalize(wn), .9));
#endif
    nl = dot(N, uSun); sh = smoothstep(-soft, soft, nl - .06); if (sh > 0.) sh *= shSet(wp, normalize(wn)); if (brush > 0.) { vec2 q = abs(N.y) > .6 ? wp.xz : abs(N.x) > .6 ? wp.zy : wp.xy; float b = fbm(q * brush * 1.3) * .6 + n2(q * vec2(9., 23.) * brush) * .4; c *= 1. + (b - .5) * .28 * bk * step(.001, brush); c = mix(c, c * vec3(.94, 1.0, 1.08), (n2(q * brush * .4 + 7.) - .5) * bk * step(.001, brush)); }
    if (glow > .5 && glow < 1. && uLamps <= 0.) c = mix(vec3(.50, .64, .82), uFog, .3 + .4 * smoothstep(.2, .8, fract(wp.y * .23 + (wp.x + wp.z) * .11))); // window glass by day
    float up = N.y * .5 + .5; vec3 amb = uAmb * (.72 + .42 * up); c = mix(c * amb * mix(vec3(1.), shadeC, .5), c * uLit, sh); if (uWet > .5 && N.y > .8 && glow == 0.) { vec3 R = reflect(-V, N); c = mix(c * .72, mix(uFog, uLit, .4), .25 + .5 * pow(1. - max(dot(V, N), 0.), 3.) * (.6 + .4 * n2(wp.xz * 1.7))); }
    for (int i = 0; i < 6; i++) { if (lampP[i].w <= 0.) break; vec3 d = lampP[i].xyz - wp; float r = length(d); c += (c * .8 + .05) * lampC[i] * (.35 + .65 * max(dot(N, d / r), 0.)) * lampP[i].w * 1.6 / (1. + r * r * .5); }
    if (glow > 0.) c = mix(c, t.rgb * color * vc * (1. + glow * .6), glow > 1. ? 1. : uLamps); o = vec4(c, al * opacity); }
#endif
  float f = 1. - exp(-max(vd - (kind > .5 ? 6. : 2.), 0.) * uHaze); o.rgb = mix(o.rgb, uFog, f * .92); o.rgb = mix(o.rgb, vec3(1.), uFlash);
#if defined(SOLID) || defined(LEAF)
  }
#endif
}`;
export function createStage({ width, height, ss = 2, hdr = false }) {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, width / height, .08, 900), W = Math.round(width * ss), H = Math.round(height * ss), HF = THREE.HalfFloatType, rt = (w, h, x = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, ...x });
  const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType), rZ = rt(W, H, { depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType), count: 2, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), rBG = rt(W, H, { depthBuffer: true, depthTexture: depth }), rS = rt(W, H, { depthBuffer: true, depthTexture: depth }), rP = rt(W, H), rSh = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const chain = []; for (let w = W >> 1, h = H >> 1, i = 0; i < 7 && w > 8 && h > 8; i++, w >>= 1, h >>= 1) chain.push([rt(w, h), rt(w, h)]); const rR = rt(W >> 2, H >> 2), rO = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, type: hdr ? THREE.FloatType : THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const raw = (f, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'in vec3 position; in vec2 uv; out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: HEAD + f });
  const mDown = raw('uniform sampler2D A; uniform vec2 px; uniform float cut; void main(){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) s += texture(A, u + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb; s *= .25; if (cut > 0.) { s = pow(max(s, 0.), vec3(2.2)); s *= smoothstep(cut, 1.02, max(s.r, max(s.g, s.b))); } o = vec4(s, 1.); }', { A: U(null), px: U(new THREE.Vector2()), cut: U(0) });
  const mUp = raw('uniform sampler2D A, B; uniform vec2 px; void main(){ vec3 s = texture(A, u).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; s += texture(A, u + d * px).rgb + texture(A, u + (i < 2 ? vec2(d.x, 0.) : vec2(0., d.x)) * px).rgb * 2.; } o = vec4(texture(B, u).rgb + s / 16. * .9, 1.); }', { A: U(null), B: U(null), px: U(new THREE.Vector2()) });
  const mRay = raw('uniform sampler2D A; uniform vec2 at; void main(){ vec3 s = vec3(0.); vec2 d = (at - u) / 40.; float k = 1.; for (int i = 0; i < 40; i++) { s += texture(A, u + d * float(i)).rgb * k; k *= .965; } o = vec4(s / 40., 1.); }', { A: U(null), at: U(new THREE.Vector2()) });
  const mOut = raw(`uniform sampler2D C, B, R, T; uniform float bloom, beams, sat, con, vig, fade, hdr, seed; uniform vec3 beamC; vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); } vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); } float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 c = max(texture(C, u).rgb, 0.); float y = dot(c, vec3(.3, .59, .11)); c = mix(vec3(y), c, sat + (sat - 1.) * (1. - max(c.r, max(c.g, c.b)) + min(c.r, min(c.g, c.b)))); c = (c - .5) * con + .5; c = lin(max(c, 0.)); vec3 g = texture(B, u).rgb * bloom + texture(R, u).rgb * beamC * beams; c = hdr > .5 ? c + g : 1. - (1. - min(c, 1.)) * exp(-g);
      vec2 q = u - .5; c *= fade * (1. - vig * dot(q, q)); vec4 t = texture(T, u);
      if (hdr > .5) { float m = max(c.r, max(c.g, c.b)); c *= 1. + 1.6 * smoothstep(.72, 1.05, m); vec3 tc = t.a > 0. ? lin(t.rgb / t.a) : vec3(0.); c = mix(c, tc, t.a); c = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0114, .8956) * c * .203; c = clamp(c / (1. + max(max(c.r, max(c.g, c.b)) - .6, 0.) * .9), 0., 1.); float Y = max(dot(c, vec3(.2627, .6780, .0593)), 1e-6); c *= pow(Y, -1. / 6.); c = mix(sqrt(3. * c), .17883277 * log(max(12. * c - .28466892, 1e-6)) + .55991073, step(1. / 12., c)); o = vec4(c, 1.); }
      else { c = enc(clamp(c, 0., 1.)); c = c * (1. - t.a) + t.rgb; o = vec4(c + (h(gl_FragCoord.xy + seed) - .5) / 255., 1.); } }`, { C: U(rS.texture), B: U(chain[0][1].texture), R: U(rR.texture), T: U(null), bloom: U(.12), beams: U(0), beamC: U(new THREE.Color('#fff3d0')), sat: U(1.04), con: U(1.02), vig: U(.12), fade: U(1), hdr: U(hdr ? 1 : 0), seed: U(0) });

  // Brush filter: every pixel takes the colour of its calmest neighbour area, which leaves paint strokes and clean edges. Then lens blur by distance.
  const mBrush = raw(`uniform sampler2D A, D; uniform vec2 px, nf; uniform float r, focus, blur, far; float dz(vec2 q){ float z = texture(D, q).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }
    void main(){ float z = dz(u), coc = blur * abs(1. / focus - 1. / z) * focus; coc = min(coc, 26.); for (int go = coc > 1.5 ? 1 : 0; go > 0; go--) { vec3 s = vec3(0.); float w = 0.; for (int i = 0; i < 40; i++) { float a = float(i) * 2.39996, k = sqrt((float(i) + .5) / 40.); vec2 q = u + vec2(cos(a), sin(a)) * k * coc * px; float zq = dz(q), cq = min(blur * abs(1. / focus - 1. / zq) * focus, 26.), g = zq < z - .3 ? smoothstep(k * coc - 2., k * coc, cq) : 1.; vec3 c = texture(A, q).rgb; g *= 1. + 2. * smoothstep(.8, 1.1, max(c.r, c.g)); s += c * g; w += g; } o = vec4(s / w, 1.); }
      for (int go = coc > 1.5 ? 0 : 1; go > 0; go--) { vec3 best = texture(A, u).rgb; for (int g2 = r > .3 ? 1 : 0; g2 > 0; g2--) { float m = 1e9, R = r * clamp(14. / z, .55, 1.25); vec3 acc = vec3(0.); float W = 0.; for (int k = 0; k < 6; k++) { float a0 = float(k) * 1.0472 + .3; vec3 s = vec3(0.), s2 = vec3(0.); for (int i = 0; i < 7; i++) { float a = a0 + (float(i % 3) - 1.) * .42, d = (float(i) + .6) / 7. * R; vec3 c = texture(A, u + vec2(cos(a), sin(a)) * d * px).rgb; s += c; s2 += c * c; } s /= 7.; s2 = abs(s2 / 7. - s * s); float v = s2.r + s2.g + s2.b, w = 1. / (1e-5 + pow(v * 900., 3.)); acc += s * w; W += w; } best = acc / W; } o = vec4(best, 1.); } }`, { A: U(rBG.texture), D: U(depth), px: U(new THREE.Vector2(1 / W, 1 / H)), nf: U(new THREE.Vector2(.08, 900)), r: U(3), focus: U(5), blur: U(0), far: U(0) });
  const mCopy = raw('uniform sampler2D A; void main(){ o = texture(A, u); }', { A: U(rO.texture) }), draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  const nz = new Uint8Array(65536); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const fr = v => v - Math.floor(v); let a = fr(x * .1031), b = fr(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; nz[y * 256 + x] = fr((a + b) * c) * 255; }
  const uNz = new THREE.DataTexture(nz, 256, 256, THREE.RedFormat); uNz.wrapS = uNz.wrapT = THREE.RepeatWrapping; uNz.minFilter = uNz.magFilter = THREE.LinearFilter; uNz.unpackAlignment = 1; uNz.needsUpdate = true;
  const G = { uNz: U(uNz), uZ: U(null), uTime: U(0), uPass: U(0), uSh: U(rSh.texture), uShM: U(new THREE.Matrix4()), uShOn: U(1), uSun: U(new THREE.Vector3()), uLit: U(col('#fff')), uShade: U(col('#fff')), uAmb: U(col('#fff')), uRim: U(col('#fff')), uRimK: U(.5), uFog: U(col('#fff')), uHaze: U(.01), uLamps: U(0), uWet: U(0), uFlash: U(0), uRes: U(new THREE.Vector2(W, H)), uH: U(H), uInk: U(1.7), gust: U(new THREE.Vector4(1, .35, 1.1, 0)), lampP: U(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))), lampC: U(Array.from({ length: 6 }, () => col('#ffb35c'))) };
  // kind 0 = set. For sets: brush = size of colour variation (0 off), soft = softness of the shadow edge, wind = bending in metres, glow: 0-1 lights up when lamps are on, over 1 always
  function material({ map = null, color = '#ffffff', shade = '#ffffff', kind = 0, alphaTest = 0, opacity = 1, transparent = false, side = THREE.FrontSide, recolor = 0, refL = .6, wind = 0, glow = 0, brush = 1, strokes = 1, soft = .16, ink = false, inkC = '#3a1f2c', card = false, vertexColors = false, depthWrite = true, head = null } = {}) {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: ink ? THREE.BackSide : side, transparent, depthWrite, defines: { ...(kind > .5 ? { ACTOR: 1 } : {}), ...(map && alphaTest ? { CUT: 1 } : {}), ...(ink ? { INK: 1 } : {}), ...(card ? { CARD: 1 } : {}), ...(vertexColors ? { TINTED: 1 } : {}), ...(kind < .5 && !transparent && depthWrite ? { SOLID: 1 } : {}) },
      uniforms: { ...G, map: U(map), hasMap: U(map ? 1 : 0), color: U(col(color)), shadeC: U(col(shade)), kind: U(kind), alphaTest: U(alphaTest), opacity: U(opacity), recolor: U(recolor), refL: U(refL), wind: U(wind), glow: U(glow), brush: U(brush), soft: U(soft), inkC: U(col(inkC)), headP: head?.p || U(new THREE.Vector3()), headF: head?.f || U(new THREE.Vector3(0, 0, 1)), headU: head?.u || U(new THREE.Vector3(0, 1, 0)), uEye: U(new THREE.Vector3()), tintC: U(col('#fff')), bk: U(strokes) } }); if (m.defines.SOLID && map && alphaTest) m.depthFunc = THREE.EqualDepth;
    const { INK, SOLID, ...df } = m.defines; m.userData.z = ink || transparent && !alphaTest ? null : new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FDEPTH, side: m.side, defines: df, uniforms: m.uniforms }); return m; }
  // cheap materials for the shadow map and for the depth pass, so only visible points get painted
  const swap = (layer, on) => scene.traverseVisible(o => { if (o.isMesh && o.layers.mask & layer && o.material.userData.z !== undefined) { if (on) { o.userData.m = o.material; if (o.material.userData.z) o.material = o.material.userData.z; } } else if (!on && o.isMesh && o.userData.m) { o.material = o.userData.m; } if (!on && o.userData.m) { o.material = o.userData.m; o.userData.m = null; } });
  let T = TIMES.day; const time = (name, over = {}) => { T = { ...(typeof name === 'string' ? TIMES[name] : name), ...over }; const s = new THREE.Vector3(...T.sun).normalize(); G.uSun.value.copy(s); for (const [k, v] of [['uLit', 'lit'], ['uShade', 'shade'], ['uAmb', 'amb'], ['uRim', 'rim'], ['uFog', 'fog']]) G[k].value.copy(col(T[v])); G.uRimK.value = T.rimK; G.uHaze.value = T.haze; G.uLamps.value = T.lamps || 0; G.uWet.value = T.wet || 0; return T; };
  const lamps = list => { for (let i = 0; i < 6; i++) { const l = list[i]; G.lampP.value[i].set(...(l ? [...l.at, l.k ?? 1] : [0, 0, 0, 0])); if (l) G.lampC.value[i].copy(col(l.color || '#ffb35c')); } };
  const shCam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200), SM = new THREE.Matrix4(), v3 = new THREE.Vector3(); time('day');
  let mLeaf = null; const leaves = () => { if (!mLeaf) { const m = material({ brush: 0, soft: .22 }); mLeaf = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, defines: { LEAF: 1 }, uniforms: { ...m.uniforms, uA: U(rZ.textures[0]), uB: U(rZ.textures[1]), uInv: U(new THREE.Matrix4()), uNF: U(new THREE.Vector2()) }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG }); }
    mLeaf.uniforms.uInv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); mLeaf.uniforms.uNF.value.set(camera.near, camera.far); draw(mLeaf, rBG); };
  function aim(cam) { camera.fov = cam.fov || 30; camera.position.set(...cam.pos); camera.up.set(Math.sin(cam.roll || 0), Math.cos(cam.roll || 0), 0); camera.lookAt(...cam.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  function render(cam, overlay, t) { G.uTime.value = t; aim(cam); G.uFlash.value = cam.flash || 0; scene.updateMatrixWorld();
    const R = cam.shadow ?? 9, sun = G.uSun.value, f = v3.set(...cam.look); { const k = 2 * R / 2048; f.set(Math.round(f.x / k) * k, Math.round(f.y / k) * k, Math.round(f.z / k) * k); } shCam.left = -R; shCam.right = R; shCam.top = R; shCam.bottom = -R; shCam.near = .1; shCam.far = 90; shCam.position.copy(f).addScaledVector(sun, 45); shCam.lookAt(f); shCam.updateProjectionMatrix(); shCam.updateMatrixWorld(); G.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
    shCam.layers.set(L.SET); shCam.layers.enable(L.ACTOR); G.uPass.value = 1; G.uShOn.value = 0; const sh = G.uSh.value; G.uSh.value = null; renderer.setRenderTarget(rSh); renderer.setClearColor('#ffffff', 1); renderer.clear(); swap(1 << L.SET | 1 << L.ACTOR, true); renderer.render(scene, shCam); swap(0, false); G.uPass.value = 0; G.uShOn.value = 1; G.uSh.value = rSh.texture;
    { const gl = renderer.getContext(), P = renderer.properties; G.uZ.value = null; renderer.setRenderTarget(rZ); renderer.setClearColor(0, 0); renderer.clear(); camera.layers.set(L.SET); G.uPass.value = 2; swap(1 << L.SET, true); renderer.render(scene, camera); swap(0, false); G.uPass.value = 0; G.uZ.value = rZ.depthTexture;
      renderer.setRenderTarget(rBG); renderer.setClearColor(col(T.fog), 1); renderer.clear(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(rZ).__webglFramebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(rBG).__webglFramebuffer); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.setRenderTarget(rBG); camera.layers.set(L.SKY); renderer.render(scene, camera); camera.layers.set(L.SET); const hid = []; scene.traverseVisible(o => { if (o.isMesh && o.layers.mask & 1 << L.SET && o.material.defines?.CARD) { hid.push(o); o.layers.disable(L.SET); } }); if (hid.length) leaves(); renderer.render(scene, camera); hid.forEach(o => o.layers.enable(L.SET)); } // depth first, then paint only what is visible
    const q0 = mBrush.uniforms; q0.r.value = (cam.brush ?? 3.2) * H / 1920; q0.focus.value = cam.focus || v3.set(...cam.look).distanceTo(camera.position); q0.blur.value = (cam.blur ?? 5) * H / 1920; draw(mBrush, rP); mCopy.uniforms.A.value = rP.texture; mCopy.depthTest = false; renderer.setRenderTarget(rS); draw(mCopy, rS); mCopy.uniforms.A.value = rO.texture;
    camera.layers.set(L.ACTOR); camera.layers.enable(L.INK); renderer.setRenderTarget(rS); renderer.render(scene, camera); camera.layers.set(L.FX); renderer.render(scene, camera);
    chain.forEach(([d], i) => { const f = i ? chain[i - 1][0] : rS; mDown.uniforms.A.value = f.texture; mDown.uniforms.px.value.set(1 / f.width, 1 / f.height); mDown.uniforms.cut.value = i ? 0 : (cam.cut ?? .66); draw(mDown, d); });
    for (let i = chain.length - 2; i >= 0; i--) { const lo = i === chain.length - 2 ? chain[i + 1][0] : chain[i + 1][1]; mUp.uniforms.A.value = lo.texture; mUp.uniforms.B.value = chain[i][0].texture; mUp.uniforms.px.value.set(1 / lo.width, 1 / lo.height); draw(mUp, chain[i][1]); }
    const q = mOut.uniforms, sp = v3.copy(camera.position).addScaledVector(sun, 500).project(camera), vis = sp.z < 1 ? 1 : 0; q.beams.value = (cam.beams ?? T.beams) * (vis || .0) * clamp(1.6 - Math.hypot(sp.x, sp.y) * .5); if (q.beams.value > .001) { mRay.uniforms.A.value = chain[1][0].texture; mRay.uniforms.at.value.set(sp.x * .5 + .5, sp.y * .5 + .5); draw(mRay, rR); }
    q.beamC.value.copy(col(T.rim)); q.bloom.value = cam.bloom ?? T.bloom; q.sat.value = cam.sat ?? T.sat; q.con.value = cam.con ?? 1.03; q.vig.value = cam.vig ?? .16; q.fade.value = cam.fade ?? 1; q.T.value = overlay; q.seed.value = Math.floor(t * 24) % 91; draw(mOut, rO); if (!hdr) draw(mCopy, null); }
  const n = width * height * 4, b = new Uint8Array(hdr ? 0 : n), f = new Float32Array(hdr ? n : 0), w = new Uint16Array(hdr ? width * height * 3 : 0), read = () => { if (!hdr) { renderer.readRenderTargetPixels(rO, 0, 0, width, height, b); return b; } renderer.readRenderTargetPixels(rO, 0, 0, width, height, f); for (let i = 0, j = 0; i < n; i += 4) for (let k = 0; k < 3; k++) w[j++] = clamp(f[i + k]) * 65535; return new Uint8Array(w.buffer); };
  return { scene, camera, renderer, canvas, material, time, lamps, G, aim, get T() { return T; }, render, read, width, height, W, H };
}
export { THREE };
