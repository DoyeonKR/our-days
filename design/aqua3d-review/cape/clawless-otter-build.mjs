// 아프리카민발톱수달(Aonyx capensis) — 성체 · 어린 것 · 새끼(2026-12-31). 강 수달 빌더와 뼈 이름만 같고(ottermotion.ts 를 그대로 탄다) 몸 윤곽 · 머리 · 손 · 무늬는 사진에서 새로 쟀다.
// 사진에서 잰 비율: 꼬리 = 전체의 .375 · 허리 깊이 = 머리+몸 길이의 .28 · 등은 허리 위가 가장 높다 · 코 ~ 귀 = 머리+몸의 .165 · 눈은 코 ~ 귀의 .4 · 눈 사이 = 뺨 폭의 .47 · 주둥이 폭 = 뺨 폭의 .62 · 코판 폭 = 뺨 폭의 .42
//   흰빛 경계: 코 옆 → 눈 바로 밑 → 귀 밑 → 목 옆 → 앞다리 위(뺨에서 또렷하고 가슴으로 갈수록 번진다). 앞발은 물갈퀴 · 발톱 없는 손가락 다섯, 뒷발은 발가락 반까지 물갈퀴.
// 짓는 자세: 네 발로 선 자세(머리 +X). 관절 22개는 galapagos/sculpt/otter-build.mjs 와 같은 이름 · 순서.
// node design/aqua3d-review/cape/clawless-otter-build.mjs [키…] [--out 폴더]      (기본 폴더는 design/aqua3d-review/out/clawless_otter — 게임 폴더에 바로 쓰지 않는다)
import {L3, len, nrm, smin, smax, roundCone, ellipsoid, grad, surface, paintTexture, writeModel, mix3, addV, crossV, frame, toLocal, tube, spineWeights, skinWeights, top4, hitOf, aoOf, noise, fbm, clamp, smooth} from '../galapagos/sculpt/deps.mjs';
import {simplifyWarp, unwrapClear, stretch, pathSd, lay, wetEye, hash} from './soft-kit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'design/aqua3d-review/out/clawless_otter', K = 'clawless_otter', KEYS = args.length ? args : [K, 'juv_' + K, 'fry_' + K], mul = (c, k) => c.map((v) => v * k), GROUND = -.31;

/* ── 몸 윤곽 [x, 윗선, 아랫선, 반폭, 초타원] 꼬리 끝 → 코. 두 표는 줄마다 같은 부위다(나이로 섞는다) ── */
const ADULT = [[-1, -.002, -.011, .0055, 2], [-.965, .007, -.0175, .0125, 2], [-.89, .019, -.029, .025, 2], [-.78, .033, -.042, .042, 2], [-.64, .047, -.054, .058, 2], [-.5, .066, -.067, .078, 2], [-.38, .094, -.084, .1, 2], [-.29, .126, -.106, .123, 2], [-.2, .158, -.134, .145, 2], [-.1, .18, -.156, .16, 2.05], [.02, .188, -.168, .166, 2.1], [.15, .18, -.172, .165, 2.1], [.28, .163, -.168, .158, 2.1], [.4, .147, -.156, .149, 2.1],
  [.5, .138, -.138, .138, 2.05], [.59, .134, -.112, .126, 2], [.67, .137, -.085, .115, 2], [.735, .145, -.062, .108, 2], [.79, .15, -.045, .104, 2.05], [.84, .146, -.031, .096, 2.05], [.88, .132, -.018, .082, 2.1], [.915, .113, -.008, .072, 2.2], [.945, .099, -.002, .065, 2.3], [.97, .089, .004, .0585, 2.35], [.988, .079, .014, .049, 2.3], [.998, .066, .03, .033, 2.1], [1.002, .055, .04, .012, 2]];
const PUP = [[-1, -.002, -.012, .0055, 2], [-.965, .008, -.02, .0145, 2], [-.88, .024, -.036, .032, 2], [-.76, .042, -.052, .052, 2], [-.63, .062, -.066, .073, 2], [-.51, .09, -.084, .097, 2], [-.41, .122, -.107, .123, 2], [-.32, .152, -.134, .148, 2], [-.22, .173, -.157, .166, 2], [-.1, .184, -.17, .175, 2.05], [.02, .183, -.174, .177, 2.1], [.12, .175, -.172, .172, 2.1], [.22, .164, -.162, .162, 2.1], [.31, .156, -.145, .152, 2.1],
  [.39, .155, -.124, .145, 2.05], [.46, .162, -.1, .142, 2], [.53, .177, -.076, .145, 2], [.6, .194, -.056, .151, 2], [.67, .206, -.042, .153, 2.05], [.74, .205, -.032, .146, 2.05], [.81, .187, -.025, .121, 2.05], [.865, .158, -.018, .098, 2.1], [.91, .128, -.01, .082, 2.2], [.95, .109, 0, .069, 2.3], [.98, .094, .012, .053, 2.3], [.996, .077, .03, .035, 2.1], [1.002, .063, .042, .012, 2]];
