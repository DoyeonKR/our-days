// 북극곰 3판(2026-12-03) [사용자: "북극곰 다리나 엉덩이쪽이 너무 어색하고 이상해 움직임도 4족보행이 너무 이상하고 수영도 실제 북극곰 처럼 하지 않고"]
// 2판(V4 — 네 방향 그림 깎기)은 헤엄치는 그림에서 떠서 뒷다리가 뒤로 뻗은 채 굳었고, 앞다리가 세 개 · 엉덩이에 조각 덩어리가 붙어 있었다.
// 여기서는 거리 함수(SDF)로 몸 하나를 조각한다 — 몸통 · 목 · 머리는 옆 윤곽 · 폭을 정한 관, 다리는 굵기가 변하는 기둥을 부드럽게 이어 붙여(smooth union) 어깨 · 엉덩이에 이음매가 없다.
// 쉬는 자세는 네 발로 선 자세(뒷다리만 조금 뒤로 — 걷기 +40° · 헤엄 −45° 어느 쪽도 크게 안 꺾이게). 비율 · 생김새는 reference/ 의 퍼블릭 도메인 사진(USFWS 옆모습 · Ltshears 헤엄 · Unsplash CC0 얼굴)을 눈으로 본 것.
// 관절 18: spine_0~5(머리 → 엉덩이) · fin_L/R(어깨) · fin_*_tip(팔꿈치) · paw_*(손목) · leg_*(엉덩관절) · knee_* · ankle_* — 움직임은 src/lib/aqua3d/bearmotion.ts(발을 땅에 딛는 IK).
// node design/aqua3d-review/polarbear/bear-build.mjs [polar_bear juv_polar_bear fry_polar_bear] [--out 폴더]
import * as T from 'three';
import sharp from 'sharp';
import {writeFileSync, mkdirSync} from 'node:fs';
import {edgeTable, triTable} from 'three/addons/objects/MarchingCubes.js';
import {MeshoptSimplifier} from 'meshoptimizer';
import {compressGLB} from '../glb-compress.mjs';
import {packAsset} from '../shrimp-pack.mjs';
import {material} from '../relief-build.mjs';
import {noise, fbm, clamp, smooth} from '../polar/kit.mjs';

