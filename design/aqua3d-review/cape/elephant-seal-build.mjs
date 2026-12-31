// 남방코끼리물범(Mirounga leonina) — 2026-12-31. 점박이물범(galapagos/sculpt/seal-build.mjs)과 같은 뼈 스물둘이라 sealmotion.ts 를 그대로 탄다(배로 기는 진짜 물범).
// 세 나이는 값을 섞지 않고 몸을 따로 적었다: 어른은 다 큰 수컷(코주머니 세 덩이 · 거대한 목과 가슴 · 그물 주름 · 싸움 흉터 · 털갈이 얼룩), 어린 것은 매끈한 은회색에 큰 까만 눈, 새끼는 새까만 솜털에 헐렁한 살갗.
// 코주머니 끝에는 가슴 뼈(spine_2) 몫을 조금 섞었다 — 고개를 들거나 돌리면 코가 살짝 늦게 따라와 늘어진다(뼈를 더하지 않는다).
// 비율 · 빛깔은 사진을 눈으로 본 것(출처 cape/elephant_seal.json), 살갗은 계산으로 칠한다.
// node design/aqua3d-review/cape/elephant-seal-build.mjs [키…] [--out 폴더]
import {MeshoptSimplifier} from 'meshoptimizer';
import {smax, smin, L3, len, sub, dot, nrm, grad, roundCone, ellipsoid, surface, unwrap, paintTexture, writeModel} from '../polar/sculpt-kit.mjs';
import {mix3, crossV, addV, hash, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, hitOf, aoOf, cell, paintEye, noise, fbm, clamp, smooth} from '../galapagos/sculpt/creature.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'design/aqua3d-review/out/elephant_seal', KEYS = args.length ? args : ['elephant_seal', 'juv_elephant_seal', 'fry_elephant_seal'];
const mul = (c, k) => c.map((v) => v * k), bump = (d, w) => smooth(w, 0, Math.abs(d));