/** 흰빛 경계선 [성체 x, y, 새끼 x, y] — 코 옆에서 가슴까지 */
const LINE = [[1.01, .05, 1.01, .056], [.985, .055, .982, .062], [.96, .061, .95, .068], [.93, .065, .91, .071], [.9, .0655, .87, .072], [.868, .069, .82, .079], [.84, .073, .76, .088], [.8, .069, .69, .09], [.745, .054, .6, .074], [.66, .026, .5, .04], [.56, -.01, .42, .002], [.46, -.05, .34, -.044], [.36, -.098, .26, -.094], [.26, -.16, .16, -.16]];
function spec(key) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .4 : 0, m = (a, b) => L3(a, b, g), kd = g === 1 ? 2 : g ? 1 : 0;
  const P = ADULT.map((r, i) => r.map((q, k) => m(q, PUP[i][k]))), slim = kd === 1 ? 1 : 0; // 어린 것 — 아직 살이 덜 붙어 허리가 가늘고 꼬리가 가늘다
  for (const r of P) { const b = slim * smooth(-.6, -.2, r[0]) * smooth(.62, .4, r[0]), t = slim * smooth(-.2, -.4, r[0]); r[1] *= 1 - .07 * b - .1 * t; r[2] *= 1 - .09 * b - .1 * t; r[3] *= 1 - .09 * b - .12 * t; }
  const line = LINE.map((r) => [m(r[0], r[2]), m(r[1], r[3])]).reverse(), thin = 1 - .08 * slim;
  const toes = (c, n) => { // 발가락 다섯 — 안쪽(i = -2)이 엄지. 뿌리 · 마디 · 끝
    const fore = n === 'f', L = (fore ? [.062, .091, .101, .096, .079] : [.07, .1, .113, .109, .088]).map((v) => v * m(1, .84)), gap = m(fore ? .0162 : .0176, fore ? .0165 : .0176), r0 = m(fore ? .0104 : .0116, .0116);
    return L.map((l, j) => { const i = j - 2, a = i * (fore ? .2 : .165) + (fore ? .05 : .08), v = [Math.cos(a), Math.sin(a)], o = [c[0] + (fore ? (i === -2 ? -.006 : .008) : .012) - .003 * i * i, c[2] + i * gap], at = (t, y) => [o[0] + v[0] * l * t, y, o[1] + v[1] * l * t]; return {i, l, r: r0, a: at(0, GROUND + .021), m: at(.52, GROUND + (fore ? .0205 : .0175)), b: at(1, GROUND + r0 * .92), v}; });
  };
  const fc = [m(.474, .362), GROUND + .02, m(.12, .124)], hc = [m(-.082, -.152), GROUND + .02, m(.132, .138)];
  return {key, g, kd, P, m, line, pale: (x) => { if (x <= line[0][0]) return line[0][1]; let i = 0; while (i < line.length - 2 && x > line[i + 1][0]) i++; return L3(line[i][1], line[i + 1][1], smooth(line[i][0], line[i + 1][0], x)); },
    fore: {S: [m(.47, .35), m(-.02, -.02), m(.088, .092)], E: [m(.415, .3), m(-.145, -.15), m(.124, .126)], W: [m(.452, .34), m(-.258, -.262), m(.12, .122)], rS: m(.082, .08) * thin, rE: m(.057, .057) * thin, rW: m(.037, .039) * thin, c: fc, L: m(.092, .078), toes: toes(fc, 'f'), n: 'f'},
    hind: {S: [m(-.1, -.17), m(-.01, -.01), m(.082, .086)], E: [m(-.022, -.1), m(-.135, -.138), m(.136, .138)], W: [m(-.122, -.19), m(-.24, -.24), m(.13, .134)], rS: m(.112, .108) * thin, rE: m(.073, .072) * thin, rW: m(.039, .04) * thin, c: hc, L: m(.113, .095), toes: toes(hc, 'h'), n: 'h'},
    eye: {x: m(.905, .874), y: m(.0865, .101), r: m(.0138, .0172)}, ear: {x: m(.79, .7), y: m(.094, .122), r: m(.0225, .027)}, nose: {x: m(.992, .992), y: m(.0615, .07), w: m(.0427, .0385), h: m(.0195, .018)},
    mouth: [[m(.997, .996), m(.0245, .03)], [m(.978, .976), m(.0125, .0195)], [m(.95, .946), m(.0085, .014)], [m(.922, .912), m(.0125, .016)], [m(.9, .885), m(.02, .0215)], [m(.886, .868), m(.0285, .028)]]};
}
function makeSdf(S) {
  const g = S.g, m = S.m, bodyT = tube(S.P), torso = (p) => bodyT(p);
  const legBone = (p, l, hind) => { let d = roundCone(p, l.S, l.E, l.rS, l.rE); d = smin(d, roundCone(p, l.E, l.W, l.rE * .96, l.rW), .03);
    if (hind) d = smin(d, ellipsoid(p, [l.S[0] + .012, l.S[1] - .05, l.S[2] + .02], [.128, .128, .08]), .055); else d = smin(d, ellipsoid(p, [l.S[0] - .014, l.S[1] - .03, l.S[2] + .008], [.098, .108, .062]), .05); return d; };
  const paw = (p, l) => {
    const hind = l.n === 'h', c = l.c; let d = smin(roundCone(p, l.W, [c[0] - .012, c[1] + .006, c[2]], l.rW, l.rW * .74), ellipsoid(p, [c[0] - .002, GROUND + .019, c[2]], [m(.047, .043), .0195, m(.043, .043)]), .02); // 손등 · 손바닥
    for (const t of l.toes) { const e = Math.min(roundCone(p, t.a, t.m, t.r * 1.05, t.r * .92), roundCone(p, t.m, t.b, t.r * .92, t.r * (hind ? .8 : .96))); d = smin(d, e, .005); } // 손가락 — 끝이 뭉툭한 살(앞발은 발톱이 없다)
    if (hind) { // 물갈퀴 — 발가락 길이의 반까지, 앞선은 오목
      const q = [p[0] - c[0] + .018, p[2] - c[2]], rr = len(q[0], q[1]), an = Math.atan2(q[1], q[0]) - .06; if (q[0] > 0 && Math.abs(an) < .72) { const k = clamp((an + .5) / .25 - Math.floor((an + .5) / .25)); d = smin(d, Math.max(Math.abs(p[1] - GROUND - .0115) - .0052, rr - (l.L * .74 + .018) + .02 * Math.sin(Math.PI * k), (Math.abs(an) - .52) * rr), .006); }
    }
    return smax(d, GROUND - p[1], .005);
  };
  const limb = (p, l, hind) => smin(legBone(p, l, hind), p[1] < -.18 ? paw(p, l) : 1, .014);
  const N = S.nose, eye = S.eye, r = eye.r, E = (() => { let z = .3; const cheek = (p) => smin(torso(p), ellipsoid(p, [eye.x - .03, .03, m(.052, .062)], [.075, .05, .044]), .035); while (cheek([eye.x, eye.y, z]) > 0 && z > 0) z -= .0004; z -= r * .1; const o = [eye.x, eye.y, z], n = nrm(grad(cheek, o, .016)); const F = frame(o, [1, 0, -n[0] / n[2]], [0, 1, -n[1] / n[2]]); if (F.C[2] < 0) F.C = F.C.map((v) => -v); return F; })();
  const browZ = (() => { let z = .3; while (smin(torso([eye.x - r * .3, eye.y + r * 1.3, z]), 1, .01) > 0 && z > 0) z -= .0004; return z; })();
  const earF = (() => { let z = .3; while (torso([S.ear.x, S.ear.y, z]) > 0 && z > 0) z -= .0004; return frame([S.ear.x, S.ear.y + .004, z + .004], [.62, .06, .78], [-.18, 1, .2]); })(), mouth = pathSd(S.mouth);
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])], x = p[0]; let d = torso(p);
    if (x > .12 && x < .7) d = smin(d, limb(p, S.fore, false), .05);
    if (x > -.4 && x < .14) d = smin(d, limb(p, S.hind, true), .06);
    if (Math.abs(d) < .04) { const a = Math.atan2(p[1], p[2]), body = smooth(m(.8, .68), m(.62, .5), x) * smooth(-.97, -.8, x); d -= body * (g === 1 ? .009 : .0035) * (noise(x * 11 + 3, a * 7, 2) * .6 + noise(x * 24, a * 15, 6) * .4 - .5); } // 털 다발의 굴곡
    if (x > m(.6, .5)) {
      d = smin(d, ellipsoid(p, [eye.x - m(.055, .07), .022, m(.055, .07)], [m(.07, .085), .05, m(.044, .058)]), .035); // 뺨 — 넓적한 머리
      d = smin(d, ellipsoid(p, [m(.955, .945), m(.037, .042), m(.0395, .042)], [m(.037, .037), m(.0285, .029), m(.0335, .034)]), .013); // 수염 볼
      d = smin(d, ellipsoid(p, [m(.948, .942), m(.0105, .0125), 0], [m(.0465, .0465), .0195, m(.046, .046)]), .017); // 아래턱 — 윗입술에 닿아 입이 다물린다
      d = smin(d, ellipsoid(p, [eye.x - r * .3, eye.y + r * 1.25, browZ - r * .75], [r * 1.9, r * .8, r * .8]), .014); // 눈두덩
      d = smin(d, ellipsoid(p, [N.x, N.y, 0], [.0165, N.h, N.w]), .006); // 넓은 코판
      d = smax(d, -ellipsoid(p, [N.x + .013, N.y - .001, N.w * .5], [.0105, .0062, .009]), .003); d = smax(d, -ellipsoid(p, [N.x + .004, N.y - .003, N.w * .98], [.009, .0036, .0065]), .003); // 콧구멍 — 옆으로 쉼표처럼 째졌다
      if (p[2] < .02) d += .0045 * smooth(.0055, .001, p[2]) * smooth(N.x - .012, N.x, x) * smooth(N.y - N.h + .002, N.y - N.h - .004, p[1]) * smooth(S.mouth[0][1] - .004, S.mouth[0][1] + .002, p[1]); // 인중
      const [gd, gu] = mouth(x, p[1]); d += .0034 * smooth(.0085, .0012, gd) * smooth(1, .8, gu); // 입 금
      const q = toLocal(E, p), rr = len(q[0], q[1] * 1.08), hood = clamp(q[1] / r);
      if (rr < r * 3 && Math.abs(q[2]) < .05) { d = smax(d, -(len(q[0], q[1], q[2] - .003) - r * 1.1), .005); d = Math.min(d, len(q[0], q[1], q[2] + r * .72) - r * 1.3); d = smin(d, len(rr - r * 1.24, (q[2] + .0006 - .0012 * hood) * .85) - (.0038 + .0004 * hood), .006); } // 눈구멍 · 눈알 · 눈꺼풀
      const e = toLocal(earF, p), R = S.ear.r; if (len(e[0], e[1], e[2]) < R * 2.6) { let er = ellipsoid(e, [-R * .05, 0, 0], [R * .56, R, R * .92]); er = smax(er, -ellipsoid(e, [R * .58, -R * .06, 0], [R * .52, R * .62, R * .56]), .006); d = smin(d, er, .011); }
    }
    return d;
  };
  return Object.assign(f, {torso, fore: (p) => limb(p, S.fore, false), hind: (p) => limb(p, S.hind, true), E, earF, browZ, mouth, cy: (x) => { const R = S.P; let i = 0; while (i < R.length - 2 && x > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], t = clamp((x - a[0]) / (b[0] - a[0])); return [(L3(a[1], b[1], t) + L3(a[2], b[2], t)) / 2, (L3(a[1], b[1], t) - L3(a[2], b[2], t)) / 2, L3(a[3], b[3], t)]; }});
}
const SPINE = ['spine_0', 'neck_1', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'tail_2', 'tail_3', 'tail_4'];
function skeleton(S) {
  const m = S.m, at = [[m(.79, .67), m(.05, .07)], [m(.665, .54), m(.02, .03)], [m(.5, .38), 0], [m(.29, .2), -.004], [m(.09, .02), .004], [m(-.1, -.17), m(.008, .004)], [m(-.26, -.35), m(.01, .004)], [m(-.44, -.51), 0], [m(-.62, -.67), -.004], [m(-.8, -.83), -.005]];
  const B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, l] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`], S.fore], ['spine_4', [`leg_${s}`, `knee_${s}`, `ankle_${s}`], S.hind]]) [l.S, l.E, l.W].forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'tail_2', 'tail_3', 'tail_4', 'paw_L', 'paw_R', 'leg_L', 'leg_R', 'knee_L', 'knee_R', 'ankle_L', 'ankle_R'].map((n) => B.find((b) => b.name === n));
}

/* ── 칠하기 ── */
const COL = [{back: [66, 53, 46], side: [85, 70, 60], low: [116, 99, 86], pale: [236, 229, 217], cream: [212, 198, 176], silver: [182, 170, 156], hand: [78, 64, 60], tip: [124, 102, 95]},
  {back: [92, 78, 69], side: [110, 95, 84], low: [136, 120, 107], pale: [230, 223, 210], cream: [210, 197, 176], silver: [186, 174, 158], hand: [96, 80, 74], tip: [138, 116, 108]},
  {back: [126, 113, 101], side: [142, 129, 116], low: [166, 154, 141], pale: [241, 237, 229], cream: [226, 218, 205], silver: [200, 191, 179], hand: [124, 105, 98], tip: [160, 136, 127]}];
/** 수염 뿌리 — [x, y, 줄] 성체 자리. 털구멍 점도 같은 자리에 찍는다 */
const PORES = [[.971, .049, 0], [.957, .052, 0], [.942, .052, 0], [.927, .05, 0], [.975, .037, 1], [.962, .039, 1], [.947, .04, 1], [.932, .038, 1], [.918, .037, 1], [.968, .026, 2], [.954, .027, 2], [.94, .027, 2], [.926, .026, 2]];
const pores = (S) => PORES.map(([x, y, r]) => [S.m(x, 1 - (1 - x) * 1.12), S.m(y, y * .98 + .0065), r]);
function painter(S, f) {
  const {kd, m} = S, browZ = f.browZ, C = COL[kd], ao = aoOf(f), E = f.E, eye = S.eye, r = eye.r, N = S.nose, por = pores(S);
  /** 털 — 결(u)을 따라 누운 다발과 가는 가닥. 돌려주는 값 [밝기, 끝 빛] */
  const fur = (u, v, sd, q) => { // q 는 촘촘함(1 = 몸, 얼굴은 2.4) — 결을 따라 길고 가로로 가는 가닥 세 겹, 다발 사이의 어두운 틈, 군데군데 밝은 털끝
    const vv = v + .028 / q * (noise(u * 6 * q, v * 9 * q, sd + 9) - .5) + .008 / q * (noise(u * 17 * q, v * 26 * q, sd + 11) - .5), a = noise(u * 30 * q, vv * 125 * q, sd) - .5, b = noise(u * 52 * q, vv * 240 * q, sd + 3) - .5, d = noise(u * 15 * q, vv * 62 * q, sd + 5) - .5, gap = smooth(.09, .0, Math.abs(d)), [s, t, id] = lay(u, vv, .03 / q, .0064 / q, sd);
    return [1 + .22 * a + .34 * b + .1 * d - .07 * gap - (q > 1.5 ? .1 : .17) * smooth(.6, 1, t) + (q > 1.5 ? .02 : .13) * smooth(.3, .85, s) * smooth(.8, .1, t) + .1 * (id - .5), clamp(.6 * smooth(.1, .42, b + .45 * a) + .8 * smooth(.4, .9, s) * smooth(1, .2, t) * smooth(.62, .95, id))]; };
  /** 다리 둘레를 도는 거리 — 다리 축(어깨 → 팔꿈치 → 손목)에서 잰 각. 결이 나이테처럼 겹치지 않게 */
  const legV = (l, [x, y, z]) => { const up = y > l.E[1], a = up ? l.S : l.E, b = up ? l.E : l.W, t = clamp((y - a[1]) / (b[1] - a[1])), cx = L3(a[0], b[0], t), cz = L3(a[2], b[2], t) - .012; return Math.atan2(z - cz, x - cx) * L3(up ? l.rS : l.rE, up ? l.rE : l.rW, t); };
  return (P, n) => {
    const sg = P[2] < 0 ? -1 : 1, p = [P[0], P[1], Math.abs(P[2])], [x, y, z] = p, dt = f.torso(p), fr = x > .12 && x < .72, hd = x > -.42 && x < .16, dF = fr ? f.fore(p) : 9, dH = hd ? f.hind(p) : 9, lg = Math.max(smooth(.004, .045, dt - Math.max(0, dF)), smooth(.004, .045, dt - Math.max(0, dH)));
    const l = x > .13 ? S.fore : S.hind, [cy, hh, hw] = f.cy(x), th = Math.atan2(z / Math.max(.01, hw), -(y - cy) / Math.max(.01, hh)), R = .5 * (hh + hw), v = (Math.PI - th) * R * sg, big = fbm([P[0] * 3.2 + 2, P[1] * 3.6, P[2] * 3.2], 3) - .5, med = fbm([P[0] * 12, P[1] * 12 + 5, P[2] * 12], 3) - .5, nib = noise(P[0] * 110, P[1] * 110, P[2] * 110) - .5, head = smooth(m(.68, .54), m(.8, .68), x);
    // 털 결 — 몸은 머리에서 꼬리로, 다리는 아래로. 얼굴 털은 짧고 가늘다
    const wool = kd === 2, bodyF = fur(-x, v, 3, wool ? 1.15 : 1), legF = lg > 0 ? fur(-y, legV(l, p) * sg, 17, 1.1) : bodyF, faceF = head > 0 ? fur(-x, v, 29, 2.3) : bodyF;
    let k = L3(bodyF[0], legF[0], lg), tip = L3(bodyF[1], legF[1], lg); k = L3(k, faceF[0], head); tip = L3(tip, faceF[1], head);
    const vy = (y - cy) / Math.max(.02, hh) + .55 * big + .15 * med; let c = mix3(C.low, C.side, smooth(-1.05, -.4, vy)); c = mix3(c, C.back, smooth(-.15, .8, vy)); c = mix3(c, mix3(C.side, C.back, .55 + big), lg * .9);
    c = mix3(c, mul(C.back, .82), .55 * smooth(-.45, -.95, x)); // 꼬리 끝으로 갈수록 짙다
    // 흰빛 — 경계는 털 다발마다 들쭉날쭉하게 1.5 ~ 3cm 번진다(1cm = .0153). 앞다리는 앞면 위쪽까지, 앞다리 뒤로는 배 가운데만(팔을 들어도 겨드랑이가 희게 드러나지 않게)
    const front = x > .3 ? smooth(.02, .5, n[0]) : 0, ly = S.pale(x), lip = smooth(m(.925, .9), m(.965, .95), x), soft = L3(L3(.026, .0135, smooth(m(.62, .5), m(.8, .7), x)), .006, lip), lock = noise(-x * 21 + 7, v * 74, 41) - .5, wisp = noise(-x * 34, v * 210, 43) - .5, dy = y - ly + soft * (1.5 * lock + 1.15 * wisp + 1.1 * med + .3 * nib) + .012 * (k - 1) * (1 - lip), pit = smooth(S.fore.S[0] - .005, S.fore.S[0] - .075, x) * smooth(.052, .1, z + .03 * med), pale = smooth(soft, -soft, dy) * (1 - pit) * (1 - smooth(S.fore.S[0] + .1, S.fore.S[0] + .045, x) * smooth(.5, .8, Math.abs(n[2]) + .3 * med) * smooth(-.15, -.09, y)) * smooth(m(.13, .06), m(.3, .22), x) * (1 - lg * smooth(L3(.02, -.09, front), L3(-.04, -.2, front), y + .05 * med)), chest = smooth(m(.72, .6), m(.4, .3), x), w0 = mix3(mix3(C.pale, C.cream, clamp(.25 + 1.3 * big + .25 * smooth(.02, -.02, y - .02) * head)), mix3(C.low, C.cream, .7), .32 * chest);
    c = mix3(c, w0, pale); const kk = 1 + (k - 1) * L3(1, .55, pale); c = mul(c, kk * (1 + .16 * med + .12 * big));
    // 은빛 털끝 — 머리 · 목 · 등. 젖은 등에는 빛 줄
    const top = smooth(-.2, .55, vy); c = mix3(c, C.silver, tip * (1 - pale) * L3(.16, L3(.32, .5, head), top) * (1 - .6 * lg)); c = mix3(c, C.silver, head * (1 - pale) * .16 * smooth(-.1, .3, med + .1)); if (kd < 2) c = mix3(c, [214, 206, 196], .55 * smooth(.82, .98, tip) * smooth(.55, .7, noise(P[0] * 14, P[1] * 14, P[2] * 14 + 4)) * top * (1 - head) * (1 - pale));
    if (wool) c = mix3(c, C.silver, .18 * smooth(.45, .75, fbm([P[0] * 30, P[1] * 30, P[2] * 30], 3)));
    /* ── 얼굴 ── */
    if (head > 0) {
      const lore = len((x - L3(eye.x, N.x, .48)) / m(.034, .042), (y - L3(eye.y, N.y, .42) - .003) / .0125) + .5 * med; c = mix3(c, mul(C.back, kd === 2 ? .72 : .62), .75 * smooth(1.15, .45, lore) * (1 - .9 * pale)); // 눈과 코 사이의 짙은 얼룩
      const br = len((x - eye.x - .006) / .017, (y - eye.y - r * 2.25) / .0055) + .4 * nib; c = mix3(c, C.cream, .5 * smooth(1.2, .4, br) * smooth(browZ - r * 1.6, browZ - r * .8, z)); // 눈 위 옅은 점
      const e = toLocal(f.earF, p), R2 = S.ear.r, er = len(e[1] / R2, e[2] / (R2 * .9)); if (len(e[0], e[1], e[2]) < R2 * 1.7) { const inn = smooth(.8, .5, er) * smooth(-R2 * .3, R2 * .1, e[0]); c = mix3(c, C.cream, .38 * smooth(-.6, .5, e[1] / R2) * smooth(.62, .85, er) * smooth(1.25, 1.02, er) * smooth(-R2 * .1, R2 * .25, e[0])); c = mix3(c, mix3([44, 33, 30], [94, 74, 66], clamp(.35 + e[1] / R2 * .5 + .8 * nib)), inn * .9); }
      // 입 · 턱
      const [gd, gu] = f.mouth(x, y), on = smooth(1, .82, gu); const lip = 1 - .45 * smooth(-.35, -.8, n[1]); c = mix3(c, mul(c, .74), on * smooth(.0095, .003, gd) * .55 * lip); c = mix3(c, [58, 38, 35], on * smooth(.0032, .0012, gd) * .85 * lip);
      for (const [px, py] of por) { const d = len(x - px, y - py); if (d < .004) c = mix3(c, [112, 92, 78], .5 * smooth(.0024, .0012, d) * (z > .015 ? 1 : 0)); }
      // 코판 — 넓은 회갈색 · 분홍기 도는 맨살, 잔 돌기, 위는 하늘빛으로 젖었다
      const nd = len((x - N.x - .004) / .025, (y - N.y) / (N.h * .98), z / (N.w * 1.0)) + .06 * nib, on2 = smooth(1.07, .93, nd) * smooth(N.x - .013, N.x - .007, x); if (on2 > 0) { const peb = noise(P[0] * 330, P[1] * 330, P[2] * 330); let q = mix3(kd === 2 ? [110, 92, 91] : [88, 76, 75], kd === 2 ? [172, 146, 142] : [150, 130, 126], clamp(.3 + .6 * (peb - .3) + .35 * n[1])); q = mix3(q, [214, 212, 214], .42 * smooth(.45, .85, n[1]) * smooth(.3, .6, peb)); const hole = Math.min(len((y - N.y + .001) / .0068, (z - N.w * .53) / .0098), len((y - N.y + .003) / .0038, (z - N.w * .92) / .0075)); q = mix3(q, [18, 12, 13], smooth(1.15, .7, hole) * smooth(N.x - .006, N.x + .002, x)); c = mix3(c, q, on2); }
      if (z < .004 && x > N.x - .012 && y < N.y - N.h) c = mix3(c, [66, 44, 40], .7 * smooth(.0028, .0008, z) * smooth(S.mouth[0][1] - .002, S.mouth[0][1] + .003, y)); // 인중
      const q = toLocal(E, p), rr = len(q[0], q[1] * 1.08) / r; if (rr < 2.6 && z > .02) { // 눈 — 짙은 눈꺼풀, 앞 구석의 눈물 고랑
        c = mix3(c, mul(C.back, .72), .55 * smooth(1.8, 1.35, rr)); c = mix3(c, [34, 24, 22], smooth(1.42, 1.26, rr) * .9); c = mix3(c, [150, 126, 112], .5 * smooth(.08, .02, Math.abs(rr - 1.48)) * smooth(.2, -.5, q[1] / r)); c = mix3(c, [12, 9, 9], smooth(1.15, 1.07, rr)); c = mix3(c, [34, 25, 23], .7 * smooth(.0034, .0012, Math.abs(q[1] + .3 * r + .5 * (q[0] - r))) * smooth(r * 1.1, r * 1.25, q[0]) * smooth(r * 1.9, r * 1.5, q[0]));
        c = wetEye(c, q[0], q[1], r * 1.04, {iris: [[[36, 21, 13], [112, 70, 42]], [[36, 23, 16], [106, 72, 48]], [[28, 22, 22], [84, 66, 58]]][kd], pupil: [.58, .62, .68][kd], sky: .2});
      }
    }
    /* ── 손 · 발 ── */
    const pw = lg * smooth(GROUND + .078, GROUND + .034, y + .012 * nib + .03 * med); if (pw > 0) {
      const hind = l.n === 'h'; let best = 9, al = 0, tt = l.toes[0]; for (const t of l.toes) { const ax = t.b[0] - t.a[0], az = t.b[2] - t.a[2], uu = ax * ax + az * az, u = clamp(((x - t.a[0]) * ax + (z - t.a[2]) * az) / uu, 0, 1.2), d = len(x - t.a[0] - ax * u, z - t.a[2] - az * u); if (d < best) { best = d; al = u; tt = t; } }
      const under = smooth(-.25, -.65, n[1]), on = smooth(-.15, .22, al), side = best / tt.r, wr = noise(al * tt.l * 260, side * 1.5, tt.i * 7 + l.L * 90 + sg), sk = clamp(.35 + 1.5 * (fbm([P[0] * 36, P[1] * 36, P[2] * 36], 3) - .5) + .25 * n[1]); let q = mix3(C.hand, C.tip, clamp(sk * .8 + .6 * smooth(.7, 1, al))); q = mul(q, .9 + .24 * wr); // 마디 주름
      q = mul(q, 1 - .2 * smooth(.45, .52, al) * smooth(.59, .52, al)); if (hind) { q = mul(q, .84); q = mix3(q, mix3([96, 72, 66], [138, 106, 96], sk), .8 * smooth(.85, 1.25, side) * on); } q = mix3(q, mul(C.hand, .5), .7 * smooth(.8, 1.02, side) * smooth(hind ? 1.35 : 1.7, 1.05, side) * on);
      if (hind && Math.abs(tt.i) < 2) q = mix3(q, [196, 178, 158], .7 * smooth(.99, 1.03, al) * smooth(.6, .35, side) * smooth(0, .4, n[1])); // 뒷발 가운데 셋만 흔적뿐인 발톱
      if (under > 0) q = mix3(q, mix3([124, 94, 88], [170, 136, 126], clamp(.4 + 1.6 * nib + .3 * wr)), under * .85);
      const hair = (1 - under) * smooth(.42, .05, al + .5 * (legF[0] - 1) + .3 * med); q = mix3(q, mul(c, .92), hair * .9); c = mix3(c, q, pw); // 손등은 털, 손가락부터 맨살
    }
    return mul(c, ao(P, n));
  };
}
const SIZE = 1024, RES = 12, ROW = (SIZE - 6) / SIZE;
function strips(out) { for (let y = SIZE - RES; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const t = x / SIZE, c = mix3([168, 146, 124], [250, 246, 238], smooth(0, .22, t)), o = (y * SIZE + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); } }
/** 긴 흰 수염 — 볼에 뿌리를 묻고 끝이 아래로 휜 가는 삼각뿔 */
function whiskers(S, f, bones, mesh, wts) {
  const bi = bones.findIndex((b) => b.name === 'spine_0'), hit = hitOf(f), kn = S.kd === 2 ? [0, .5, 1] : [0, .42, .76, 1];
  pores(S).forEach(([x, y, r], k) => { if (S.kd === 2 && k % 3 === 2) return; for (const sg of [1, -1]) {
    const jt = (i) => hash(k, i, sg + 2) - .5, back = (S.m(.95, .945) - x) * 26, b = hit([x, y, .2], [0, 0, -1]), L = S.m(.15, .085) * (.72 + .5 * hash(k, 1, sg)) * (r === 2 ? .85 : 1), d = nrm([-.08 - back * .55 + .22 * jt(3), .1 - r * .3 + .22 * jt(4), .92]), root = addV(b, d, -.005), s = nrm(crossV(d, [0, 1, 0])), u = crossV(s, d), base = mesh.P.length / 3, M = (q) => [q[0], q[1], q[2] * sg];
    const mid = (t) => [0, 1, 2].map((j) => root[j] + d[j] * L * t * (1 - .12 * t) + [-.16, -.52 - .2 * jt(5), 0][j] * L * t * t), last = kn.length - 1;
    kn.forEach((t, i) => { const c = mid(t), ring = i === last ? [0] : [0, 1, 2], rr = .00155 * (1 - .72 * t); for (const a of ring) { const an = a / 3 * Math.PI * 2, o = i === last ? [0, 0, 0] : [0, 1, 2].map((j) => s[j] * Math.cos(an) * rr + u[j] * Math.sin(an) * rr); mesh.P.push(...M(addV(c, o))); mesh.N.push(...M(nrm(addV(o, [0, .6, .3], .0015)))); mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW); wts.push([[bi, 1]]); } });
    const F = (a, b2, c) => sg < 0 ? mesh.I.push(base + a, base + b2, base + c) : mesh.I.push(base + a, base + c, base + b2); for (let i = 0; i < last; i++) for (let a = 0; a < 3; a++) { const b2 = (a + 1) % 3, o = i * 3; if (i === last - 1) F(o + a, o + b2, o + 3); else { F(o + a, o + b2, o + 3 + a); F(o + b2, o + 3 + b2, o + 3 + a); } }
  } });
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), f = makeSdf(S), {kd, m} = S, h = .0054, raw = surface(f, h, [-1.03, -.33, -h * 46], [1.04, .26, h * 46]), X = stretch([[-1.1, 1], [m(.62, .5), 1], [m(.76, .66), 1.65], [m(.9, .86), 2.05], [m(.95, .92), 2.3], [1.05, 2.3]]);
  const {pos, idx, nor, err} = await simplifyWarp(raw, f, kd === 2 ? 2790 : 7480, (p) => { const k = X.k(p[0]), w = (kd === 2 ? .3 : .5) * smooth(-.2, -.25, p[1]), c = p[0] > .12 ? S.fore.c : S.hind.c; return [X.s(p[0]) + w * (p[0] - c[0]), (p[1] < -.225 ? -.225 + (p[1] + .225) * 1.45 : p[1]) * k, p[2] * k + w * (p[2] - Math.sign(p[2]) * c[2])]; }, .03, .003);
  const bones = skeleton(S), nb = bones.length, side = (a) => [a, a.map((n) => n.replace('_L', '_R'))], end = (l) => [l.c[0] + l.L * .7, l.c[1], l.c[2]];
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: spineWeights(bones, SPINE), iters: kd === 2 ? 7 : 12, keepOf: (p) => p[0] > m(.78, .66) ? .9 : p[1] < -.275 ? .85 : p[1] < -.2 ? .3 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'paw_L']), d: f.fore, pts: [S.fore.S, S.fore.E, S.fore.W, end(S.fore)], soft: [.035, .028], gate: (p) => p[0] > .14 && p[0] < .7 ? smooth(S.fore.S[1] + .07, S.fore.S[1] - .06, p[1]) * smooth(0, .04, p[2]) : 0, w: .035},
    {names: side(['leg_L', 'knee_L', 'ankle_L']), d: f.hind, pts: [S.hind.S, S.hind.E, S.hind.W, end(S.hind)], soft: [.04, .02], gate: (p) => p[0] > -.4 && p[0] < .14 ? smooth(S.hind.S[1] + .08, S.hind.S[1] - .06, p[1]) * smooth(0, .04, p[2]) : 0, w: .04}]});
  const mesh = unwrapClear(pos, nor, idx, SIZE, {HX: m(.76, .64), headK: 2.5, reserve: RES}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE, strips); whiskers(S, f, bones, mesh, wts);
  const o = await writeModel({key, mesh, wts, bones, png, OUT, textureSize: SIZE, roughness: kd === 2 ? .92 : .62, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/cape/clawless-otter-build.mjs)', source: 'proportions measured by eye from openly licensed photos; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris verts', mesh.P.length / 3, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', o.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