const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
const KEYS = args.length ? args : ['polar_bear', 'juv_polar_bear', 'fry_polar_bear'];
const L3 = (a, b, t) => a + (b - a) * t, len = Math.hypot;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (v) => { const l = len(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** 부드러운 최소 — k 가 섞이는 폭 */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
const smax = (a, b, k) => -smin(-a, -b, k);

/** 모습 — g 0 어른 · 1 새끼 */
function spec(key) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .45 : 0;
  const m = (a, b) => L3(a, b, g);
  // 몸통 · 목 · 머리 — [x, 윗선, 아랫선, 반폭, 단면 초타원]. 어른은 길고 낮은 목 · 작은 머리 · 곧은 콧등 · 엉덩이가 어깨보다 조금 높다
  const A = [
    [-.985, .70, .62, .03, 2], [-.965, .775, .54, .115, 2], [-.91, .855, .47, .19, 2], [-.80, .925, .415, .245, 2.1], [-.62, .968, .37, .28, 2.2], [-.40, .965, .335, .298, 2.3], [-.15, .935, .322, .302, 2.3],
    [.06, .93, .335, .293, 2.2], [.22, .94, .375, .272, 2.1], [.35, .925, .43, .24, 2], [.46, .895, .49, .205, 2], [.56, .873, .545, .178, 2], [.645, .868, .585, .158, 2],
    [.715, .882, .604, .146, 2.1], [.775, .882, .618, .134, 2.1], [.83, .86, .632, .108, 2.2], [.88, .825, .655, .08, 2.3], [.925, .802, .672, .067, 2.4], [.96, .79, .684, .059, 2.4], [.982, .778, .70, .046, 2.2], [.992, .755, .725, .016, 2],
  ];
  // 새끼(몸길이에 맞춰 늘인 뒤) — 둥근 몸통 · 짧은 목 · 큰 머리 · 짧은 주둥이
  const F = [
    [-.985, .74, .62, .03, 2], [-.955, .84, .52, .14, 2], [-.89, .925, .43, .23, 2], [-.76, .985, .37, .292, 2.2], [-.56, 1.01, .34, .32, 2.3], [-.32, 1.0, .33, .325, 2.3], [-.08, .985, .335, .318, 2.3],
    [.10, .975, .355, .305, 2.2], [.24, .965, .40, .28, 2.1], [.35, .95, .455, .25, 2], [.44, .95, .50, .222, 2], [.52, .975, .53, .205, 2], [.60, 1.0, .545, .2, 2],
    [.67, 1.035, .558, .204, 2.05], [.74, 1.03, .565, .198, 2.05], [.80, .992, .582, .17, 2.1], [.848, .925, .612, .118, 2.1], [.89, .868, .648, .08, 2.2], [.935, .846, .67, .065, 2.3], [.968, .828, .685, .052, 2.2], [.984, .79, .712, .016, 2], [.986, .78, .72, .008, 2],
  ];
  const P = A.map((r, i) => r.map((v, k) => m(v, F[i][k])));
  return {
    key, g, P,
    // 앞다리: 어깨관절 · 팔꿈치 · 손목 · 앞발 가운데 [x,y,z] 와 굵기
    fore: {S: [m(.255, .235), m(.64, .62), m(.15, .16)], E: [m(.205, .2), m(.375, .365), m(.188, .195)], W: [m(.245, .235), m(.135, .13), m(.178, .185)], rS: m(.145, .155), rE: m(.128, .132), rW: m(.104, .106), paw: {c: [m(.298, .28), m(.058, .058), m(.18, .187)], r: [m(.134, .124), m(.058, .06), m(.106, .108)]}},
    // 뒷다리: 엉덩관절 · 무릎 · 발목 · 뒷발 — 조금 뒤로 뻗은 자세
    hind: {S: [m(-.63, -.6), m(.665, .655), m(.145, .15)], E: [m(-.655, -.625), m(.365, .355), m(.198, .205)], W: [m(-.80, -.765), m(.15, .145), m(.188, .195)], rS: m(.18, .2), rE: m(.15, .155), rW: m(.1, .1), paw: {c: [m(-.732, -.70), m(.056, .056), m(.19, .197)], r: [m(.155, .142), m(.056, .058), m(.1, .1)]}},
    ear: {c: [m(.70, .60), m(.872, .968), m(.106, .172)], r: m(.0385, .052)},
    eye: {x: m(.853, .835), y: m(.806, .868)},
    nose: {x: m(.986, .98), y: m(.758, .79)},
    mouthX: m(.875, .882), mouthY: m(.682, .678),
  };
}

/** 관 윤곽 — x 에서 윗선 · 아랫선 · 반폭 · 초타원(단조 3차) */
function profiler(P) {
  const n = P.length, X = P.map((r) => r[0]), slopes = [1, 2, 3, 4].map((c) => {
    const d = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][c] - P[i][c]) / (X[i + 1] - X[i]));
    const m = [d[0]]; for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]); return m;
  });
  return (x, out) => {
    const cx = clamp(x, X[0], X[n - 1]); let i = 0; while (i < n - 2 && cx > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (cx - X[i]) / h, t2 = t * t, t3 = t2 * t;
    for (let c = 0; c < 4; c++) { const a = P[i][c + 1], b = P[i + 1][c + 1], m0 = slopes[c][i] * h, m1 = slopes[c][i + 1] * h; out[c] = (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m1; }
    return out;
  };
}
const roundCone = (p, a, b, r1, r2) => { // 굵기가 변하는 기둥(끝은 둥글다)
  const ba = sub(b, a), pa = sub(p, a), t = clamp(dot(pa, ba) / dot(ba, ba)), q = [pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t]; return len(...q) - L3(r1, r2, t);
};
const ellipsoid = (p, c, r) => { const k0 = len((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]), k1 = len((p[0] - c[0]) / r[0] ** 2, (p[1] - c[1]) / r[1] ** 2, (p[2] - c[2]) / r[2] ** 2); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };

function makeSdf(S) {
  const prof = profiler(S.P), o = [0, 0, 0, 0], x0 = S.P[0][0], x1 = S.P[S.P.length - 1][0];
  const torso = (p) => {
    prof(p[0], o); const h = (o[0] - o[1]) / 2, cy = (o[0] + o[1]) / 2, w = o[2], e = o[3], dy = Math.abs(p[1] - cy) / h, dz = Math.abs(p[2]) / w;
    const r = (dy ** e + dz ** e) ** (1 / e), g = len(dy / h, dz / w) || 1, d = r < 1e-6 ? -Math.min(h, w) : (r - 1) * r / g * (r > .05 ? 1 : .05);
    const ex = Math.max(x0 - p[0], p[0] - x1, 0); return ex > 0 ? len(Math.max(d, 0), ex) : d;
  };
  const leg = (p, l, hind) => {
    let d = roundCone(p, l.S, l.E, l.rS, l.rE);
    d = smin(d, roundCone(p, l.E, l.W, l.rE, l.rW), .06);
    // 앞다리 뒤쪽 긴 털 · 종아리 근육
    if (!hind) { d = smin(d, ellipsoid(p, [l.E[0] - .05, l.E[1] - .01, l.E[2] - .005], [.11, .17, .095]), .08); d = smin(d, ellipsoid(p, [l.S[0] + .015, l.S[1] + .07, l.S[2] - .012], [.16, .2, .13]), .1); }
    else { d = smin(d, ellipsoid(p, [l.E[0] - .01, l.E[1] + .13, l.E[2] - .035], [.2, .23, .128]), .1); d = smin(d, ellipsoid(p, [l.S[0] - .165, l.S[1] - .16, l.S[2] - .015], [.135, .24, .12]), .1); d = smin(d, ellipsoid(p, [(l.E[0] + l.W[0]) / 2 - .01, (l.E[1] + l.W[1]) / 2 + .02, l.E[2]], [.11, .13, .1]), .08); }
    return d;
  };
  const paw = (p, l, hind) => {
    const c = l.paw.c, r = l.paw.r; let d = ellipsoid(p, c, r);
    // 손목 · 발목과 이어지는 발등
    d = smin(d, roundCone(p, l.W, [c[0] + (hind ? -.06 : -.02), c[1] + .012, c[2]], l.rW * 1.02, r[1] * 1.05), .05);
    if (hind) d = smin(d, ellipsoid(p, [c[0] - r[0] * .72, c[1] + .002, c[2]], [.055, .052, .062]), .04);
    // 발가락 다섯
    for (let i = -2; i <= 2; i++) { const a = i / 2, tx = c[0] + r[0] * (.9 - .16 * a * a), tz = c[2] + a * r[2] * .78; d = smin(d, ellipsoid(p, [tx, c[1] - .012 + .004 * (1 - a * a), tz], [.034, .032, r[2] * .205]), .012); }
    return smax(d, -(p[1]) , .012); // 발바닥은 평평하게
  };
  const ear = (p) => {
    const E = S.ear, q = [p[0] - E.c[0], p[1] - E.c[1], p[2] - E.c[2]]; // 앞 · 바깥을 보는 둥근 귀
    const ca = Math.cos(.38), sa = Math.sin(.38), x = q[0] * ca + q[2] * sa, z = -q[0] * sa + q[2] * ca, t = [x, q[1], z];
    let d = smin(ellipsoid(t, [0, 0, 0], [E.r * .62, E.r, E.r * .94]), ellipsoid(t, [-E.r * .2, -E.r * .85, -E.r * .3], [E.r * .9, E.r * .6, E.r * 1.15]), E.r * .45); d = smax(d, -ellipsoid(t, [E.r * .68, E.r * .1, 0], [E.r * .44, E.r * .62, E.r * .54]), E.r * .3); return d;
  };
  const part = {torso, fore: (p) => leg(p, S.fore), hind: (p) => leg(p, S.hind, true)};
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])];
    let d = torso(p);
    if (p[0] > -.2 && p[0] < .62) { const q = [p[0], p[1], Math.max(p[2], 0)]; d = smin(d, Math.min(99, leg(q, S.fore)), .11); d = smin(d, paw(q, S.fore), .035); }
    if (p[0] < -.2) { d = smin(d, leg(p, S.hind, true), .13); d = smin(d, paw(p, S.hind, true), .035); }
    if (p[0] > .4) {
      d = smin(d, ear(p), .03);
      // 볼 · 이마 · 윗입술 — 머리가 관처럼 보이지 않게
      const g = S.g; d = smin(d, ellipsoid(p, [L3(.755, .715, g), L3(.71, .715, g), L3(.082, .1, g)], [L3(.095, .105, g), L3(.085, .11, g), L3(.072, .098, g)]), .05);
      d = smin(d, ellipsoid(p, [L3(.945, .93, g), L3(.708, .722, g), L3(.032, .028, g)], [L3(.056, .045, g), L3(.042, .038, g), L3(.04, .036, g)]), .02);
      // 코 · 아래턱
      d = smin(d, ellipsoid(p, [S.nose.x - .004, S.nose.y, 0], [L3(.026, .024, g), L3(.029, .028, g), L3(.041, .038, g)]), .014);
      d = smin(d, ellipsoid(p, [L3(.878, .868, g), S.mouthY - .014, 0], [L3(.084, .075, g), L3(.027, .026, g), L3(.05, .048, g)]), .035);
      // 눈썹 뼈
      d = smin(d, ellipsoid(p, [S.eye.x - .026, S.eye.y + L3(.012, .02, g), L3(.062, .09, g)], [.05, .024, .036]), .05);
      // 눈구멍 — 얕게 들어간 자리
      d = smax(d, -ellipsoid(p, [S.eye.x + .014, S.eye.y + .003, L3(.112, .15, g)], [L3(.032, .024, g), L3(.019, .016, g), L3(.03, .026, g)]), .028);
    }
    // 꼬리 — 엉덩이에 붙은 짧은 꼬리
    if (p[0] < -.8) d = smin(d, roundCone(p, [-.95, L3(.745, .79, S.g), 0], [-.985, L3(.675, .70, S.g), 0], .036, .03), .04);
    return d;
  };
  return Object.assign(f, {part, leg, paw});
}
const grad = (f, p, e = .004) => nrm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);

