// 매너티 3D — 사용자가 다른 세션(Gemini 4 Neon → 나노 바나나 기준 그림 → Tripo h3.1)으로 만든 모델(source/tripo-manatee.glb)을 게임 형식으로 굽는다
// 2026-11-27 [사용자: "넣어도 괜찮아 허락 받았어 기준이미지도 넣고 매너티 움직임 구현해서 반영해줘"] — 기준 그림 reference/reference.png, 만든 과정 source/NOTES.md
// 원본: 삼각형 15만 · 꼭짓점 색(COLOR_0 — Tripo 텍스처를 옮긴 것) · UV · 뼈 없음 · 머리 -Z · 꼬리 주걱이 몸 축보다 아래로 처져 있다.
// 하는 일(모양은 원본을 따른다 — 고친 곳만 적는다):
//   ① 돌려서 +X 머리 · +Y 위(게임 규칙)
//   ② 꼬리를 편다 — 주걱이 몸 축보다 길이의 15%쯤 아래로 처져 쉴 때도 늘 꼬리를 내리친 모습이었다(뼈가 위아래로 흔든다)
//   ③ 삼각형을 약 7000개로 줄인다(meshoptimizer) — 게임 한 마리 8000개 이하
//   ④ 부위를 나눈다(몸 왼 · 오른 반쪽, 꼬리 주걱 위 · 아래, 가슴지느러미 양쪽 위 · 아래) — 부위마다 텍스처 칸을 따로 받아 겹치지 않게 칠한다
//   ⑤ 색: 원본 꼭짓점 색(녹조 얼룩 · 긁힌 자국 · 눈 · 콧구멍)을 가까운 고해상도 점에서 가져와 회갈색 살갗 위에 얹고, 오목한 곳(주름 · 입술 패드)을 어둡게
//   색: 다 큰 개체 회갈색 · 녹조 얼룩, 어린 개체 회색 · 얼룩 적게, 새끼는 짙은 회색 · 매끈(얼룩 거의 없음) · 통통
// 2026-12-29 어깨가 찢어져 보이던 것 — 지느러미 / 몸을 가른 금에서 뼈 가중치가 0 → .4 로 튀었다. 금에서 잰 표면 거리로 서서히 올리고 이웃끼리 고르게 편다(finK).
// 2026-12-29 살갗 — 꼭짓점 색 대신 기준 그림을 자리에 맞춰 입힌다(manatee-skin.mjs). 모양 · 뼈 · 삼각형 수는 그대로.
// node design/aqua3d-review/manatee/manatee-build.mjs [key...] [--debug] [--out 폴더]
import {readFileSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {MeshoptSimplifier} from 'meshoptimizer';
import {manateeSkin, EYE} from './manatee-skin.mjs';
import {Model, bake, spineWeight, clamp, smooth, mix, fbm, norm, add, cross} from '../polar/kit.mjs';

const STAGES = {
  manatee: {skin: [132, 125, 116], belly: [150, 145, 137], keep: 1, det: 1, eye: .0105, fat: 1},
  juv_manatee: {skin: [122, 120, 116], belly: [138, 135, 130], keep: .3, det: .9, eye: .012, fat: 1.03},
  fry_manatee: {skin: [98, 100, 104], belly: [118, 119, 122], keep: .06, det: .7, eye: .0135, fat: 1.08},
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ── ① 원본 읽기 · 돌리기(-Z 머리 → +X) · 꼭짓점 합치기 ──
function load() {
  const f = readFileSync(new URL('./source/tripo-manatee.glb', import.meta.url)), jl = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + jl)), bin = f.subarray(20 + jl + 8);
  const acc = (i) => { const a = j.accessors[i], bv = j.bufferViews[a.bufferView], C = {5126: Float32Array, 5125: Uint32Array, 5121: Uint8Array}[a.componentType], n = {VEC3: 3, VEC4: 4, SCALAR: 1}[a.type], o = bin.byteOffset + bv.byteOffset + (a.byteOffset || 0); return new C(bin.buffer.slice(o, o + a.count * n * C.BYTES_PER_ELEMENT)); };
  const pr = j.meshes[0].primitives[0], P0 = acc(pr.attributes.POSITION), C0 = acc(pr.attributes.COLOR_0), I0 = acc(pr.indices);
  const map = new Map(), rep = new Int32Array(P0.length / 3), P = [], C = [];
  for (let i = 0; i < P0.length / 3; i++) {
    const v = [-P0[i * 3 + 2], P0[i * 3 + 1], P0[i * 3]], key = v.map((c) => Math.round(c * 1e5)).join();
    if (!map.has(key)) { map.set(key, P.length); P.push(v); C.push([C0[i * 4], C0[i * 4 + 1], C0[i * 4 + 2]]); } rep[i] = map.get(key);
  }
  const I = []; for (let t = 0; t < I0.length; t += 3) { const a = rep[I0[t]], b = rep[I0[t + 1]], c = rep[I0[t + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  return {P, I, C};
}

// 몸 높이 단면 — 가슴지느러미 구간은 양옆 깨끗한 칸으로 잇는다
const PECT = [.16, .315], TAIL = -.34;
function profile(P) {
  const B = 60, x0 = -.5, x1 = .5, top = new Array(B).fill(-9), bot = new Array(B).fill(9), wid = new Array(B).fill(0);
  for (const v of P) { const b = Math.max(0, Math.min(B - 1, Math.floor((v[0] - x0) / (x1 - x0) * B))); top[b] = Math.max(top[b], v[1]); bot[b] = Math.min(bot[b], v[1]); wid[b] = Math.max(wid[b], Math.abs(v[2])); }
  const xc = (b) => x0 + (b + .5) / B * (x1 - x0);
  const patch = (arr, lo, hi) => { let a = -1, c = -1; for (let b = 0; b < B; b++) { if (xc(b) < lo) a = b; if (xc(b) > hi && c < 0) c = b; } for (let b = a + 1; b < c; b++) arr[b] = arr[a] + (arr[c] - arr[a]) * (b - a) / (c - a); };
  patch(bot, ...PECT); patch(wid, ...PECT);
  const at = (arr) => (x) => { const f = clamp((x - x0) / (x1 - x0) * B - .5, 0, B - 1), b = Math.min(B - 2, Math.floor(f)), t = f - b; return arr[b] + (arr[b + 1] - arr[b]) * t; };
  return {top: at(top), bot: at(bot), wid: at(wid), cy: (x) => (at(top)(x) + at(bot)(x)) / 2, hh: (x) => (at(top)(x) - at(bot)(x)) / 2};
}

// ② 꼬리 펴기 — x 만의 함수로 y 를 옮긴다(주걱 단면 · 두께는 그대로)
function straighten(P) {
  const pr = profile(P), ref = pr.cy(-.18), slope = .1;
  const sh = new Map(), shift = (x) => (ref + (x + .18) * slope - pr.cy(x)) * .8 * smooth(-.18, -.3, x);
  for (const v of P) { const k = Math.round(v[0] * 1e4); if (!sh.has(k)) sh.set(k, shift(v[0])); v[1] += sh.get(k); }
}

// 고해상도 이웃 · 오목함 · 꼭짓점 색 찾기(격자)
function hiRes(P, I, C) {
  const n = P.length, nb = Array.from({length: n}, () => new Set()), N = P.map(() => [0, 0, 0]);
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]], fn = cross(add(P[b], P[a], -1), add(P[c], P[a], -1));
    for (const k of [a, b, c]) N[k] = add(N[k], fn);
    nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b);
  }
  const Nn = N.map(norm); let cav = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = [0, 0, 0], e = 0; for (const j of nb[i]) { m = add(m, P[j], 1 / nb[i].size); e += Math.hypot(...add(P[j], P[i], -1)) / nb[i].size; } cav[i] = dot(Nn[i], add(m, P[i], -1)) / (e || 1); }
  for (let it = 0; it < 2; it++) { const c2 = new Float32Array(n); for (let i = 0; i < n; i++) { let s = cav[i]; for (const j of nb[i]) s += cav[j]; c2[i] = s / (nb[i].size + 1); } cav = c2; }
  const G = .008, grid = new Map(), gk = (x, y, z) => x + ',' + y + ',' + z;
  P.forEach((v, i) => { const k = gk(...v.map((c) => Math.floor(c / G))); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); });
  const near = (p) => { const c = p.map((v) => Math.floor(v / G)); let best = -1, bd = 1e9; for (let r = 1; r <= 3 && best < 0; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) { const l = grid.get(gk(c[0] + dx, c[1] + dy, c[2] + dz)); if (l) for (const i of l) { const d = (P[i][0] - p[0]) ** 2 + (P[i][1] - p[1]) ** 2 + (P[i][2] - p[2]) ** 2; if (d < bd) { bd = d; best = i; } } } return best; };
  return (p) => { const i = near(p); return i < 0 ? {cav: 0, col: [128, 128, 128]} : {cav: cav[i], col: C[i], n: Nn[i]}; };
}