/* ── 몸 줄 [x, 윗선, 아랫선, 반폭, 초타원] ── */
const BODY = {
  bull: [[-.74, .022, -.024, .015, 2], [-.71, .038, -.04, .038, 2], [-.64, .062, -.07, .068, 2], [-.54, .096, -.112, .106, 2], [-.4, .138, -.162, .152, 2.05], [-.22, .18, -.212, .196, 2.1], [-.02, .216, -.254, .234, 2.15], [.16, .24, -.282, .258, 2.2], [.32, .25, -.292, .264, 2.2], [.46, .252, -.292, .26, 2.15], [.57, .247, -.276, .248, 2.1], [.66, .232, -.246, .224, 2.05], [.73, .208, -.21, .194, 2], [.785, .181, -.174, .164, 2], [.83, .154, -.146, .138, 2.05], [.87, .124, -.124, .114, 2.1], [.905, .088, -.114, .094, 2.15], [.93, .05, -.104, .074, 2.15], [.95, .0, -.09, .05, 2], [.96, -.036, -.066, .016, 2]],
  juv: [[-.74, .02, -.02, .013, 2], [-.71, .034, -.034, .034, 2], [-.64, .056, -.06, .062, 2], [-.54, .088, -.098, .096, 2], [-.4, .128, -.144, .138, 2.05], [-.22, .166, -.184, .178, 2.1], [-.02, .188, -.206, .2, 2.12], [.16, .19, -.206, .2, 2.12], [.32, .178, -.194, .184, 2.1], [.46, .162, -.174, .162, 2.05], [.57, .152, -.15, .144, 2], [.67, .152, -.126, .134, 2], [.75, .158, -.11, .131, 2], [.82, .152, -.1, .125, 2.05], [.88, .126, -.092, .108, 2.1], [.925, .094, -.086, .086, 2.15], [.96, .07, -.076, .068, 2.2], [.985, .052, -.056, .048, 2.2], [1, .03, -.02, .022, 2], [1.004, .018, -.004, .008, 2]],
  fry: [[-.74, .022, -.022, .014, 2], [-.71, .038, -.038, .038, 2], [-.64, .062, -.068, .07, 2], [-.54, .092, -.106, .104, 2], [-.4, .13, -.152, .142, 2.05], [-.22, .16, -.184, .172, 2.05], [-.02, .174, -.196, .186, 2.05], [.16, .174, -.196, .186, 2.05], [.3, .17, -.19, .18, 2.05], [.42, .168, -.18, .174, 2], [.52, .174, -.166, .17, 2], [.62, .188, -.152, .167, 2], [.7, .198, -.14, .164, 2], [.77, .194, -.13, .156, 2.05], [.835, .166, -.119, .137, 2.1], [.885, .13, -.109, .11, 2.15], [.93, .098, -.098, .085, 2.2], [.965, .08, -.08, .064, 2.2], [.99, .062, -.052, .044, 2], [1.0, .046, -.024, .02, 2], [1.004, .034, -.012, .008, 2]],
};
function spec(key) {
  const age = key.startsWith('fry_') ? 'fry' : key.startsWith('juv_') ? 'juv' : 'bull', bull = age === 'bull', pup = age === 'fry', P = BODY[age], s = bull ? 1.02 : pup ? 1.0 : .94;
  const Sh = bull ? [.42, -.176, .186] : pup ? [.3, -.066, .116] : [.36, -.108, .142], E = addV(Sh, bull ? [-.052, -.052, .062] : [-.06 * s, -.05 * s, .052 * s]), W = addV(E, [-.036 * s, -.03 * s, .042 * s]), blade = frame(W, [-.62, -.3, .72], [.7, -.1, .6]), bl = (bull ? .19 : .195) * s, T1 = toWorld(blade, [bl * .5, 0, 0]), T2 = toWorld(blade, [bl, -.01, 0]);
  const Hp = [-.64, -.002, .036], Kn = [-.745, -.004, .064], hb = frame(Kn, [-.975, 0, .22], [0, 1, 0]), hl = .255 * s, HT1 = toWorld(hb, [hl * .5, 0, 0]), HT2 = toWorld(hb, [hl, 0, 0]);
  const eye = bull ? {p: [.826, .082, 0], r: .0185, sink: .2} : pup ? {p: [.856, .078, 0], r: .0285, sink: .16} : {p: [.876, .066, 0], r: .0252, sink: .16};
  const nose = bull ? [1.03, -.03, 0] : pup ? [1.002, .05, 0] : [.994, .04, 0], xs = bull ? [.74, .6, .44, .22, -.02, -.24, -.44, -.6] : pup ? [.72, .56, .4, .2, -.02, -.24, -.44, -.6] : [.75, .6, .44, .22, -.02, -.24, -.44, -.6];
  const tris = bull ? 7300 : pup ? 2620 : 6000, size = bull ? 1024 : 768;
  return {key, age, bull, pup, P, s, S: Sh, E, W, blade, bl, T1, T2, Hp, Kn, hb, hl, HT1, HT2, eye, nose, xs, tris, size, arm: bull ? 1.16 : 1.04};
}
/* ── 주름 ── 어른: 목 · 가슴을 두르는 굵은 살주름과 그 위의 그물 주름. 새끼: 헐렁한 살갗이 접힌 고리 */
const around = (p) => Math.atan2(p[1] + .01, p[2]); // 옆에서 잰 둘레 각(위 +π/2)
function folds(S, p) { // 부풀림(+) · 골(−) — 그물에 남을 만큼 굵은 것만
  const a = around(p), w = .035 * (noise(p[0] * 5 + 2, p[1] * 7, p[2] * 7) - .5) * 2;
  if (S.bull) { const on = smooth(.2, .36, p[0]) * smooth(.8, .7, p[0]); if (on <= 0) return 0; const u = (p[0] + w + .05 * Math.sin(a * 1.4 + .6)) / .078, r = Math.abs(u - Math.round(u)) * 2; return on * (.0085 * smooth(.0, .5, r) - .0075) * L3(1, .55, smooth(.6, 1.3, a)); }
  if (S.pup) { const on = smooth(-.62, -.42, p[0]) * smooth(.62, .5, p[0]); if (on <= 0) return 0; const u = (p[0] + 1.25 * w + .06 * Math.sin(a * 1.2)) / .112, r = Math.abs(u - Math.round(u)) * 2; return on * (.0075 * smooth(0, .42, r) - .0062); }
  return 0;
}
const fanW = (S, u) => S.s * (.034 + .078 * smooth(0, .95, u)), fanL = (S, v) => S.hl * (.78 + .26 * Math.abs(v) ** 1.6 - .02 * Math.cos(v * 12)), padW = (S, u) => S.s * (.051 - .006 * u) * (1 - .5 * smooth(.72, 1.05, u));
/* 코주머니 — 두 눈 사이에서 솟아 앞으로 굽고 입 앞으로 늘어지는 굵은 자루. 가로로 깊은 골 둘, 얕은 골 하나 */
const TR = [[[.868, .092, 0], .058], [[.93, .104, 0], .064], [[.984, .058, 0], .0615], [[1.008, -.022, 0], .05]];
const CREASE = [[[.952, .087], [.86, -.51], .0125], [[1.0, .022], [.42, -.907], .0078]]; // [자리, 축 방향, 깊이]
function trunkOf(p) {
  const q = [p[0], p[1], p[2] / 1.17]; let d = 9; for (let i = 0; i < 3; i++) d = smin(d, roundCone(q, TR[i][0], TR[i + 1][0], TR[i][1], TR[i + 1][1]), .012);
  for (const [c, a, w] of CREASE) { const u = (p[0] - c[0]) * a[0] + (p[1] - c[1]) * a[1] + .25 * p[2] * p[2] / .07, v = (p[0] - c[0]) * -a[1] + (p[1] - c[1]) * a[0]; d += w * (Math.exp(-((u / .0105) ** 2)) - .2 * Math.exp(-(((Math.abs(u) - .03) / .02) ** 2))) * smooth(-.05, .03, v); }
  return d;
}
function makeSdf(S) {
  const torso = tube(S.P), {bull, pup} = S;
  const fore = (p) => { const m = S.arm, s = S.s; let d = smin(roundCone(p, S.S, S.E, .064 * s * m, .05 * s * m), roundCone(p, S.E, S.W, .05 * s * m, .038 * s * m), .03); const q = toLocal(S.blade, p), u = q[0] / S.bl; if (u > -.4 && u < 1.5) { const w = padW(S, clamp(u)), th = .022 * s * (1 - .6 * clamp(u)) + .0024 * Math.cos(q[1] / w * 7.2) * smooth(.2, .6, u), tip = S.bl * (1 - .16 * Math.max(0, -q[1] / w) - .05 * (q[1] / w) ** 2); d = smin(d, Math.max(Math.abs(q[2]) - th, Math.abs(q[1]) - w, q[0] - tip, -q[0] - .02) - .004, .022);
    if (!pup) for (let i = -2; i <= 2; i++) { const y = i * .0168 * s, x = S.bl * (1 - .16 * Math.max(0, i * -.33) - .05 * (i * .33) ** 2); d = smin(d, roundCone(q, [x - .016, y, .006], [x + .018 * s, y * 1.04, -.004], .0056 * s, .002), .003); } } return d; };
  const hind = (p) => { let d = roundCone(p, S.Hp, S.Kn, .048 * S.s, .032 * S.s); const q = toLocal(S.hb, p), u = clamp(q[0] / S.hl); if (q[0] > -.08) { const w = fanW(S, u), v = q[1] / w, th = (.0145 * (1 - .6 * u) + .0028 * Math.cos(v * 6.28 * 1.02)) * S.s; d = smin(d, Math.max(Math.abs(q[2]) - th, Math.abs(q[1]) - w, q[0] - fanL(S, clamp(v, -1, 1)), -q[0] - .03) - .0038, .022); } return d; };
  const trunk = trunkOf;
  /** 입 — 옆에서 본 꺾은선까지의 거리(어른은 코주머니 밑에서 시작한다) */
  const mouth = bull ? [[.99, -.072], [.955, -.068], [.92, -.066], [.888, -.071], [.868, -.084]] : pup ? [[1.0, -.026], [.965, -.04], [.93, -.044], [.9, -.036], [.884, -.024]] : [[1.0, -.028], [.97, -.042], [.935, -.045], [.905, -.036], [.89, -.024]];
  const mDist = (p) => { let b = 9; for (let i = 0; i < mouth.length - 1; i++) { const a = mouth[i], c = mouth[i + 1], bx = c[0] - a[0], by = c[1] - a[1], t = clamp(((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / (bx * bx + by * by), i ? 0 : -1); b = Math.min(b, len(p[0] - a[0] - bx * t, p[1] - a[1] - by * t)); } return b; };
  const f = (Q) => {
    const p = [Q[0], Q[1], Math.abs(Q[2])]; let d = torso(p); if (d > .3) return d;
    d -= folds(S, p); d -= .007 * (noise(p[0] * 4.5 + 3, p[1] * 6, p[2] * 6 + 1) - .5) * smooth(.8, .66, p[0]);
    if (p[0] > S.S[0] - .5 && p[0] < S.S[0] + .16 && p[2] > .02) d = smin(d, fore(p), .038);
    if (p[0] < -.52) d = smin(d, hind(p), .03);
    if (p[0] > .72) {
      const e = S.eye;
      if (bull) {
        d = smin(d, ellipsoid(p, [.93, -.028, .052], [.056, .038, .042]), .024); // 수염 난 윗입술 살
        d = smin(d, ellipsoid(p, [.888, -.108, 0], [.07, .036, .068]), .024); d = smin(d, ellipsoid(p, [.934, -.1, 0], [.028, .028, .042]), .02); // 아래턱 · 턱 끝
        d = smin(d, ellipsoid(p, [.816, .106, .106], [.05, .014, .026]), .045); // 눈 위 살
        d = smin(d, trunk(p), .018);
        d += .0038 * smooth(.35, .85, Math.sin((p[0] * .55 + p[1] * .84) * 330 + 3 * noise(p[0] * 40, p[1] * 40, 3))) * smooth(.05, .03, len(p[0] - .915, p[1] + .022)) * smooth(.03, .05, p[2]) * smooth(.004, .016, trunk(p)); // 코 뒤 주름
        d = smin(d, ellipsoid(p, [1.028, -.034, .033], [.022, .023, .017]), .008); const q = [p[0] - 1.044, p[1] + .04, p[2] - .031], r = [q[0] * .8 + q[1] * .6, q[1] * .8 - q[0] * .6, q[2]]; d = smax(d, -ellipsoid(r, [0, 0, 0], [.016, .0135, .0078]), .004); // 콧방울과 콧구멍
      } else {
        d = smin(d, ellipsoid(p, [.952, .006, .038], [.046, .038, .036]), .02); d = smin(d, ellipsoid(p, [.93, -.052, 0], [.054, .026, .04]), .018); d = smin(d, ellipsoid(p, [.85, .0, .09], [.075, .062, .038]), .035);
        const n = S.nose; d = smin(d, ellipsoid(p, [n[0] - .01, n[1], 0], [.026, .026, .037]), .014); if (pup) d += .004 * smooth(.3, .9, Math.sin((p[0] * .9 + p[1] * .45) * 300)) * smooth(.93, .945, p[0]) * smooth(.985, .97, p[0]) * smooth(.02, .05, p[1]) * smooth(.05, .03, p[2]); const q = [p[0] - n[0] - .012, p[1] - n[1] - .002, p[2] - .015], c = .5, r = [q[0], q[1] * Math.cos(c) - q[2] * Math.sin(c), q[1] * Math.sin(c) + q[2] * Math.cos(c)]; d = smax(d, -ellipsoid(r, [0, 0, 0], [.014, .014, .0046]), .003);
      }
      d += (bull ? .0075 : .004) * smooth(.0085, .0018, mDist(p)) * smooth(mouth[mouth.length - 1][0] - .006, mouth[mouth.length - 1][0] + .012, p[0]);
      d = bull ? smin(d, ellipsoid(p, [e.p[0] - .012, e.p[1] + e.r * .92, S.ez - e.r * .5], [e.r * 1.9, e.r * .5, e.r * .8]), .02) : smin(d, ellipsoid(p, [e.p[0] - .01, e.p[1] + e.r * .8, S.ez - e.r * .62], [e.r * 1.1, e.r * .42, e.r * .8]), .016); // 어린 것은 눈두덩이 낮아 눈이 동그랗다
      d = smin(d, ellipsoid(p, [e.p[0], e.p[1], S.ez], [e.r, e.r, e.r * .8]), .005);
      const ex = bull ? [.735, .07, .18] : [.79, .05, .128]; d = smax(d, -ellipsoid(p, ex, [.011, .008, .016]), .006); // 귓구멍
    }
    return d;
  };
  return Object.assign(f, {torso, fore, hind, trunk, mouth, mDist});
}
const SPINE = ['spine_0', 'neck_1', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'tail_1'];
function skeleton(S) {
  const B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [S.xs[i], i ? 0 : .02, 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, ps] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`], [S.S, S.E, S.W, S.T1]], ['tail_1', [`leg_${s}`, `ankle_${s}`, `toe_${s}`], [S.Hp, S.Kn, S.HT1]]]) ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'tail_1', 'paw_L', 'paw_R', 'blade_L', 'blade_R', 'leg_L', 'leg_R', 'ankle_L', 'ankle_R', 'toe_L', 'toe_R'].map((n) => B.find((b) => b.name === n));
}
/* ── 살갗 ── */
/** 쪼글쪼글한 살갗의 높이 — 골 0 ~ 도톰한 살 1. 비튼 잡음의 가운데 값을 골로 삼아(|n − ½|) 둥근 살 사이에 끊기고 휘는 골이 난다. 세 굵기를 겹친다 */
function net(P) {
  const w = [fbm([P[0] * 10 + 4, P[1] * 10, P[2] * 10], 2) - .5, fbm([P[0] * 10, P[1] * 10 + 7, P[2] * 10 + 3], 2) - .5], x = P[0] + .06 * w[0] + .22 * P[1], y = P[1] + .06 * w[1], z = P[2] + .05 * w[0] - .03 * w[1];
  const b = (n, k) => Math.min(1, Math.abs(n - .5) * k); return clamp(.5 * b(noise(x * 34, y * 29, z * 29), 5.2) + .34 * b(noise(x * 52 + 5, y * 46, z * 46), 5) + .2 * b(noise(x * 92 + 1, y * 80, z * 80 + 8), 4.4));
}
/** 싸움 흉터 — 목 · 가슴의 엇갈린 이빨 자국. [x, 둘레각, 기울기, 길이, 굵기, 새 상처 정도, 어느 쪽] */
const SCARS = Array.from({length: 36}, (_, i) => { const h = (k) => hash(i * 3.7, k, 5.1); return [L3(.26, .8, h(1)), L3(-1.0, 1.25, h(2)), L3(-.95, .75, h(3)), L3(.035, .12, h(4)), L3(.0018, .0036, h(5)), h(6) > .74 ? 1 : 0, h(7) > .5 ? 1 : -1]; });
function painter(S, f) {
  const {bull, pup} = S, ao = aoOf(f, undefined, bull ? .5 : .42), hit = hitOf(f), eye = hit([S.eye.p[0] + .004, S.eye.p[1], .34], [0, 0, -1]), nz = S.nose;
  const base = bull ? {back: [86, 80, 78], side: [106, 98, 94], belly: [146, 132, 116], dark: [50, 44, 43], lite: [174, 164, 152]} : pup ? {back: [56, 56, 62], side: [60, 60, 65], belly: [70, 69, 73], dark: [28, 28, 32], lite: [118, 119, 126]} : {back: [104, 107, 112], side: [148, 148, 147], belly: [212, 205, 188], dark: [72, 74, 80], lite: [205, 206, 206]};
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], dt = f.torso(p), nearF = p[0] > S.S[0] - .5 && p[0] < S.S[0] + .16, fk = nearF ? smooth(.008, .045, dt - Math.max(0, f.fore(p))) : 0, hk = p[0] < -.55 ? smooth(.004, .03, dt - Math.max(0, f.hind(p))) : 0, tk = bull && p[0] > .84 ? smooth(.012, -.004, f.trunk(p)) : 0;
    const big = fbm([P[0] * 3 + 1, P[1] * 4, P[2] * 4 + 4], 3) - .5, med = fbm([P[0] * 11 + 3, P[1] * 11, P[2] * 11], 3) - .5, fine = noise(P[0] * 95, P[1] * 190, P[2] * 190) - .5, R = bull ? .25 : pup ? .165 : .195, vy = p[1] / R + big * .55, a = Math.atan2(p[1], p[2]);
    let c = mix3(base.belly, base.side, smooth(-.85, -.25, vy)); c = mix3(c, base.back, smooth(.0, .85, vy));
    let fur = 0; for (let i = 0; i < 5; i++) fur += noise(P[0] * 42 + i * .45 + 9, a * 62 + i * .13 + (P[2] < 0 ? 40 : 0), p[2] * 8); fur = fur / 5 - .5; // 앞에서 뒤로 누운 털결
    if (bull) {
      // 털갈이 — 뒤쪽 몸에 가장자리가 해진 묵은 털(밀짚빛)이 드문드문 남는다
      const m = fbm([P[0] * 6 + 11, P[1] * 9, P[2] * 9 + 2], 4) + .22 * med + .12 * fur, on = smooth(.3, .02, p[0]) * smooth(-.68, -.5, p[0]); c = mix3(c, [148, 134, 116], smooth(.53, .66, m + .3 * fine) * on * .34); c = mix3(c, [74, 68, 67], smooth(.46, .34, m + .3 * fine) * on * .3);
      { const k = cell(P[0] / .075, P[1] / .05, P[2] / .05, .95); if (k[1] > .72) c = mix3(c, [178, 158, 134], smooth(.17, .06, k[2] + .1 * med) * smooth(.3, .1, p[0]) * .5); } // 물린 자국이 아문 옅은 점
      // 목 · 가슴의 두꺼운 살갗 — 골은 어둡고 도톰한 데는 밝다. 위에서 받는 빛을 살짝 구워 넣는다
      const shield = L3(.16, 1, smooth(-.16, .42, p[0] + .3 * big + .12 * med)) * smooth(-.66, -.4, p[0]) * smooth(.865, .76, p[0] + .1 * big) * (1 - fk) * L3(1, .6, smooth(.75, 1.25, a)); if (shield > .01) { const h = net(P), up = net([P[0], P[1] + .005, P[2]]), sl = clamp((h - up) * 1.6, -1, 1), pale = smooth(.42, .68, noise(P[0] * 9 + 2, P[1] * 13, P[2] * 13)); let k = mix3(mix3(base.dark, c, .04), mix3(c, base.lite, .16 + .5 * pale * smooth(.1, .4, p[0])), smooth(.06, .58, h)); k = mul(k, 1 + .2 * sl); c = mix3(c, k, shield * .9); }
      c = mix3(c, [160, 136, 106], smooth(-.62, -1.0, vy) * smooth(.2, .32, p[0]) * smooth(.7, .55, p[0]) * .55); // 가슴 밑 누런 살
      for (const [x, sa, sl, L, w, raw, sd] of SCARS) { if (sd * P[2] < -.01 || Math.abs(p[0] - x) > .13) continue; const dy = (a - sa) * R, ca = Math.cos(sl), si = Math.sin(sl), u = (p[0] - x) * si + dy * ca, bend = 1.1 * u * u * (raw ? -1 : 1), v = (p[0] - x) * ca - dy * si - bend, e = Math.abs(u) / (L * .5); if (e > 1.1) continue; const ww = w * (1 - .7 * e * e), on2 = smooth(ww * 1.5, ww * .55, Math.abs(v)) * smooth(1.02, .8, e); c = mix3(c, mul(c, .66), smooth(ww * 3.4, ww * 1.4, Math.abs(v)) * smooth(1.05, .7, e) * .4); c = mix3(c, raw ? [140, 62, 52] : [194, 172, 150], on2 * (raw ? .85 : .7)); }
      c = mix3(c, [124, 114, 108], smooth(.79, .86, p[0]) * .5); // 얼굴은 조금 옅다
      if (tk > 0) { let t = mix3([112, 100, 94], [150, 137, 128], clamp(.5 + med * 1.5 + .3 * n[1])); const g = cell(P[0] / .0082, P[1] / .0074, P[2] / .0074, .95), cr = CREASE.reduce((m2, [q, ax]) => Math.max(m2, bump((p[0] - q[0]) * ax[0] + (p[1] - q[1]) * ax[1] + .25 * p[2] * p[2] / .07, .0085)), 0); t = mul(t, 1 - .2 * smooth(.34, .06, g[0]) + .1 * fine); t = mix3(t, [62, 52, 50], cr * .7 * smooth(-.4, .3, n[1] + n[0])); t = mix3(t, [88, 76, 72], smooth(-.01, -.06, p[1]) * .4); c = mix3(c, t, tk); } // 코주머니 — 오톨도톨한 잿빛 살
      { const wr = Math.sin((p[0] * .55 + p[1] * .84) * 330 + 3 * noise(p[0] * 40, p[1] * 40, 3)), on2 = smooth(.056, .03, len(p[0] - .915, p[1] + .022)) * (p[2] > .03 ? 1 : 0) * (1 - tk); c = mix3(c, mul(c, .5), on2 * smooth(.2, .9, wr) * .8); } // 코 뒤 주름
    } else if (pup) {
      const crimp = noise(P[0] * 96 + 4 * noise(P[0] * 18, P[1] * 18, P[2] * 18), P[1] * 74 + 3 * noise(P[0] * 20 + 5, P[1] * 20, P[2] * 20), P[2] * 74) - .5, curl = fbm([P[0] * 34, P[1] * 40, P[2] * 40 + 5], 2) - .5; c = mul(c, 1 + .8 * crimp + .45 * curl); c = mix3(c, base.lite, smooth(.05, .5, .6 * curl + .8 * crimp) * .5 * smooth(-.4, .9, n[1])); c = mix3(c, [88, 76, 70], smooth(.5, .72, fbm([P[0] * 3 + 5, P[1] * 4, P[2] * 4], 2)) * .2); { const r = folds(S, p) / .0062; c = mul(c, 1 + .3 * clamp(r, -1, 1)); } c = mul(c, 1 + .34 * smooth(.66, .8, p[0])); c = mix3(c, [88, 88, 94], smooth(.86, .93, p[0]) * .8); // 곱슬곱슬한 솜털 · 등에 도는 갈빛
    } else {
      c = mix3(c, [128, 123, 117], smooth(.44, .7, fbm([P[0] * 5 + 7, P[1] * 7, P[2] * 7], 3)) * .3); c = mix3(c, [188, 190, 191], smooth(.5, .78, fbm([P[0] * 13, P[1] * 19, P[2] * 19 + 7], 3) + .3 * fine) * .3); c = mix3(c, [70, 72, 78], smooth(.56, .74, fbm([P[0] * 17 + 4, P[1] * 24, P[2] * 24 + 1], 2)) * smooth(-.3, .5, vy) * .26); // 은회색 — 등이 짙고 배로 갈수록 크림
    }
    c = mul(c, 1 + (bull ? .1 : pup ? .12 : .1) * med + .1 * big + (pup ? .42 : .2) * fur + .07 * fine);
    if (fk > 0) { const q = toLocal(S.blade, p), u = clamp(q[0] / S.bl), w = padW(S, u), on = smooth(-.06, .04, q[0]) * fk, ln = .5 + .5 * Math.cos(q[1] / w * 7.2), fc = bull ? [98, 88, 83] : pup ? [46, 46, 51] : [112, 110, 110]; c = mix3(c, mul(fc, .8 + .34 * ln + .25 * med), on * .8); if (!pup) for (let i = -2; i <= 2; i++) { const y = i * .0168 * S.s, x = S.bl * (1 - .16 * Math.max(0, i * -.33) - .05 * (i * .33) ** 2); c = mix3(c, [34, 29, 27], on * smooth(.0075, .004, Math.abs(q[1] - y)) * smooth(x - .004, x + .004, q[0])); } }
    if (hk > 0) { const q = toLocal(S.hb, p), u = clamp(q[0] / S.hl), w = fanW(S, u), v = q[1] / w, on = smooth(0, .06, q[0]) * hk, ln = .5 + .5 * Math.cos(v * 6.28 * 1.02), fc = bull ? [92, 82, 78] : pup ? [44, 44, 49] : [106, 105, 106]; let m = mix3(mul(fc, .6), mul(fc, 1.16), ln); m = mix3(m, mul(fc, .66), .5 * smooth(.6, 1, u)); c = mix3(c, mul(m, 1 + .3 * med), on * .9); }
    c = mul(c, ao(P, n));
    if (p[0] > .7) {
      const er = bull ? [.735, .07] : [.79, .05]; c = mix3(c, [36, 31, 31], smooth(.012, .005, len(p[0] - er[0], p[1] - er[1])) * (p[2] > .07 ? .85 : 0));
      if (bull) { const q = [p[0] - 1.044, p[1] + .04, p[2] - .031], r = [q[0] * .8 + q[1] * .6, q[1] * .8 - q[0] * .6, q[2]]; c = mix3(c, [26, 21, 21], smooth(1.2, .8, len(r[0] / .017, r[1] / .0145, r[2] / .0088))); }
      else { const nd = len((p[0] - nz[0] - .006) / .028, (p[1] - nz[1]) / .024, p[2] / .034); c = mix3(c, mix3([32, 30, 32], [78, 75, 77], .5 * smooth(.4, .95, n[1])), smooth(1.12, .84, nd) * .92); c = mix3(c, [12, 10, 11], smooth(.0048, .002, Math.abs(p[2] - .015 - .3 * (p[1] - nz[1]))) * smooth(.013, .009, Math.abs(p[1] - nz[1])) * smooth(.975, .985, p[0])); }
      const mx = f.mouth[f.mouth.length - 1][0], dl = f.mDist(p), on = smooth(mx - .004, mx + .01, p[0]) * (1 - tk); c = mix3(c, mul(c, .62), on * smooth(.015, .004, dl) * .55); c = mix3(c, [30, 23, 23], on * smooth(.0056, .0022, dl) * .92);
      const wc = bull ? [.935, -.03] : [.955, .014], wx = (p[0] - wc[0]) / .0135, wy = (p[1] - wc[1]) / .012; if (Math.abs(wx) < 2.8 && Math.abs(wy) < 2.3 && p[2] > .014 && tk < .3) { const d = len(wx - Math.round(wx), wy + .25 * Math.round(wx) - Math.round(wy + .25 * Math.round(wx))); c = mix3(c, pup ? [14, 13, 14] : [44, 37, 36], smooth(.28, .14, d) * .75); }
      const ed = len((p[0] - eye[0] - .002) / 1.25, p[1] - eye[1]); if (p[2] > .04) c = mix3(c, bull ? [98, 95, 97] : pup ? [108, 108, 114] : [62, 62, 68], (bull ? .85 : pup ? .8 : .6) * smooth(S.eye.r * (bull ? 1.6 : 1.95), S.eye.r * 1.15, ed));
      const skin = c; c = paintEye(c, p, eye, S.eye.r, {rim: [10, 9, 10], iris: bull ? [[34, 25, 21], [74, 58, 46]] : pup ? [[34, 30, 32], [92, 84, 86]] : [[20, 15, 14], [56, 45, 42]], pupil: bull ? .62 : pup ? .66 : .72, ax: 1.06, ay: bull ? .84 : .98, shine: 1}); c = mix3(c, skin, smooth(1.24, 1.42, len(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) / S.eye.r)); // 눈꺼풀 그늘로 눈빛이 번지지 않게
    }
    return c;
  };
}
/** 삼각형 줄이기 — 머리를 hk 배로 부풀린 자리로 오차를 재서 얼굴에 삼각형을 더 남긴다(자리 · 법선은 원래 것) */
async function reduce(raw, f, target, hk, x0) {
  await MeshoptSimplifier.ready; const W = new Float32Array(raw.pos.length); for (let v = 0; v < W.length; v += 3) { const k = 1 + (hk - 1) * smooth(x0 - .06, x0 + .1, raw.pos[v]); W[v] = x0 + (raw.pos[v] - x0) * k; W[v + 1] = raw.pos[v + 1] * k; W[v + 2] = raw.pos[v + 2] * k; }
  const [sidx, err] = MeshoptSimplifier.simplify(raw.idx, W, 3, target * 3, .05, ['Prune']), map = new Map(), pos = [], idx = new Uint32Array(sidx.length); sidx.forEach((v, i) => { if (!map.has(v)) { map.set(v, pos.length / 3); pos.push(raw.pos[v * 3], raw.pos[v * 3 + 1], raw.pos[v * 3 + 2]); } idx[i] = map.get(v); });
  let s = 0; const at = (v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]; for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [at(idx[t]), at(idx[t + 1]), at(idx[t + 2])]; s += Math.sign(dot(crossV(sub(b, a), sub(c, a)), grad(f, a))); } if (s < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  const nor = []; for (let v = 0; v < pos.length; v += 3) nor.push(...grad(f, [pos[v], pos[v + 1], pos[v + 2]], .0035)); return {pos, idx, nor, err};
}
const RES = 12;
const strips = (S) => (out) => { const N = S.size, a = S.pup ? [30, 27, 27] : [58, 48, 42], b = S.pup ? [96, 90, 88] : S.bull ? [168, 154, 136] : [206, 200, 190]; for (let y = N - RES; y < N; y++) for (let x = 0; x < N; x++) { const c = mix3(a, b, smooth(0, .5, x / N)), o = (y * N + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); } };
function whiskers(S, f, bones, mesh, wts, sag) {
  const N = S.size, ROW = (N - 6) / N, bi = bones.findIndex((b) => b.name === 'spine_0'), hit = hitOf(f), rows = S.pup ? 2 : 3, cols = S.pup ? 3 : 4, wc = S.bull ? [.955, -.012] : [.978, .032];
  const one = (sg, root, d, L, rr) => { const s = nrm(crossV(d, [0, 1, 0])), u = crossV(s, d), base = mesh.P.length / 3, ring = [0, 1, 2].map((i) => { const a = i / 3 * Math.PI * 2; return [0, 1, 2].map((q) => root[q] + (s[q] * Math.cos(a) + u[q] * Math.sin(a)) * rr); }), mid = addV(addV(root, d, L * .55), [0, -.004, 0]), tip = addV(addV(root, d, L), [-.006, -.018, 0]), ring2 = ring.map((q) => [0, 1, 2].map((i) => mid[i] + (q[i] - root[i]) * .6)), M = (q) => [q[0], q[1], q[2] * sg];
    for (const [q, t] of [...ring.map((q) => [q, 0]), ...ring2.map((q) => [q, .5]), [tip, .98]]) { mesh.P.push(...M(q)); mesh.N.push(...M(nrm(addV(sub(q, root), [0, .6, .2], .004)))); mesh.UV.push((4 + t * (N - 8)) / N, ROW); wts.push(sag([[bi, 1]], root)); }
    for (let i = 0; i < 3; i++) { const q = (i + 1) % 3, F = (a, b2, c) => sg > 0 ? mesh.I.push(base + a, base + b2, base + c) : mesh.I.push(base + a, base + c, base + b2); F(i, q, 3 + i); F(q, 3 + q, 3 + i); F(3 + i, 3 + q, 6); } };
  for (const sg of [1, -1]) for (let r = 0; r < rows; r++) for (let j = 0; j < cols; j++) { const x = wc[0] - j * .0135 - r * .003, y = wc[1] - r * .012, b = hit([x, y, .3], [0, 0, -1]), L = (S.bull ? .06 : S.pup ? .085 : .075) * (.6 + .4 * hash(r, j, 1)) * (j === cols - 1 ? 1.2 : 1), d = nrm([.14 - j * .22, -.36 - r * .12 + .25 * hash(j, r, 2), .9]); one(sg, addV(b, d, -.005), d, L, S.bull ? .0014 : .0015); }
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), prof = tube(S.P); { let z = .32; while (prof([S.eye.p[0], S.eye.p[1], z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * S.eye.sink; }
  const h = .0062, f = makeSdf(S), raw = surface(f, h, [-1.06, -.36, -h * 74], [1.1, .3, h * 74]), {pos, idx, nor, err} = await reduce(raw, f, S.tris, S.bull ? 1.7 : S.pup ? 2.3 : 1.7, .74);
  const bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE), side = (a) => [a, a.map((n) => n.replace('_L', '_R'))], chest = bones.findIndex((b) => b.name === 'spine_2');
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: sw, iters: S.bull ? 16 : 9, keepOf: (p) => p[0] > .8 || p[0] < -.8 ? .9 : S.bull ? .4 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'paw_L', 'blade_L']), d: f.fore, pts: [S.S, S.E, S.W, S.T1, S.T2], soft: [.03, .025, .04], gate: (p) => p[0] > S.S[0] - .5 && p[0] < S.S[0] + .22 ? smooth(S.S[2] - .02, S.S[2] + .05, p[2]) : 0, w: .03},
    {names: side(['leg_L', 'ankle_L', 'toe_L']), d: f.hind, pts: [S.Hp, S.Kn, S.HT1, S.HT2], soft: [.03, .045], gate: (p) => p[0] < -.6 ? smooth(0, .03, p[2]) : 0, w: .022},
  ]});
  /** 코주머니의 늘어짐 — 끝으로 갈수록 가슴 뼈를 조금 따른다(고개를 들면 처지고 돌리면 늦게 온다) */
  const sag = (w, p) => { if (!S.bull || p[0] < .9) return w; const k = .1 * smooth(.92, 1.03, p[0]) * smooth(.1, -.02, p[1]) * smooth(.012, -.002, f.trunk([p[0], p[1], Math.abs(p[2])])); return k < .004 ? w : [...w.map(([i, v]) => [i, v * (1 - k)]), [chest, k]].sort((a, b) => b[1] - a[1]).slice(0, 4); };
  const mesh = unwrap(pos, nor, idx, S.size, {HX: S.bull ? .79 : .74, headK: S.bull ? 1.9 : 2.2, reserve: RES}), wts = mesh.src.map((v) => sag(top4(W, nb, v), [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]])), png = await paintTexture(mesh, painter(S, f), S.size, strips(S)); whiskers(S, f, bones, mesh, wts, sag);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: S.pup ? .92 : S.bull ? .74 : .6, textureSize: S.size, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/cape/elephant-seal-build.mjs)', source: 'proportions by eye from credited photos; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, 'sole', r.sole.toFixed(3), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