/** 마칭 큐브 — 한쪽(z ≥ 0)만 재고 거울로(좌우가 똑같다). 꼭짓점은 면 위로 다시 당긴다 */
function surface(f, h) {
  const lo = [-1.1, -.03, -.46], hi = [1.06, 1.14, .46], N = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [nx, ny, nz] = N, V = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) { const z = lo[2] + k * h, mk = Math.round((-z - lo[2]) / h); if (z < -1e-9 && mk < nz) continue; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f([lo[0] + i * h, lo[1] + j * h, z]); }
  for (let k = 0; k < nz; k++) { const z = lo[2] + k * h; if (z < -1e-9) { const mk = Math.round((-z - lo[2]) / h); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = mk < nz ? V[at(i, j, mk)] : 1; } }
  const pos = [], idx = [], edge = new Map(), C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], ED = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const bits = [1, 2, 4, 8, 16, 32, 64, 128];
  const vOf = (i, j, k, e) => {
    const [a, b] = ED[e], A = [i + C[a][0], j + C[a][1], k + C[a][2]], B = [i + C[b][0], j + C[b][1], k + C[b][2]], ia = at(...A), ib = at(...B), key = ia < ib ? ia * 4294967 + ib : ib * 4294967 + ia;
    let v = edge.get(key); if (v !== undefined) return v;
    const va = V[ia], vb = V[ib], t = va / (va - vb); v = pos.length / 3; edge.set(key, v);
    for (let c = 0; c < 3; c++) pos.push(lo[c] + (A[c] + (B[c] - A[c]) * t) * h); return v;
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0; for (let m = 0; m < 8; m++) if (V[at(i + C[m][0], j + C[m][1], k + C[m][2])] < 0) c |= bits[m];
    if (!edgeTable[c]) continue;
    for (let t = c * 16; triTable[t] !== -1; t += 3) idx.push(...[0, 1, 2].map((m) => vOf(i, j, k, triTable[t + m])));
  }
  // 면 위로 당기기
  for (let it = 0; it < 2; it++) for (let v = 0; v < pos.length; v += 3) { const p = [pos[v], pos[v + 1], pos[v + 2]], d = f(p), n = grad(f, p); for (let c = 0; c < 3; c++) pos[v + c] -= n[c] * clamp(d, -h, h) * .8; }
  return {pos: new Float32Array(pos), idx: new Uint32Array(idx)};
}