function build(key) {
  const st = STAGES[key], {P: HP, I: HI, C: HC} = load();
  straighten(HP);
  const pr0 = profile(HP);
  if (st.fat !== 1) for (const v of HP) { const cy = pr0.cy(v[0]), k = 1 + (st.fat - 1) * smooth(-.36, -.2, v[0]) * smooth(.47, .3, v[0]); v[1] = cy + (v[1] - cy) * k; v[2] *= k; }
  const pr = profile(HP), look = hiRes(HP, HI, HC);
  // ③ 줄이기
  const flat = new Float32Array(HP.flat()), [ix] = MeshoptSimplifier.simplify(new Uint32Array(HI), flat, 3, 7000 * 3, .02, ['Regularize']);
  const used = new Map(), P = [], I = []; for (const i of ix) { if (!used.has(i)) { used.set(i, P.length); P.push(HP[i].slice()); } I.push(used.get(i)); }
  // 줄이면서 뒤집힌 면 — 원본의 가장 가까운 겉면 방향과 어긋난 삼각형의 꼭짓점을 이웃 가운데로 당겨 편다(겨드랑이에 검은 가시로 보이던 것)
  { const ng = P.map(() => new Set()); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { ng[I[t + a]].add(I[t + b]); ng[I[t + b]].add(I[t + a]); }
    for (let it = 0; it < 40; it++) { const bad = new Set(); for (let t = 0; t < I.length; t += 3) { const [a, b, d] = [P[I[t]], P[I[t + 1]], P[I[t + 2]]]; if ((a[1] + b[1] + d[1]) / 3 < pr.bot((a[0] + b[0] + d[0]) / 3) - .03) continue; /* 얇은 지느러미 날은 앞뒤 겉면이 붙어 있어 헛짚는다 — 날 끝이 뜯겼다 */ const n = norm(cross(add(b, a, -1), add(d, a, -1))), h = look(a.map((v, k) => (v + b[k] + d[k]) / 3)); if (h.n && dot(n, h.n) < .35) for (let k = 0; k < 3; k++) bad.add(I[t + k]); } if (!bad.size) break; for (const i of bad) { const c = [...ng[i]].reduce((s, j) => add(s, P[j], 1 / ng[i].size), [0, 0, 0]); P[i] = P[i].map((v, k) => v * .55 + c[k] * .45); } } }
  // ④ 꼭짓점 분류 — 가슴지느러미(구간 안 · 몸 아래 선보다 아래이거나 몸 폭 밖) · 꼬리 주걱(TAIL 뒤)
  const kind = P.map((v) => {
    if (v[0] > PECT[0] && v[0] < PECT[1] && v[1] < pr.cy(v[0]) - .03 && Math.abs(v[2]) > .03 && (v[1] < pr.bot(v[0]) - .004 || Math.abs(v[2]) > pr.wid(v[0]) + .004)) return v[2] > 0 ? 'pectL' : 'pectR';
    if (v[0] < TAIL) return 'tail';
    return 'body';
  });
  const fins = {}, finAxis = {};
  for (const [side, sd] of [['L', 1], ['R', -1]]) {
    const ids = P.map((_, i) => i).filter((i) => kind[i] === 'pect' + side), ys = ids.map((i) => P[i][1]).sort((a, b) => b - a), yr = ys[Math.floor(ys.length * .12)];
    const rootIds = ids.filter((i) => P[i][1] >= yr), root = rootIds.reduce((s, i) => add(s, P[i], 1 / rootIds.length), [0, 0, 0]);
    let tip = root, td = 0; for (const i of ids) { const d = Math.hypot(...add(P[i], root, -1)); if (d > td) { td = d; tip = P[i]; } }
    const D = norm(add(tip, root, -1)); let W = [1, 0, 0]; W = norm(add(W, D, -dot(W, D))); let Nf = norm(cross(D, W)); if (dot(Nf, [0, 0, sd]) < 0) Nf = Nf.map((v) => -v);
    fins[side] = {root, tip}; finAxis[side] = {root, D, W, Nf, L: td, sd};
  }
  const finS = (p, side) => { const a = finAxis[side]; return clamp(dot(add(p, a.root, -1), a.D) / a.L); };
  // 뼈 가중치 — 꼭짓점마다 한 번(칸이 갈려도 같은 값 → 지느러미 뿌리가 벌어지지 않는다)
  const nb = P.map(() => new Set()); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nb[I[t + a]].add(I[t + b]); nb[I[t + b]].add(I[t + a]); }
  const finK = {};
  for (const side of ['L', 'R']) {
    // 몸에서 지느러미 쪽으로 표면을 따라 잰 거리 → 0(어깨 금) ~ 1(지느러미 길이의 36%)
    const mine = kind.map((k) => k === 'pect' + side), d = P.map((_, i) => mine[i] ? 9 : 0), q = P.map((_, i) => i).filter((i) => !mine[i] && [...nb[i]].some((j) => mine[j]));
    while (q.length) { const i = q.shift(); for (const j of nb[i]) if (mine[j]) { const e = d[i] + Math.hypot(...add(P[i], P[j], -1)); if (e < d[j] - 1e-6) { d[j] = e; q.push(j); } } }
    let k = d.map((v, i) => mine[i] ? smooth(0, .36 * finAxis[side].L, v) : 0); const near = P.map((v) => v[2] * finAxis[side].sd > .02 && v[0] > PECT[0] - .06 && v[0] < PECT[1] + .06);
    for (let it = 0; it < 14; it++) k = k.map((v, i) => near[i] || mine[i] ? v * .4 + .6 * [...nb[i]].reduce((s2, j) => s2 + k[j], 0) / nb[i].size : v); finK[side] = k;
  }
  const vw = (i, g) => {
    const base = spineWeight(g[0]), side = P[i][2] > 0 ? 'L' : 'R', k = finK[side][i]; if (k < .004) return base;
    const s = finS(P[i], side), root = side === 'L' ? 6 : 8;
    return [...base.map(([b, w]) => [b, w * (1 - k)]), [root, k * (1 - s)], [root + 1, k * s]];
  };

  // ── ⑤ 칠하기 — 기준 그림을 자리에 맞춰 입힌다(manatee-skin.mjs) ──
  const TB = 40, tailW = new Array(TB).fill(.01); for (const v of HP) if (v[0] < TAIL + .08) { const b = clamp(Math.floor((v[0] + .5) / .24 * TB), 0, TB - 1); tailW[b] = Math.max(tailW[b], Math.abs(v[2])); }
  const armW = {}; for (const side of ['L', 'R']) { const a = finAxis[side], lo = new Array(12).fill(9), hi = new Array(12).fill(-9); P.forEach((v, i) => { if (kind[i] !== 'pect' + side) return; const b = Math.min(11, Math.floor(finS(v, side) * 12)), w = dot(add(v, a.root, -1), a.W); lo[b] = Math.min(lo[b], w); hi[b] = Math.max(hi[b], w); }); armW[side] = [lo, hi]; }
  let ez = 0, ed = 9; for (const v of HP) { const d = Math.hypot(v[0] - EYE[0], v[1] - EYE[1]); if (v[2] > 0 && d < ed) { ed = d; ez = v[2]; } } const eye = [EYE[0], EYE[1], ez];
  const paint = (name) => (p, n) => {
    const {cav} = look(p), x = p[0], v = clamp((p[1] - pr.cy(x)) / Math.max(.01, pr.hh(x)), -1, 1), z = clamp(p[2] / Math.max(.01, pr.wid(x)), -1, 1);
    let s; if (name.startsWith('pect')) { const sd = name[4], a = finAxis[sd], u = finS(p, sd), f = clamp(u * 12 - .5, 0, 10.999), i = Math.floor(f), t = f - i, [lo, hi] = armW[sd], l = lo[i] + (lo[i + 1] - lo[i]) * t, h = hi[i] + (hi[i + 1] - hi[i]) * t; s = skin.arm(u, clamp((dot(add(p, a.root, -1), a.W) - (l + h) / 2) / Math.max(.004, (h - l) / 2), -1, 1)); const B = skin.body(x, v, z, n), k = smooth(0, .03, Math.max(pr.bot(x) - p[1], Math.abs(p[2]) - pr.wid(x)) - .004) /* 몸 밖으로 나온 만큼 — 몸 칸과 만나는 금에서 색이 같아진다 */; s = {c: mix(B.c, s.c, k), d: B.d + (s.d - B.d) * k}; if (name.endsWith('d')) s.c = s.c.map((q) => q * .9); }
    else { s = skin.body(x, v, z, n); const k = smooth(-.27, -.345, x); if (k > 0) { const T = skin.tail((-.27 - x) / .23, clamp(p[2] / tailW[clamp(Math.floor((x + .5) / .24 * TB), 0, TB - 1)], -1, 1)); s = {c: mix(s.c, T.c, k), d: s.d + (T.d - s.d) * k}; } }
    // 다 큰 것은 그림 색 그대로, 어린 것 · 새끼는 짚어 둔 빛깔에 결만(이끼 · 흉터는 나이가 들며 는다)
    const base = mix(st.belly, st.skin, smooth(-.75, -.1, v)).map((q) => q * (1 + (clamp(s.d, .72, 1.2) - 1) * st.det)); let c = mix(base, s.c.map((q) => q * 1.04), st.keep);
    c = c.map((q) => q * (1 - .32 * smooth(.05, .24, cav)) * (1 + .04 * smooth(-.03, -.15, cav)));
    if (name.startsWith('body') || name === 'front') c = skin.face(c, p, n, eye, st.eye);
    return c.map((q) => clamp(q, 0, 255));
  };

  // ── 칸 나누기 · 부위 만들기 ──
  const m = new Model();
  const chart = (name, island, tris, uvOf) => {
    const loc = new Map(), part = {name, P: [], ST: [], I: [], island, paint: paint(name), bone: 'tripo', B: [], keepWinding: true, weld: 'tripo', src: []};
    for (const t of tris) for (const i of [I[t], I[t + 1], I[t + 2]]) { if (!loc.has(i)) { loc.set(i, part.P.length); part.P.push(P[i]); part.ST.push(uvOf(P[i])); part.src.push(i); } part.I.push(loc.get(i)); }
    m.parts.push(part); return part;
  };
  const triN = (t) => norm(cross(add(P[I[t + 1]], P[I[t]], -1), add(P[I[t + 2]], P[I[t]], -1)));
  const triKind = (t) => { const ks = [I[t], I[t + 1], I[t + 2]].map((i) => kind[i]); for (const k of ['pectL', 'pectR', 'tail']) if (ks.filter((v) => v === k).length >= 2) return k; return 'body'; };
  const groups = {front: [], bodyL: [], bodyR: [], tailU: [], tailD: [], pectLu: [], pectLd: [], pectRu: [], pectRd: []};
  for (let t = 0; t < I.length; t += 3) {
    const k = triKind(t), n = triN(t), cz = (P[I[t]][2] + P[I[t + 1]][2] + P[I[t + 2]][2]) / 3, cx = (P[I[t]][0] + P[I[t + 1]][0] + P[I[t + 2]][0]) / 3;
    if (k === 'body' && cx > .42 && n[0] > .5) groups.front.push(t); // 주둥이 앞면 — 앞에서 본 칸을 따로(몸 칸에선 오목한 자리가 겹쳐 콧구멍이 두 번 찍혔다, 2026-12-29)
    else if (k === 'body') groups[cz >= 0 ? 'bodyL' : 'bodyR'].push(t);
    else if (k === 'tail') groups[n[1] >= 0 ? 'tailU' : 'tailD'].push(t);
    else { const a = finAxis[k.slice(4)]; groups[k + (dot(n, a.Nf) >= 0 ? 'u' : 'd')].push(t); }
  }
  let bx0 = 9, bx1 = -9, tw = 0; for (const v of P) { bx0 = Math.min(bx0, v[0]); bx1 = Math.max(bx1, v[0]); if (v[0] < TAIL) tw = Math.max(tw, Math.abs(v[2])); }
  let bb = 9; for (const g of ['bodyL', 'bodyR']) for (const t of groups[g]) for (const i of [I[t], I[t + 1], I[t + 2]]) bb = Math.min(bb, P[i][0]);
  const bodyUV = (p) => [clamp((p[0] - bb + .004) / (bx1 - bb + .008)), clamp(Math.atan2(Math.abs(p[2]), p[1] - pr.cy(p[0])) / Math.PI)];
  chart('bodyL', [0, 0, 1, .32], groups.bodyL, bodyUV);
  chart('bodyR', [0, .32, 1, .64], groups.bodyR, bodyUV);
  // 칸의 폭은 그 칸에 든 삼각형 전부에서 잰다(2026-12-29) — 분류한 꼭짓점만 재면 경계 삼각형이 칸 끝에 눌려 색이 줄무늬로 늘어난다
  const span = (names, f) => { let a = 9, b = -9; for (const g of names) for (const t of groups[g]) for (const i of [I[t], I[t + 1], I[t + 2]]) { const v = f(P[i]); a = Math.min(a, v); b = Math.max(b, v); } return [a - .004, b + .004]; };
  // 꼬리 주걱 — 위에서 본 평면
  const [tx0, tx1] = span(['tailU', 'tailD'], (p) => p[0]);
  const tailUV = (p) => [clamp((p[0] - tx0) / (tx1 - tx0)), clamp((p[2] + tw + .005) / (2 * tw + .01))];
  chart('tailU', [0, .64, .42, .84], groups.tailU, tailUV);
  chart('tailD', [.42, .64, .84, .84], groups.tailD, tailUV);
  { const [z0, z1] = span(['front'], (p) => p[2]), [y0, y1] = span(['front'], (p) => p[1]); chart('front', [.84, .64, 1, .84], groups.front, (p) => [clamp((p[2] - z0) / (z1 - z0)), clamp((p[1] - y0) / (y1 - y0))]); }
  // 가슴지느러미 — 지느러미 평면(뿌리 → 끝 · 앞뒤)
  for (const [side, x0] of [['L', 0], ['R', .5]]) {
    const a = finAxis[side], names = ['pect' + side + 'u', 'pect' + side + 'd'], [w0, w1] = span(names, (p) => dot(add(p, a.root, -1), a.W)), [d0, d1] = span(names, (p) => dot(add(p, a.root, -1), a.D));
    const uv = (p) => [clamp((dot(add(p, a.root, -1), a.D) - d0) / (d1 - d0)), clamp((dot(add(p, a.root, -1), a.W) - w0) / (w1 - w0))];
    chart('pect' + side + 'u', [x0, .84, x0 + .25, .99], groups['pect' + side + 'u'], uv);
    chart('pect' + side + 'd', [x0 + .25, .84, x0 + .5, .99], groups['pect' + side + 'd'], uv);
  }
  return {m, fins, vw};
}

const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', debug = args.includes('--debug'), keys = args.filter((a) => !a.startsWith('--'));
await MeshoptSimplifier.ready; const skin = await manateeSkin();
for (const key of keys.length ? keys : Object.keys(STAGES)) {
  const {m, fins, vw} = build(key);
  const {glb, tris} = await bake(key, m, {fins, source: 'design/aqua3d-review/manatee/manatee-build.mjs (Tripo source/tripo-manatee.glb)', roughness: .8, weight: (part, g, st, k) => vw(part.src[k], g)});
  if (tris > 8000 || glb.length > 300000) throw Error(`${key} ${tris} tris ${glb.length} bytes`);
  await writeFile(debug ? `design/aqua3d-review/manatee/debug-${key}.glb` : `${OUT}/${key}.glb`, glb); console.log(key, tris, 'tris', glb.length, 'bytes');
}