/** 뼈 자리(짓는 좌표) — spine 은 머리(0) → 엉덩이(5). 다리는 왼쪽(+z)이 L */
function skeleton(S) {
  const g = S.g, m = (a, b) => L3(a, b, g);
  const spine = [[m(.715, .56), m(.745, .77)], [m(.46, .36), m(.72, .72)], [m(.2, .17), m(.74, .74)], [m(-.12, -.12), m(.73, .74)], [m(-.42, -.4), m(.73, .74)], [m(-.66, -.63), m(.72, .73)]];
  const B = spine.map(([x, y], i) => ({name: `spine_${i}`, parent: i ? `spine_${i - 1}` : null, at: [x, y, 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) { const l = S.fore, z = (v) => [v[0], v[1], v[2] * sg]; B.push({name: `fin_${s}`, parent: 'spine_2', at: z(l.S)}, {name: `fin_${s}_tip`, parent: `fin_${s}`, at: z(l.E)}, {name: `paw_${s}`, parent: `fin_${s}_tip`, at: z(l.W)}); }
  for (const [s, sg] of [['L', 1], ['R', -1]]) { const l = S.hind, z = (v) => [v[0], v[1], v[2] * sg]; B.push({name: `leg_${s}`, parent: 'spine_5', at: z(l.S)}, {name: `knee_${s}`, parent: `leg_${s}`, at: z(l.E)}, {name: `ankle_${s}`, parent: `knee_${s}`, at: z(l.W)}); }
  // 기존 길(게임 · 테스트)이 보는 순서: spine 6 · fin_L · fin_L_tip · fin_R · fin_R_tip · 나머지
  const order = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'paw_L', 'paw_R', 'leg_L', 'knee_L', 'ankle_L', 'leg_R', 'knee_R', 'ankle_R'];
  return order.map((n) => B.find((b) => b.name === n));
}

/** 꼭짓점 가중치 — 몸통은 척추를 따라, 다리는 '다리 쪽에 얼마나 가까운가 × 관절 아래로 얼마나 내려왔나', 관절 사이는 사슬을 따라 부드럽게. 마지막에 그물을 따라 고른다 */
function weights(S, f, bones, pos, idx) {
  const n = pos.length / 3, nb = bones.length, bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), W = new Float32Array(n * nb), sx = [0, 1, 2, 3, 4, 5].map((i) => bones[i].at[0]);
  const chain = (p, l, hind) => { // 사슬 위 자리 → [위 · 가운데 · 끝]
    const a = [l.S, l.E, l.W, hind ? [l.paw.c[0] + .05, .03, l.paw.c[2]] : [l.paw.c[0] + .05, .03, l.paw.c[2]]]; let best = 1e9, s = 0, acc = 0; const Ls = [];
    for (let i = 0; i < 3; i++) { const ba = sub(a[i + 1], a[i]), L = len(...ba), pa = sub(p, a[i]), t = clamp(dot(pa, ba) / (L * L), i ? 0 : -.6, 1), d = len(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t); if (d < best) { best = d; s = acc + t * L; } acc += L; Ls.push(acc); }
    const mid = smooth(Ls[0] - .085, Ls[0] + .085, s), end = smooth(Ls[1] - .06, Ls[1] + .058, s); return [1 - mid, mid * (1 - end), mid * end];
  };
  for (let v = 0; v < n; v++) {
    const P = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], sg = P[2] >= 0 ? 'L' : 'R', p = [P[0], P[1], Math.abs(P[2])], w = W.subarray(v * nb, v * nb + nb);
    let legW = 0; const dt = f.part.torso(p);
    for (const [l, hind, names] of [[S.fore, false, [`fin_${sg}`, `fin_${sg}_tip`, `paw_${sg}`]], [S.hind, true, [`leg_${sg}`, `knee_${sg}`, `ankle_${sg}`]]]) {
      if (hind ? p[0] > -.2 : p[0] < -.2 || p[0] > .62) continue;
      const dl = Math.min(f.leg(p, l, hind), f.paw(p, l, hind));
      const near = smooth(-.1, .07, dt - dl), low = smooth(l.S[1] + (hind ? .2 : .17), l.S[1] - (hind ? .16 : .15), p[1]), mid = smooth(0, .07, p[2]);
      const k = clamp(Math.max(near * low * L3(.35, 1, mid), smooth(.03, .09, dt) * (dl < .03 ? 1 : 0))), c = chain(p, l, hind); if (k <= 0) continue;
      legW = k; names.forEach((nm, i) => { w[bi[nm]] = k * c[i]; });
    }
    const x = p[0]; let i = 0; if (x >= sx[0]) w[0] += 1 - legW; else if (x <= sx[5]) w[5] += 1 - legW; else { while (i < 4 && x < sx[i + 1]) i++; const t = clamp((sx[i] - x) / (sx[i] - sx[i + 1])), q = t * t * (3 - 2 * t); w[i] += (1 - legW) * (1 - q); w[i + 1] += (1 - legW) * q; }
  }
  // 이웃 평균 — 엉덩이 · 어깨에서 무게가 갑자기 바뀌지 않게
  const nbr = Array.from({length: n}, () => new Set()); for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nbr[idx[t + a]].add(idx[t + b]); nbr[idx[t + b]].add(idx[t + a]); }
  let cur = W; for (let it = 0; it < 10; it++) { const nx = new Float32Array(cur.length); for (let v = 0; v < n; v++) { const y = pos[v * 3 + 1], keep = y < .2 || pos[v * 3] > .6 ? .85 : .4, k = (1 - keep) / nbr[v].size; for (let b = 0; b < nb; b++) { let s = 0; for (const u of nbr[v]) s += cur[u * nb + b]; nx[v * nb + b] = keep * cur[v * nb + b] + k * s; } } cur = nx; }
  return cur;
}

/** 털 결 방향 — 몸통은 뒤 · 조금 아래, 다리는 아래, 머리는 코에서 뒤로 */
function furDir(S, p) {
  const leg = smooth(.5, .3, p[1]), head = smooth(S.P[12][0] - .05, S.P[14][0], p[0]);
  const body = [-1, -.35 - .5 * smooth(.2, .9, Math.abs(p[2]) / .3), 0], down = [-.12, -1, 0], hd = [-1, .12, 0];
  return nrm([0, 1, 2].map((i) => L3(L3(body[i], down[i], leg), hd[i], head)));
}

const PAL = {top: [226, 221, 206], mid: [217, 208, 185], low: [204, 186, 150], pad: [58, 50, 47], skin: [44, 40, 40], nose: [24, 22, 24]};
function painter(S, f) {
  const g = S.g, mixc = (a, b, t) => [L3(a[0], b[0], t), L3(a[1], b[1], t), L3(a[2], b[2], t)];
  // 눈 자리 — 옆에서 안으로 쏘아 면을 찾는다
  const hit = (p, d) => { let q = [...p]; for (let i = 0; i < 80; i++) { const v = f(q); if (v < 5e-4) break; q = [0, 1, 2].map((c) => q[c] + d[c] * v * .8); } return q; };
  const eye = hit([S.eye.x + .1, S.eye.y + .03, .3], nrm([-.42, -.12, -.9])), eR = L3(.0118, .019, g);
  const cup = S.ear;
  const lic = (P, n, cell, steps, seed) => { // 결을 따라 흰 잡음을 평균(LIC) — 털 가닥이 방향을 따라 끊김 없이 흐른다
    let s = 0, q = [...P], k = 0; for (let dirn = -1; dirn <= 1; dirn += 2) { q = [...P]; for (let i = 0; i < steps; i++) { s += noise(q[0] / cell + seed, q[1] / cell, q[2] / cell); k++; let d = furDir(S, q); const dn = dot(d, n); d = nrm([d[0] - n[0] * dn, d[1] - n[1] * dn, d[2] - n[2] * dn]); q = [0, 1, 2].map((c) => q[c] + d[c] * dirn * cell * 1.1); } } return s / k;
  };
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], headK = smooth(S.P[12][0] - .04, S.P[14][0], p[0]);
    // 바탕 — 등은 희고, 옆구리 아래 · 다리 · 배는 누런 빛. 큰 얼룩으로 고르지 않게
    const up = clamp(n[1] * .5 + .5), big = fbm([P[0] * 2.2, P[1] * 2.6, P[2] * 2.2], 3), low = clamp(smooth(.82, .25, p[1]) * .75 + (1 - up) * .35 + (big - .5) * .9);
    let c = mixc(mixc(PAL.top, PAL.mid, smooth(0, .55, low)), PAL.low, smooth(.5, 1.1, low) * L3(.85, .35, g)); c = mixc(c, PAL.top, headK * .55);
    // 털 — 굵은 다발 + 가는 가닥(머리는 짧고 곱게)
    const sk = L3(1, .55, headK), clump = lic(P, n, .017 * sk, 7, 3.1), strand = lic(P, n, .0078 * sk, 9, 11.7), fine = lic(P, n, .0047 * sk, 8, 23.3);
    // 가닥(곱고 또렷하게) + 다발 사이 가는 골 — 골은 옆구리 · 어깨 · 엉덩이 아래쪽에 몰린다
    const st = (v, g2) => Math.tanh((v - .5) * g2), where = smooth(.3, .62, fbm([P[0] * 3.1 + 5, P[1] * 3.4, P[2] * 3.1], 3)) * smooth(.95, .7, p[1]), gap = smooth(.45, .95, -st(clump, 9)) * L3(.35, 1, where) * L3(1, .2, headK);
    const fur = (st(clump, 7) * .3 + st(strand, 13) * .46 + st(fine, 13) * .34) * L3(1, .55, headK), lit = 1 + .125 * fur - .15 * gap;
    // 가려진 곳(다리 사이 · 겨드랑이 · 턱 밑) — 거리 함수로 잰 그늘
    let occ = 0, wt = 1; for (const h of [.02, .05, .11, .2]) { occ += wt * clamp((h - f([P[0] + n[0] * h, P[1] + n[1] * h, P[2] + n[2] * h])) / h); wt *= .72; }
    const ao = 1 - .3 * clamp(occ / 2.2); { const sh = clamp(1 - lit, 0, .4) + (1 - ao) * .8; c = c.map((v, i) => v * lit * ao * (i === 2 ? 1 - .42 * sh : i === 1 ? 1 - .1 * sh : 1)); }
    // 발바닥 · 발가락 사이
    const l = p[0] > -.2 ? S.fore : S.hind; if (p[1] < .16) {
      const pw = l.paw; if (p[1] < .022 && n[1] < -.55) { const q = [(p[0] - pw.c[0]) / pw.r[0], (p[2] - pw.c[2]) / pw.r[2]], pad = Math.max(1 - smooth(.42, .58, len((q[0] - .12) / 1.1, q[1])), ...[-2, -1, 0, 1, 2].map((i) => { const a = i / 2; return 1 - smooth(.1, .17, len(q[0] - (.86 - .16 * a * a), q[1] - a * .78)); }), p[0] < -.2 ? 1 - smooth(.25, .4, len(q[0] + .68, q[1])) : 0); c = mixc(c, PAL.pad, pad * .9); }
      // 발가락 골
      const q = (p[2] - pw.c[2]) / (pw.r[2] * .39) + .5, fr = Math.abs(q - Math.round(q)), toe = smooth(pw.c[0] + pw.r[0] * .45, pw.c[0] + pw.r[0] * .8, p[0]); if (Math.abs(p[2] - pw.c[2]) < pw.r[2]) c = c.map((v) => v * (1 - .38 * toe * smooth(.16, .03, fr) * smooth(.09, .05, p[1])));
    }
    if (p[0] > .42) {
      // 귀 안 — 짧고 어두운 털
      const eq = [p[0] - cup.c[0], p[1] - cup.c[1], p[2] - cup.c[2]], ca = Math.cos(.38), sa = Math.sin(.38), ex = eq[0] * ca + eq[2] * sa, ez = -eq[0] * sa + eq[2] * ca;
      if (ex > 0 && len(eq[1] / cup.r, ez / cup.r) < 1) c = mixc(c, [150, 132, 118], .55 * (1 - smooth(.35, .8, len(eq[1] / cup.r, ez / cup.r))));
      // 주둥이 — 코로 갈수록 털이 짧아 회갈색 살이 비치고, 콧등 · 볼에 옅은 그늘
      const mz = smooth(L3(.87, .84, g), .985, p[0]); c = mixc(c, [186, 176, 164], mz * .34 * (.8 + .5 * fbm([P[0] * 40, P[1] * 40, P[2] * 40], 2)));
      c = c.map((v) => v * (1 - .1 * smooth(.06, 0, Math.abs(p[0] - S.eye.x - .05)) * smooth(.03, -.02, p[1] - S.eye.y)));
      // 입 — 윗입술 선은 코 밑에서 뒤로 가며 조금 올라가 입꼬리에서 끝난다. 입술은 가늘고 검고, 둘레는 거무스름
      const back = clamp((.965 - p[0]) / (.965 - S.mouthX)), my = S.mouthY - .001 + .016 * back * back + .006 * smooth(.95, .985, p[0]), on = smooth(S.mouthX - .006, S.mouthX + .016, p[0]), dl = p[1] - my, lip = L3(.0052, .0028, back);
      c = mixc(c, [142, 130, 122], on * smooth(.024, .004, Math.abs(dl + .002)) * .45); c = mixc(c, PAL.skin, on * smooth(lip + .003, lip - .001, Math.abs(dl)) * .92);
      // 수염 자리 점
      if (p[0] > .9 && p[0] < .968 && dl > .012 && dl < .05) { const wq = [p[0] * 62, (p[1] - my) * 72], wx = wq[0] + .5 * (Math.floor(wq[1]) & 1), dd = len(wx - Math.floor(wx) - .5, wq[1] - Math.floor(wq[1]) - .5); c = mixc(c, [120, 108, 98], (1 - smooth(.1, .22, dd)) * .5); }
      // 코 — 넓고 검은 코판(위쪽은 빛을 받아 회색), 옆으로 째진 콧구멍, 인중
      const nq = [(p[0] - S.nose.x + .008) / L3(.034, .032, g), (p[1] - S.nose.y - L3(.003, .003, g)) / L3(.0285, .0275, g), p[2] / L3(.0425, .0395, g)], nd = len(...nq);
      if (nd < 1.4 && p[0] > S.nose.x - L3(.024, .026, g)) { const edge = nd + .09 * (noise(P[0] * 300, P[1] * 300, P[2] * 300) - .5), k = smooth(1.09, .96, edge) * smooth(S.nose.x - .024, S.nose.x - .012, p[0] + .35 * Math.max(0, p[1] - S.nose.y)); let nc = mixc(PAL.nose, [98, 96, 100], smooth(.1, .95, n[1]) * .75 + .12 * noise(P[0] * 420, P[1] * 420, P[2] * 420)); const nx = (p[2] - L3(.021, .0195, g)) / L3(.0115, .0105, g), ny = (p[1] - S.nose.y + .004 - .25 * (p[2] - .02)) / L3(.0085, .008, g); nc = mixc(nc, [5, 5, 6], smooth(1.15, .7, len(nx, ny))); c = mixc(c, nc, k); }
      c = mixc(c, PAL.skin, smooth(.0034, .0014, p[2]) * smooth(S.nose.x - .03, S.nose.x - .012, p[0]) * smooth(S.nose.y - .016, S.nose.y - .024, p[1]) * smooth(my - .002, my + .002, p[1]) * .85);
      // 눈 — 아몬드 모양의 검은 눈, 앞 눈꼬리에서 코 쪽으로 짧은 줄, 눈꺼풀 둘레 거무스름
      const ev = sub(p, eye), eu = ev[0] * .86 - ev[2] * .5, vv = ev[1] + eu * L3(.22, .04, g), ed = len(eu / L3(1.38, 1.12, g), vv / L3(.86 - .12 * clamp(Math.abs(eu) / eR), 1, g)) / eR; if (len(...ev) < eR * 4.5) {
        c = mixc(c, [138, 124, 112], smooth(3.4, 1.3, len(eu / 1.6, vv) / eR) * .42); c = mixc(c, [58, 50, 46], smooth(1.5, 1.05, ed)); c = mixc(c, PAL.skin, smooth(.0026, .001, Math.abs(vv + .1 * eu)) * smooth(0, eR * .6, eu) * smooth(eR * 2.5, eR * 1.6, eu) * L3(.8, .1, g));
        const iris = len(eu, vv) / eR; c = mixc(c, mixc([44, 29, 20], [8, 7, 8], smooth(.72, .42, iris)), smooth(1.04, .92, ed)); c = mixc(c, [235, 240, 246], smooth(.27, .12, len(eu - eR * .22, vv - eR * .3) / eR) * .95);
      }
    }
    return c;
  };
}

/** 텍스처 칸 — 삼각형을 보는 방향(±x ±y ±z)으로 나눠 이어진 조각마다 네모 칸에 편다. 머리 · 발은 촘촘하게 */
function unwrap(S, pos, nor, idx, SIZE) {
  const nt = idx.length / 3, dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], lab = new Int8Array(nt), cen = (t) => [0, 1, 2].map((c) => (pos[idx[t * 3] * 3 + c] + pos[idx[t * 3 + 1] * 3 + c] + pos[idx[t * 3 + 2] * 3 + c]) / 3);
  const tn = (t) => { const a = [0, 1, 2].map((k) => [0, 1, 2].map((c) => pos[idx[t * 3 + k] * 3 + c])), u = sub(a[1], a[0]), v = sub(a[2], a[0]); return nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); };
  const N = Array.from({length: nt}, (_, t) => tn(t)), HX = S.P[12][0] - .02, zone = (t) => cen(t)[0] > HX ? 1 : 0;
  for (let t = 0; t < nt; t++) { let b = -1, bd = -9; dirs.forEach((d, i) => { const v = dot(N[t], d) * (i >= 4 ? 1.25 : i < 2 ? (zone(t) ? 1.05 : .85) : 1); if (v > bd) { bd = v; b = i; } }); lab[t] = b; }
  // 이웃 다수결로 자잘한 조각을 없앤다
  const em = new Map(), adj = Array.from({length: nt}, () => []); for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3], k = a < b ? a * 1e6 + b : b * 1e6 + a; if (em.has(k)) { const u = em.get(k); adj[t].push(u); adj[u].push(t); } else em.set(k, t); }
  for (let it = 0; it < 12; it++) for (let t = 0; t < nt; t++) { const c = new Map(); for (const u of adj[t]) c.set(lab[u], (c.get(lab[u]) ?? 0) + 1); for (const [l, k] of c) if (k >= 2 && l !== lab[t] && dot(N[t], dirs[l]) > .15) lab[t] = l; }
  const comp = new Int32Array(nt).fill(-1), comps = []; for (let t = 0; t < nt; t++) if (comp[t] < 0) { const q = [t], id = comps.length; comp[t] = id; for (let i = 0; i < q.length; i++) for (const u of adj[q[i]]) if (comp[u] < 0 && lab[u] === lab[t] && zone(u) === zone(t)) { comp[u] = id; q.push(u); } comps.push({l: lab[t], z: zone(t), tris: q}); }
  for (let pass = 0; pass < 6; pass++) for (const c of comps) if (c.tris.length && c.tris.length < 14) { // 작은 조각은 가장 많이 닿은 이웃 조각으로
    const cnt = new Map(); for (const t of c.tris) for (const u of adj[t]) if (comp[u] !== comp[t]) cnt.set(comp[u], (cnt.get(comp[u]) ?? 0) + 1); const best = [...cnt].filter(([id]) => c.tris.every((t) => dot(N[t], dirs[comps[id].l]) > .02)).sort((a, b) => b[1] - a[1])[0]; if (!best) continue; const to = comps[best[0]]; for (const t of c.tris) { comp[t] = best[0]; to.tris.push(t); } c.tris = [];
  }
  const live = comps.filter((c) => c.tris.length), ax = (l) => l < 2 ? [2, 1] : l < 4 ? [0, 2] : [0, 1];
  for (const c of live) { const [a, b] = ax(c.l); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const t of c.tris) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k] * 3; u0 = Math.min(u0, pos[i + a]); u1 = Math.max(u1, pos[i + a]); v0 = Math.min(v0, pos[i + b]); v1 = Math.max(v1, pos[i + b]); } Object.assign(c, {a, b, u0, u1, v0, v1, w: u1 - u0, h: v1 - v0, k: c.z ? 2.7 : 1}); }
  // 칸 쌓기 — 배율을 낮춰 가며 다 들어갈 때까지
  const PAD = 3; let dens = 620, ok = false; while (!ok) { dens *= .985; const items = live.map((c) => ({c, w: Math.ceil(c.w * c.k * dens) + PAD * 2, h: Math.ceil(c.h * c.k * dens) + PAD * 2})); for (const i of items) { i.rot = i.h > i.w; if (i.rot) [i.w, i.h] = [i.h, i.w]; } items.sort((p, q) => q.h - p.h); const shelves = []; ok = true; let y = 0; for (const i of items) { if (i.w > SIZE) { ok = false; break; } let s = shelves.find((s2) => s2.x + i.w <= SIZE && i.h <= s2.h); if (!s) { if (y + i.h > SIZE) { ok = false; break; } s = {x: 0, y, h: i.h}; y += i.h; shelves.push(s); } i.c.px = s.x; i.c.py = s.y; i.c.rot = i.rot; s.x += i.w; } }
  // 조각마다 꼭짓점을 따로
  const P = [], Nn = [], UV = [], I = [], src = []; for (const c of live) { const map = new Map(); for (const t of c.tris) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k]; let v = map.get(i); if (v === undefined) { v = src.length; map.set(i, v); src.push(i); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); Nn.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); let u = (pos[i * 3 + c.a] - c.u0) * c.k * dens + PAD, w = (pos[i * 3 + c.b] - c.v0) * c.k * dens + PAD; if (c.rot) [u, w] = [w, u]; UV.push((c.px + u) / SIZE, (c.py + w) / SIZE); } I.push(v); } }
  return {P, N: Nn, UV, I, src, dens, charts: live.length};
}
async function paintTexture(mesh, paint, SIZE) {
  const img = new Float32Array(SIZE * SIZE * 3), has = new Uint8Array(SIZE * SIZE), {P, N, UV, I} = mesh;
  for (let t = 0; t < I.length; t += 3) {
    const q = [0, 1, 2].map((k) => [UV[I[t + k] * 2] * SIZE, UV[I[t + k] * 2 + 1] * SIZE]), minx = Math.max(0, Math.floor(Math.min(...q.map((p) => p[0])) - 1)), maxx = Math.min(SIZE - 1, Math.ceil(Math.max(...q.map((p) => p[0])) + 1)), miny = Math.max(0, Math.floor(Math.min(...q.map((p) => p[1])) - 1)), maxy = Math.min(SIZE - 1, Math.ceil(Math.max(...q.map((p) => p[1])) + 1));
    const den = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]); if (Math.abs(den) < 1e-9) continue;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + .5, py = y + .5; let w0 = ((q[1][1] - q[2][1]) * (px - q[2][0]) + (q[2][0] - q[1][0]) * (py - q[2][1])) / den, w1 = ((q[2][1] - q[0][1]) * (px - q[2][0]) + (q[0][0] - q[2][0]) * (py - q[2][1])) / den, w2 = 1 - w0 - w1; if (w0 < -.02 || w1 < -.02 || w2 < -.02) continue;
      const o = y * SIZE + x; if (has[o]) continue; w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); const s = w0 + w1 + w2, mix3 = (A) => [0, 1, 2].map((c) => (A[I[t] * 3 + c] * w0 + A[I[t + 1] * 3 + c] * w1 + A[I[t + 2] * 3 + c] * w2) / s);
      const c = paint(mix3(P), nrm(mix3(N))); img[o * 3] = c[0]; img[o * 3 + 1] = c[1]; img[o * 3 + 2] = c[2]; has[o] = 1;
    }
  }
  const near = new Int32Array(SIZE * SIZE).fill(-1), qq = new Int32Array(SIZE * SIZE); let a = 0, b = 0; for (let i = 0; i < SIZE * SIZE; i++) if (has[i]) { near[i] = i; qq[b++] = i; }
  while (a < b) { const i = qq[a++], x = i % SIZE; for (const j of [i - SIZE, i + SIZE, x ? i - 1 : -1, x < SIZE - 1 ? i + 1 : -1]) if (j >= 0 && j < SIZE * SIZE && near[j] < 0) { near[j] = near[i]; qq[b++] = j; } }
  const out = Buffer.alloc(SIZE * SIZE * 3); for (let i = 0; i < SIZE * SIZE; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = clamp(Math.round(img[near[i] * 3 + c]), 0, 255); return sharp(out, {raw: {width: SIZE, height: SIZE, channels: 3}}).png().toBuffer();
}

/** 발톱 — 발가락 끝에서 앞 · 아래로 나온 짧고 검은 원뿔(뿌리는 발가락 속) */
function claws(S, f, mesh, bi, wts) {
  const add = (c, dir, r, L, bone) => { const b = mesh.P.length / 3, side = nrm([dir[2], 0, -dir[0]]), up = [0, 1, 0], K = 5; for (let i = 0; i < K; i++) { const a = i / K * Math.PI * 2, d = [0, 1, 2].map((k) => side[k] * Math.cos(a) * r + up[k] * Math.sin(a) * r); mesh.P.push(c[0] + d[0], c[1] + d[1], c[2] + d[2]); mesh.N.push(...nrm(d)); mesh.UV.push(...mesh.dark); wts.push([[bone, 1]]); } mesh.P.push(c[0] + dir[0] * L, c[1] + dir[1] * L, c[2] + dir[2] * L); mesh.N.push(...dir); mesh.UV.push(...mesh.dark); wts.push([[bone, 1]]); for (let i = 0; i < K; i++) mesh.I.push(b + i, b + (i + 1) % K, b + K); };
  for (const [l, names] of [[S.fore, ['paw_L', 'paw_R']], [S.hind, ['ankle_L', 'ankle_R']]]) for (const sg of [1, -1]) for (let i = -2; i <= 2; i++) { const a = i / 2, c = l.paw.c, r = l.paw.r, x = c[0] + r[0] * (.9 - .16 * a * a) + .022, z = (c[2] + a * r[2] * .78) * sg; add([x, c[1] - .012, z], nrm([1, -.42, a * .16 * sg]), L3(.0085, .0075, S.g), l === S.fore ? L3(.034, .024, S.g) : L3(.027, .02, S.g), bi[names[sg > 0 ? 0 : 1]]); }
}

async function build(key) {
  const S = spec(key), f = makeSdf(S), t0 = Date.now();
  const raw = surface(f, .0115); await MeshoptSimplifier.ready;
  const target = S.g === 1 ? 5200 : 7300, [sidx, err] = MeshoptSimplifier.simplify(raw.idx, raw.pos, 3, target * 3, .02, ['Prune']);
  // 쓰는 꼭짓점만 남긴다
  const map = new Int32Array(raw.pos.length / 3).fill(-1), pos = [], idx = new Uint32Array(sidx.length); sidx.forEach((v, i) => { if (map[v] < 0) { map[v] = pos.length / 3; pos.push(raw.pos[v * 3], raw.pos[v * 3 + 1], raw.pos[v * 3 + 2]); } idx[i] = map[v]; });
  { // 감김 — 바깥을 보게
    let s = 0; for (let t = 0; t < idx.length; t += 3) { const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => pos[idx[t + k] * 3 + c])), u = sub(p[1], p[0]), v = sub(p[2], p[0]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; s += Math.sign(dot(n, grad(f, p[0]))); } if (s < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  }
  const nor = []; for (let v = 0; v < pos.length; v += 3) nor.push(...grad(f, [pos[v], pos[v + 1], pos[v + 2]], .007)); // 법선은 거리 함수에서(삼각형이 적어도 매끈하다)
  const bones = skeleton(S), bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), W = weights(S, f, bones, pos, idx), SIZE = 1024, mesh = unwrap(S, pos, nor, idx, SIZE);
  const nb = bones.length, wts = mesh.src.map((v) => [...W.subarray(v * nb, v * nb + nb)].map((w, i) => [i, w]).filter((x) => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4));
  // 발톱 색은 코판 한 점에서
  let dark = 0, bd = 1e9; for (let v = 0; v < mesh.P.length / 3; v++) { const d = len(mesh.P[v * 3] - S.nose.x - .004, mesh.P[v * 3 + 1] - S.nose.y, mesh.P[v * 3 + 2]); if (d < bd) { bd = d; dark = v; } } mesh.dark = [mesh.UV[dark * 2], mesh.UV[dark * 2 + 1]];
  const png = await paintTexture(mesh, painter(S, f), SIZE); claws(S, f, mesh, bi, wts);
  // 정규화 — 길이 2 · 가운데 0(세로는 발바닥 ~ 등의 가운데)
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let v = 0; v < mesh.P.length; v += 3) { x0 = Math.min(x0, mesh.P[v]); x1 = Math.max(x1, mesh.P[v]); y0 = Math.min(y0, mesh.P[v + 1]); y1 = Math.max(y1, mesh.P[v + 1]); }
  const sc = 2 / (x1 - x0), C = [(x0 + x1) / 2, (y0 + y1) / 2, 0], G = (v) => v.map((c, i) => (c - C[i]) * sc), J = [], Wt = [], pp = []; for (let v = 0; v < mesh.P.length; v += 3) pp.push(...G([mesh.P[v], mesh.P[v + 1], mesh.P[v + 2]]));
  for (const w of wts) { const s = w.reduce((a, b) => a + b[1], 0) || 1; for (let i = 0; i < 4; i++) { J.push(w[i]?.[0] ?? 0); Wt.push((w[i]?.[1] ?? 0) / s); } }
  const B = bones.map((b) => { const o = new T.Bone(); o.name = b.name; return o; }); bones.forEach((b, i) => { const p = G(b.at); if (b.parent) { const q = G(bones[bi[b.parent]].at); B[bi[b.parent]].add(B[i]); B[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } else B[i].position.set(...p); }); B[0].updateMatrixWorld(true);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(mesh.N, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(mesh.UV, 2)); geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(J, 4)); geo.setAttribute('skinWeight', new T.Float32BufferAttribute(Wt, 4)); geo.setIndex(mesh.I);
  const glb = await compressGLB(material(packAsset(key, [{name: key, geometry: geo, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/polarbear/bear-build.mjs)', source: 'USFWS · Ltshears · Unsplash CC0 photos (proportions only)'}}], png, B), (m) => { m.name = 'painted_PBR_atlas'; m.doubleSided = true; m.pbrMetallicRoughness.metallicFactor = 0; m.pbrMetallicRoughness.roughnessFactor = .82; }), {webpQuality: 88, textureSize: 1024});
  mkdirSync(OUT, {recursive: true}); writeFileSync(`${OUT}/${key}.glb`, glb);
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · verts', mesh.P.length / 3, 'charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', glb.length, 'sole', (-(C[1] - y0) * sc).toFixed(3), ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (process.env.TEX) await sharp(png).toFile(`${process.env.TEX}/${key}-atlas.png`);
}
for (const k of KEYS) await build(k);
