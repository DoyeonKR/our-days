// 아프리카펭귄(Spheniscus demersus) — 성체 · 어린 것 · 새끼(2026-12-31). 갈라파고스펭귄 빌더와 뼈 이름 · 짓는 자세만 같고(penguinmotion.ts 를 그대로 탄다) 몸 윤곽 · 부리 · 눈 · 발 · 무늬는 사진에서 새로 쟀다.
// 사진에서 잰 비율: 부리 = 머리(부리 끝 ~ 뒤통수)의 .41 · 부리 깊이 = 길이의 .6(밑동) → .45(가운데) · 띠 폭 = 선 키의 .05 · 흰 옆줄 = 띠와 같은 폭 · 날개 = 선 키의 .42 · 머리 높이 = 길이의 .16
// 짓는 자세: 헤엄치는 어뢰 몸(머리 +X). 관절 20개는 galapagos/sculpt/penguin-build.mjs 와 같은 이름 · 순서.
// node design/aqua3d-review/cape/african-penguin-build.mjs [키…] [--out 폴더]      (기본 폴더는 design/aqua3d-review/out/african_penguin — 게임 폴더에 바로 쓰지 않는다)
import {L3, len, dot, nrm, smin, smax, roundCone, ellipsoid, grad, surface, paintTexture, writeModel, mix3, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, aoOf, noise, fbm, clamp, smooth} from '../galapagos/sculpt/deps.mjs';
import {simplifyWarp, unwrapClear, stretch, polySd, pathSd, soften, lay, wetEye} from './soft-kit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'design/aqua3d-review/out/african_penguin', K = 'african_penguin', KEYS = args.length ? args : [K, 'juv_' + K, 'fry_' + K], mul = (c, k) => c.map((v) => v * k);

/* ── 몸 윤곽 [x, 윗선, 아랫선, 반폭, 초타원] 꼬리 → 이마(부리는 따로) ── */
const ADULT = [[-.76, .085, .03, .02, 2], [-.73, .112, -.02, .06, 2], [-.68, .14, -.085, .112, 2], [-.6, .172, -.16, .168, 2], [-.47, .208, -.232, .222, 2.05], [-.28, .236, -.278, .256, 2.08], [-.06, .25, -.296, .27, 2.1], [.12, .248, -.274, .262, 2.1], [.25, .238, -.224, .236, 2.05], [.35, .23, -.172, .204, 2],
  [.44, .236, -.122, .176, 2], [.51, .254, -.078, .155, 2], [.575, .28, -.034, .141, 2], [.64, .3, .005, .134, 2.02], [.7, .298, .03, .122, 2.05], [.74, .28, .042, .103, 2.05], [.776, .252, .054, .08, 2], [.812, .214, .072, .052, 2], [.845, .178, .1, .02, 2]];
const CHICK = [[-.76, .08, .04, .03, 2], [-.72, .118, -.03, .09, 2], [-.63, .178, -.13, .162, 2], [-.5, .232, -.236, .23, 2], [-.32, .274, -.312, .28, 2], [-.1, .294, -.348, .305, 2], [.1, .288, -.332, .297, 2], [.24, .266, -.28, .268, 2], [.35, .252, -.21, .232, 2], [.44, .264, -.144, .206, 2], [.52, .294, -.09, .192, 2], [.6, .324, -.05, .184, 2],
  [.68, .334, -.016, .174, 2], [.74, .316, .012, .153, 2], [.795, .27, .044, .118, 2], [.835, .214, .076, .072, 2], [.862, .17, .105, .025, 2]];
const JUV = ADULT.map(([x, a, b, w, e]) => { const h = smooth(.4, .56, x), t = smooth(.42, -.1, x) * smooth(-.75, -.5, x), c = .15; return [x, h ? c + (a - c) * (1 + .05 * h) : a - .012 * t, h > .5 ? c + (b - c) * (1 + .06 * h) : b + .03 * t, w * (1 + .07 * h) * (1 - .075 * t), e]; });
function spec(key) {
  const kd = key.startsWith('fry_') ? 2 : key.startsWith('juv_') ? 1 : 0, pick = (...v) => v[kd];
  const ws = pick(1, .97, .72), S = pick([.29, .005, .215], [.29, .005, .2], [.275, .01, .25]), wf = frame(S, [-.6, -.22, .77], [.78, -.1, .58]), wl = .59 * ws, H = pick([-.5, -.09, .112], [-.5, -.09, .105], [-.5, -.1, .125]), Kn = pick([-.6, -.19, .122], [-.6, -.186, .115], [-.6, -.21, .135]), An = pick([-.775, -.12, .108], [-.775, -.12, .105], [-.77, -.13, .122]), ff = frame(An, [-.72, -.69, .1], [0, 0, 1]), fl = pick(.225, .225, .205);
  const P = pick(ADULT, JUV, CHICK), bill = pick({o: [.775, .152, 0], l: .226, d: 1.36, w: 1.2}, {o: [.775, .152, 0], l: .206, d: 1.12, w: 1.08}, {o: [.828, .142, 0], l: .15, d: .95, w: 1.05});
  return {key, kd, P, S, wf, wl, ws, H, Kn, An, ff, fl, bill, bf: frame(bill.o, [1, pick(-.075, -.07, -.09), 0], [0, 1, 0]), eye: pick({x: .69, y: .203, r: .0232}, {x: .69, y: .2, r: .0245}, {x: .73, y: .198, r: .0255, in: .0075}),
    T1: toWorld(wf, [wl * .34, 0, 0]), T2: toWorld(wf, [wl * .67, 0, 0]), T3: toWorld(wf, [wl, 0, 0]), F1: toWorld(ff, [fl, 0, 0]), foot: pick(1, 1, .96)};
}
/* 부리 — 윗부리는 끝이 갈고리로 덮이고, 아랫부리는 앞 3분의 1에서 턱이 진다. 로컬 [길이, 위, 옆] */
const UPPER = [[-.07, .06, -.004, .05, 2], [0, .049, -.004, .0365, 2], [.045, .041, -.004, .0295, 2.1], [.1, .0355, -.005, .0245, 2.1], [.14, .0335, -.008, .0215, 2.1], [.17, .028, -.013, .0175, 2], [.19, .016, -.021, .012, 2], [.205, -.004, -.0285, .0065, 2], [.212, -.018, -.031, .003, 2]];
const LOWER = [[-.07, 0, -.062, .046, 2], [0, 0, -.05, .0325, 2], [.045, 0, -.043, .0262, 2.1], [.1, 0, -.0415, .021, 2.1], [.13, 0, -.0405, .0178, 2], [.155, -.002, -.036, .0138, 2], [.175, -.006, -.0295, .009, 2], [.187, -.012, -.025, .004, 2]];
function makeSdf(S) {
  const {kd} = S, B = S.bill, k = B.l / .212, fit = (rows) => rows.map(([x, a, b, w, e]) => [x * (x > 0 ? k : 1), a * B.d, b * B.d, w * B.w, e]), up = tube(fit(UPPER)), lo = tube(fit(LOWER)), bodyT = tube(S.P);
  const tail = tube((kd === 2 ? [[-.68, .1, -.02, .1, 2], [-.78, .088, .02, .06, 2.2], [-.84, .078, .04, .03, 2.2]] : [[-.66, .128, -.06, .118, 2], [-.75, .108, .012, .088, 2.2], [-.83, .092, .038, .067, 2.6], [-.9, .08, .05, .048, 3], [-.935, .072, .056, .03, 3]]).reverse());
  const bill = (p) => { const q = toLocal(S.bf, p); return Math.min(up(q), lo(q)); };
  // 헐거운 어깨 · 가슴 근육 · 배 — 한 덩어리로 부드럽게
  const paunch = kd === 2 ? [[-.12, -.17, 0], [.4, .19, .2]] : kd === 1 ? [[-.05, -.14, 0], [.42, .125, .13]] : [[-.06, -.155, 0], [.45, .142, .15]];
  const torso = (p) => smin(smin(bodyT(p), ellipsoid(p, ...paunch), .1), tail(p), .05), wrow = [[-.08, .078, -.09, .05, 2], [0, .078, -.087, .042, 2], [.09, .069, -.08, .031, 2], [.2, .061, -.077, .0225, 2], [.32, .053, -.072, .0172, 2], [.43, .04, -.06, .0138, 2], [.52, .02, -.045, .0105, 2], [.575, -.004, -.03, .0068, 2], [.59, -.014, -.021, .004, 2]].map((r) => [r[0] * S.ws, r[1] * S.ws, r[2] * S.ws, r[3] * (kd === 2 ? .92 : 1), r[4]]), wingT = tube(wrow);
  const wing = (p) => { const q = toLocal(S.wf, p); q[1] += .2 * Math.max(0, q[0]) ** 2 / S.ws - .012 * Math.exp(-(((q[0] - .2 * S.ws) / .05) ** 2)); return wingT(q); }; // 뒤로 굽은 날, 팔꿈치가 조금 솟는다
  // 발 — 발가락 셋을 따로 세우고 사이에 얇은 물갈퀴. +q2 가 발바닥
  const TOE = [-1, 0, 1].map((i) => ({i, a: [.02, i * .017, .002], m: [S.fl * .55, i * .043, -.004], b: [S.fl * (i ? .9 : 1), i * .067, .006], c: [S.fl * (i ? 1.02 : 1.13), i * .075, .017]})), fat = kd === 2 ? 1.12 : 1, web = tube([[-.02, .022, -.022, .012, 2], [.05, .042, -.042, .0085, 2.4], [.12, .062, -.062, .0068, 3], [S.fl * .86, .076, -.076, .0058, 4]]);
  const foot = (q) => {
    if (q[0] < -.09 || q[0] > .3) return Math.max(-q[0] - .05, q[0] - .27, .03);
    let d = smin(roundCone(q, [-.045, 0, .002], [.045, 0, 0], .031, .022), web([q[0] + .035 * Math.cos(clamp(q[1] / .067, -1, 1) * Math.PI * 2) * smooth(.08, S.fl * .8, q[0]) - .012, q[1], q[2] - .0035]), .014); // 물갈퀴 앞선은 발가락 사이에서 오목하다
    for (const t of TOE) { const e = smin(roundCone(q, t.a, t.m, .0165 * fat, .0135 * fat), roundCone(q, t.m, t.b, .0135 * fat, .0105 * fat), .008); d = smin(d, e, .009); d = Math.min(d, roundCone(q, [t.b[0] - .004, t.b[1], t.b[2] - .003], t.c, .0088 * fat, .0032)); }
    return d;
  };
  const leg = (p) => { const d = smin(roundCone(p, S.H, S.Kn, .088, .06), roundCone(p, S.Kn, S.An, .054, .034), .035), q = toLocal(S.ff, p); return q[0] > -.12 ? smin(d, foot(q), .02) : d; };
  // 눈 — 겉면에 맞춰 놓은 틀(앞 · 위 · 바깥)
  const E = (() => { let z = .3; while (torso([S.eye.x, S.eye.y, z]) > 0 && z > 0) z -= .0005; z -= S.eye.in ?? 0; const o = [S.eye.x, S.eye.y, z], n = nrm(grad(torso, o, .02).map((v, i) => i === 2 ? v * 1.5 : v)); return Object.assign({z}, frame(o, [1, 0, -n[0] / n[2]], [0, 1, -n[1] / n[2]])); })(); E.C = E.C[2] < 0 ? E.C.map((v) => -v) : E.C;
  const r = S.eye.r, gape = pathSd(gapePts(S)), sn = kd === 2 ? 0 : 1;
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = torso(p); const x = p[0];
    if (kd === 2) d -= .02 * (fbm([x * 13, p[1] * 13, P[2] * 13], 3) - .5) * smooth(.8, .7, x); else d -= .005 * (noise(x * 7, p[1] * 8, P[2] * 8) - .5) * smooth(.7, .5, x);
    if (x < .64 && x > -.66 && p[2] > .05) d = smin(d, wing(p), .05);
    if (x < -.3) d = smin(d, leg(p), .035);
    if (sn && x < -.72 && p[1] > -.0) d += .0042 * (.5 + .5 * Math.cos(P[2] * 175)) * smooth(-.74, -.86, x); // 꼬리깃 갈래
    if (x > .5) {
      d = smin(d, ellipsoid(p, [S.eye.x - .04, S.eye.y - .1, kd === 2 ? .1 : .068], [.09, .066, .058]), .05); // 뺨
      d = smin(d, ellipsoid(p, [S.eye.x + .012, S.eye.y + .026, kd === 2 ? .1 : .07], [.066, .02, .03]), .035); // 눈썹뼈 — 부리 쪽으로 내려간다
      d = smin(d, bill(p), .016);
      const q = toLocal(E, p), rr = len(q[0], q[1] * 1.06), hood = clamp(q[1] / r);
      if (rr < r * 3 && Math.abs(q[2]) < .06) {
        d = smax(d, -(len(q[0], q[1], q[2] - .004) - r * 1.1), .006); // 눈구멍
        d = Math.min(d, len(q[0], q[1], q[2] + r * .62) - r * 1.32); // 눈알
        d = smin(d, len(rr - r * 1.22, (q[2] - .001 - .0025 * hood) * .85) - (.0046 + .0012 * hood), .006); // 도톰한 눈테 — 위가 더 두껍다
      }
      const [gd] = gape(x, p[1]); d += L3(.0056, .0028, smooth(.86, .95, x)) * smooth(.0062, .0012, gd) * (p[2] > .004 ? 1 : 0) * smooth(1, .985, x);
      if (sn) { const b = toLocal(S.bf, p); d += .0042 * smooth(.0055, .001, len(Math.max(0, Math.abs(b[0] - .062) - .016), b[1] - .021 + .1 * (b[0] - .062))) * (p[2] > .008 ? 1 : 0); } // 콧구멍 고랑
    }
    return d;
  };
  return Object.assign(f, {torso, wing, leg, bill, E, cy: (x) => { let i = 0; while (i < S.P.length - 2 && x > S.P[i + 1][0]) i++; const a = S.P[i], b = S.P[i + 1], t = clamp((x - a[0]) / (b[0] - a[0])); return [(L3(a[1], b[1], t) + L3(a[2], b[2], t)) / 2, (L3(a[1], b[1], t) - L3(a[2], b[2], t)) / 2, L3(a[3], b[3], t)]; }});
}
/** 입 금 — 부리 옆을 따라 눈 밑 뺨까지 [x, y] */
const gapePts = (S) => { const w = (s, y) => { const q = toWorld(S.bf, [s * S.bill.l / .212, y * S.bill.d, 0]); return [q[0], q[1]]; }, a = w(0, -.0055); return [...(S.kd ? [[a[0] - .02, a[1] - .004]] : [[a[0] - .05, a[1] - .018], [a[0] - .026, a[1] - .005]]), a, w(.06, -.0055), w(.12, -.0085), w(.165, -.015), w(.186, -.0245)]; };
const SPINE = ['spine_0', 'neck_1', 'neck_2', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5'];
function skeleton(S) {
  const at = [[.63, .095], [.54, .03], [.44, -.03], [.31, 0], [.08, 0], [-.17, 0], [-.43, 0], [-.68, .045]], B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, ps] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `hand_${s}`], [S.S, S.T1, S.T2]], ['spine_4', [`thigh_${s}`, `shank_${s}`, `sole_${s}`], [S.H, S.Kn, S.An]]]) ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'neck_2', 'hand_L', 'hand_R', 'thigh_L', 'thigh_R', 'shank_L', 'shank_R', 'sole_L', 'sole_R'].map((n) => B.find((b) => b.name === n));
}

/* ── 칠하기 ── */
// 배의 검은 점 — [x, 옆으로 잰 길이(왼쪽 +), 반지름]. 좌우가 다르다(개체마다 다른 지문 같은 무늬)
const SPOTS = [[.2, .062, .0092], [.235, -.045, .0075], [.16, -.118, .0098], [.12, .15, .0085], [.09, .046, .0068], [.055, -.062, .0088], [.02, .118, .0095], [-.03, -.148, .0078], [-.05, .03, .0092], [-.11, .165, .0082], [-.13, -.09, .0095], [-.2, .085, .0074], [-.24, -.17, .0085], [-.3, -.035, .0078], [.262, .11, .007], [.14, -.03, .006], [-.02, .19, .0072], [.185, .175, .0066]];
const MASK = polySd(soften([[.95, .165], [.82, .172], [.752, .188], [.718, .181], [.676, .17], [.657, .206], [.638, .214], [.612, .178], [.597, .12], [.599, .058], [.62, .002], [.655, -.06], [.95, -.06]], 2)), CROWN = polySd(soften([[.95, .2], [.845, .2], [.79, .234], [.722, .268], [.652, .272], [.592, .25], [.553, .2], [.532, .13], [.512, .06], [.47, .02], [.4, .02], [.4, .6], [.95, .6]], 2)), PINK = polySd(soften([[.655, .22], [.668, .242], [.7, .253], [.735, .244], [.768, .222], [.782, .205], [.758, .198], [.728, .204], [.7, .21], [.675, .206]], 2));
function painter(S, f) {
  const {kd, E, eye} = {kd: S.kd, E: f.E, eye: S.eye}, ao = aoOf(f), r = eye.r, gape = pathSd(gapePts(S)), kb = S.bill.l / .212;
  const INK = [[56, 56, 65], [74, 83, 100], [108, 91, 81]][kd], FLECK = [[142, 143, 152], [138, 148, 164], [172, 152, 136]][kd], WARM = [[74, 62, 56], [86, 84, 90], [130, 106, 92]][kd], WHITE = [[243, 241, 235], [238, 239, 237], [226, 214, 196]][kd], BUFF = [[234, 219, 192], [226, 224, 218], [206, 184, 158]][kd];
  /** 등깃 — 꼬리 쪽으로 누운 잔깃. 끝에만 밝은 결이 짧게 */
  const dark = (u, v, sd, big, hd0) => { const w = .011 * (noise(u * 22, v * 22, sd) - .5), w2 = .014 * (noise(u * 18, v * 18, sd + 40) - .5), [s, t, id] = lay(u + w2, v + w, .0245, .0132, sd), arc = s + .3 * t * t, tip = smooth(.62, .84, arc) * smooth(1.12, .98, arc) * (.72 + .28 * id), edge = smooth(.98, 1.12, arc) + .5 * smooth(.25, 0, s); let c = mix3(INK, WARM, clamp(.18 + 1.5 * big)); c = mix3(c, FLECK, .4 * tip * (1 - .75 * (hd0 ?? 0)) * clamp(.8 + 1.2 * big)); return mul(c, (1 - .3 * edge) * (.95 + .1 * id)); };
  /** 흰 깃 — 결만 살짝. 배 아래로 갈수록 크림빛 */
  const light = (u, v, sd, big, buff) => { const [s, t, id] = lay(u, v, .034, .0125, sd), g = .5 * smooth(.6, 1, t) + .35 * smooth(.8, 1, s); let c = mix3(WHITE, BUFF, clamp(buff + .5 * big)); return mul(c, 1 - .055 * g + .03 * (id - .5) - .035 * smooth(.55, .8, noise(u * 9, v * 70, sd + 5))); };
  /** 솜털 — 가는 털끝이 뒤섞인 결 */
  const fuzz = (x, y, z, big, base) => { const wx = .02 * (noise(x * 30, y * 30, z * 30) - .5), [s, t, id] = lay(-x + wx * 2, Math.atan2(z, y - .02) * .25 + wx, .03, .0055, 13), a = noise(x * 85, y * 85, z * 85), cl = fbm([x * 22, y * 22, z * 22], 3); return mul(mix3(base, FLECK, clamp(.75 * smooth(.35, .95, s) * smooth(1, .2, t) * (.4 + .8 * id) + .35 * (a - .4) + .6 * (cl - .5))), (.78 + .4 * cl + .3 * big) * (1 - .2 * smooth(.7, 1, t))); };
  return (P, n) => {
    const sg = P[2] < 0 ? -1 : 1, p = [P[0], P[1], Math.abs(P[2])], [x, y, z] = p, dt = f.torso(p), dw = x < .56 && x > -.66 ? Math.max(0, f.wing(p)) : 1, dl = x < -.4 ? Math.max(0, f.leg(p)) : 1, wk = dw < 1 ? smooth(.012, .034, dt - dw) : 0, lk = dl < 1 ? smooth(.004, .026, dt - dl) : 0;
    const big = fbm([x * 3.6, y * 3.6, P[2] * 3.6 + 9], 3) - .5, rag = fbm([x * 62, y * 62, P[2] * 62], 2) - .5, nib = noise(x * 95, y * 95, P[2] * 95) - .5, [cy, hh, hw] = f.cy(x), th = Math.atan2(z / Math.max(.02, hw), -(y - cy) / Math.max(.02, hh)), R = .5 * (hh + hw), v = (Math.PI - th) * R * sg, vb = th * R * sg, head = smooth(.44, .53, x);
    let c;
    if (kd < 2) {
      const bk = dark(-x, v, 3, big, head), wt = light(-x, vb, 9, big, .1 + .5 * smooth(.1, -.5, x) * smooth(1, .3, th));
      if (kd === 0) {
        // 말굽 띠 — 흰 목 바로 밑 가슴을 건너 날개 밑 옆구리를 타고 넓적다리 앞까지 가늘어진다
        const c0 = 1.17 - .1 * smooth(-.1, -.42, x) - .22 * smooth(-.42, -.6, x), x0 = .1, a0 = .232, dd = x < x0 ? (th - c0) * R : (len((x - x0) / a0, th / 1.17) - 1) * L3(a0, 1.17 * R, smooth(.1, 1.1, th)), wd = L3(.0235, .029, smooth(.15, .9, th)) * smooth(-.665, -.44, x) + .003, e = .0085 * rag + .008 * nib;
        const band = smooth(.0042, -.0042, Math.abs(dd + .004 * big) - wd + e), out = (th - (1.5 + .1 * smooth(-.3, -.5, x) - .4 * smooth(-.58, -.7, x))) * R; // 띠 밖 흰 줄, 그 밖이 등
        c = mix3(wt, mul(bk, .84), band * smooth(-.66, -.61, x)); const side = (th - L3(1.5, 1.62, smooth(.3, .48, x))) * R, bd = L3(out, side, smooth(.12, .3, x)), hd = Math.max(-CROWN(x, y), x > .64 && y > .17 ? L3(.06, .019, smooth(.66, .8, x)) - z : -9);
        c = mix3(c, bk, smooth(-.0045, .0045, L3(bd, hd, head) + e * .9));
        let sp = 0; for (const [sx, sv, sr] of SPOTS) { const ds = len(x - sx, vb - sv) + .006 * rag + .003 * nib; if (ds < sr * 2) sp = Math.max(sp, smooth(sr * 1.5, sr * 1.05, ds)); } c = mix3(c, mul(INK, .82), sp * (dd < -wd - .004 ? .95 : 0));
      } else {
        const bd = (th - (1.32 + .22 * smooth(-.4, -.62, x) - .1 * smooth(.1, .3, x) + .12 * smooth(.36, .5, x))) * R; c = mix3(wt, bk, smooth(-.009, .009, bd + .03 * rag + .012 * nib));
      }
      // 꼬리 — 뻣뻣한 검은 깃, 밑동 아래 흰 얼룩
      const tl = smooth(-.7, -.755, x + .02 * rag); if (tl > 0) { const sh = .5 + .5 * Math.cos(P[2] * 175); let k = mul(mix3(INK, WARM, .45 + big), .72 + .5 * sh * (.6 + .6 * noise(x * 20, P[2] * 160, 2))); k = mix3(k, WHITE, .85 * smooth(.02, -.01, y - .045 + .03 * rag) * smooth(-.8, -.76, x)); c = mix3(c, k, tl); }
    } else {
      const top = fuzz(x, y, P[2], big, INK), cream = mul(mix3(WHITE, BUFF, clamp(.5 + 1.4 * big)), .9 + .16 * noise(x * 60, y * 60, P[2] * 60)), bd = (th - 1.02 + .5 * smooth(.16, .36, x) + .3 * smooth(-.45, -.62, x)) * R + .05 * rag + .05 * big; c = mix3(cream, top, smooth(-.035, .035, bd)); if (x > .24) c = mix3(c, top, smooth(.24, .36, x));
    }
    /* ── 머리 ── */
    if (kd === 0 && head > 0) {
      const m = MASK(x, y) + .006 * rag + .004 * nib, fine = lay(-x, v, .013, .0065, 5), face = mul(mix3([33, 32, 37], [92, 90, 97], .5 * smooth(.45, .9, fine[0]) * smooth(1, .4, fine[1]) * (.4 + .6 * fine[2])), .94 + .12 * fine[2]); c = mix3(c, face, smooth(.0035, -.0035, m) * smooth(.53, .56, x));
      const pk = PINK(x, y) + .004 * nib; c = mix3(c, mix3([246, 200, 192], [228, 146, 146], clamp(.3 + 2.2 * (fbm([x * 40, y * 40, z * 40], 2) - .5) + .5 * smooth(-.002, -.012, pk))), smooth(.004, -.003, pk));
    } else if (kd === 1 && head > 0) { // 어린 것 — 청회색 머리, 뺨과 턱만 희끗하다
      const m = MASK(x, y) + .02 * rag, k = CROWN(x, y) + .02 * rag, chin = smooth(.06, .012, y + .04 * rag), pale = mul([188, 192, 198], .95 + .12 * nib); c = mix3(c, dark(-x, v, 7, big), head * smooth(-.012, .012, -k)); c = mix3(c, mix3(dark(-x, v, 7, big), pale, .52), head * smooth(-.016, .016, k)); c = mix3(c, mix3(dark(-x, v, 7, big), pale, .12 + .6 * chin), smooth(.02, -.02, m) * smooth(.53, .57, x)); c = mix3(c, pale, head * .85 * chin * smooth(-.004, .012, k)); c = mix3(c, [206, 168, 164], .5 * smooth(.006, -.006, PINK(x, y) + .008 * rag));
      c = mix3(c, mul(INK, .7), .75 * smooth(.09, .03, len(x - .79, (y - .15) * .9) + .04 * rag));
    } else if (kd === 2 && x > .4) { // 새끼 — 갈색 솜털 모자, 눈 둘레와 턱은 희끗하고 부리 앞은 검다
      const fc = len((x - .775) / .115, (y - .125) / .115) + .55 * rag, fz = .85 + .3 * noise(x * 90, y * 90, z * 90); c = mix3(c, mul([204, 200, 194], fz), .95 * smooth(1.12, .66, fc)); c = mix3(c, mul([122, 116, 116], fz), .8 * smooth(.012, -.018, Math.abs(y - L3(.2, .172, smooth(.7, .82, x)) - .022) - .03 + .06 * rag) * smooth(.66, .72, x)); c = mix3(c, mul([64, 60, 62], fz), .85 * smooth(.055, .02, len((x - .825) * .8, y - .165) + .05 * rag));
    }
    /* ── 부리 ── */
    if (x > .7) {
      const q = toLocal(S.bf, p), db = f.bill(p), s = q[0] / kb, bb = smooth(.0, .012, dt - db) * smooth(-.012, .004, s + .1 * Math.abs(q[1]) - .012 * rag); if (bb > 0) {
        const gr = noise(s * 34, (q[1] + z) * 210, 3), upK = smooth(-.0045, -.0065, q[1]) < .5; let b = mix3([[26, 25, 28], [44, 45, 51], [50, 48, 51]][kd], [[72, 70, 74], [92, 93, 99], [96, 92, 94]][kd], clamp(.16 + .9 * (gr - .4) + .8 * (noise(s * 16, q[1] * 60, z * 60) - .5)));
        if (kd === 0) { // 비스듬한 홈 줄 · 끝 앞의 밝은 세로 띠
          const di = s + (upK ? .55 : -.5) * q[1], rd = Math.cos(di * Math.PI * 2 / .0165); b = mul(b, 1 - .3 * smooth(.3, .95, rd) * smooth(.012, .03, s) * smooth(.112, .085, s)); const bd = (s - (upK ? .146 : .138) + .28 * (upK ? q[1] : -q[1] - .02)) / .0125, vb2 = smooth(1.15, .5, Math.abs(bd) + .5 * (gr - .5)); b = mix3(b, mix3([206, 202, 198], [150, 146, 146], clamp(1.5 * (gr - .35))), .86 * vb2);
        } else if (kd === 1) b = mix3(b, [140, 142, 146], .35 * smooth(1.2, .4, Math.abs((s - .15) / .012)));
        b = mix3(b, [186, 192, 202], .3 * smooth(.35, .75, n[1]) * smooth(.0, .05, s) * (kd === 2 ? .5 : 1)); if (kd < 2) b = mix3(b, [12, 11, 13], .9 * smooth(.0058, .002, len(Math.max(0, Math.abs(q[0] - .062) - .015), q[1] - .021 + .1 * (q[0] - .062)))); c = mix3(c, b, bb);
      }
    }
    if (x > .66) { const [gd, gu] = gape(x, y); c = mix3(c, kd === 0 ? [44, 26, 28] : [30, 26, 28], smooth(.0052, .0018, gd) * smooth(0, .1, gu) * (kd ? .75 : .92)); }
    /* ── 눈 ── */
    const e = toLocal(E, p), er = len(e[0], e[1] * 1.06) / r; if (er < 2.3 && z > .03) {
      const lid = kd === 0 ? mix3([242, 200, 190], [222, 160, 154], clamp(.4 + 1.8 * (noise(e[0] * 170, e[1] * 170, 4) - .5))) : kd === 1 ? [150, 138, 140] : [62, 58, 60]; c = mix3(c, lid, smooth(1.56, 1.38, er) * .96); c = mix3(c, mul(lid, .66), .5 * smooth(.1, .03, Math.abs(er - 1.46)) * (kd < 2 ? 1 : .3)); c = mix3(c, [14, 11, 12], smooth(1.16, 1.08, er)); c = wetEye(c, e[0], e[1], r * 1.03, {iris: [[[44, 25, 17], [138, 84, 50]], [[36, 28, 26], [104, 82, 68]], [[26, 22, 22], [74, 62, 56]]][kd], pupil: [.56, .62, .7][kd]});
    }
    /* ── 날개 ── 겉은 줄지어 누운 잔비늘깃, 안은 검은 얼룩 */
    if (wk > 0) {
      const q = toLocal(S.wf, p), u = clamp(q[0] / S.wl), under = dot(n, S.wf.C) * (S.wf.C[1] > 0 ? 1 : -1), edge = q[1] + .2 * Math.max(0, q[0]) ** 2 / S.ws, lead = L3(.071, .02, smooth(.2, .95, u)) * S.ws, back2 = -L3(.078, .04, smooth(.35, .95, u)) * S.ws, [s, t, id] = lay(q[0], edge, .0165, .0078, 21); let w;
      if (kd === 2) { w = mix3(mul(fuzz(x, y, P[2], big, [92, 84, 82]), .8), [196, 190, 184], .8 * smooth(.1, -.35, under) * smooth(lead, lead - .03, edge) * smooth(.62, .5, fbm([q[0] * 22, edge * 40, sg * 3], 3))); }
      else {
        w = mul(mix3(mul(INK, 1.06), FLECK, .5 * smooth(.45, .85, s) * smooth(1, .3, t) * (.4 + .8 * id)), (1 - .25 * smooth(.72, 1, t)) * (.96 + .1 * id)); // 겉
        const mt = fbm([q[0] * 22, edge * 46, sg * 3 + 1], 3) + .1 * nib, lo = mix3([232, 212, 206], kd ? [196, 198, 204] : [214, 176, 170], clamp(.4 + 2 * (noise(q[0] * 14, edge * 20, 8) - .5))), dk = Math.max(smooth(.5, .57, mt) * (kd ? .5 : .85), smooth(.022, .008, lead - edge + .012 * rag), smooth(.86, .96, u), smooth(.16, .04, u + .1 * rag)); // 안 — 앞날 · 끝 · 겨드랑이가 검다
        w = mix3(w, mix3(lo, mul(INK, 1.15), dk), smooth(.08, -.28, under)); w = mix3(w, WHITE, .9 * smooth(.0085, .0035, edge - back2 + .004 * nib) * smooth(.97, .8, u) * smooth(.02, .12, u)); // 흰 뒷날
      }
      c = mix3(c, w, wk);
    }
    /* ── 다리 · 발 ── */
    if (lk > 0) {
      const q = toLocal(S.ff, p), sk = S.An.map((a, i) => a - S.Kn[i]), sh = dot(p.map((a, i) => a - S.Kn[i]), sk) / dot(sk, sk), bare = lk * smooth(.5, .66, sh + .25 * rag + .1 * nib), th2 = kd === 2 ? c : light(-x, y + z, 33, big, .12); if (kd < 2) c = mix3(c, th2, lk * (kd === 0 ? smooth(-.5, -.56, x) : 1));
      if (bare > 0) { const u = q[0] / S.fl, sole = dot(n, S.ff.C) > .25, la = Math.abs(q[1]) / (.017 + .27 * Math.max(0, q[0])), toe = Math.max(smooth(.42, .12, la), smooth(.62, .95, la)), sc = lay(q[0], q[1], .0095, .0125, 41), pat = fbm([x * 21, y * 21, P[2] * 21 + 7], 3); let k = mix3([[42, 38, 41], [54, 53, 59], [80, 74, 76]][kd], [[196, 158, 152], [150, 140, 142], [156, 140, 136]][kd], clamp(smooth(.5, .6, pat) * (kd ? .5 : .82) * (.35 + .65 * toe)) + (kd === 0 ? .3 * smooth(.04, -.05, q[0]) : 0)); k = mul(k, (.86 + .2 * smooth(.9, .4, sc[1]) * (.6 + .5 * sc[2])) * (sole ? .8 : 1) * (.78 + .22 * toe)); k = mix3(k, [22, 19, 21], smooth(S.fl * .905, S.fl * .935, q[0] - (la < .45 ? S.fl * .1 : 0))); c = mix3(c, k, bare); }
    }
    return mul(c, ao(P, n));
  };
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), f = makeSdf(S), kd = S.kd, SIZE = 1024, raw = surface(f, .006, [-1.068, -.474, -.75], [1.04, .39, .75]);
  const X = stretch(kd === 2 ? [[-1.1, 1.25], [-.78, 1.2], [-.66, 1], [.4, 1], [.6, 1.6], [.72, 1.85], [1.05, 1.7]] : [[-1.1, 1.65], [-.78, 1.5], [-.66, 1], [.5, 1], [.62, 1.7], [.72, 2.2], [1.05, 2]]), {pos, idx, nor, err} = await simplifyWarp(raw, f, kd === 2 ? 2900 : 7700, (p) => { const k = X.k(p[0]); return [X.s(p[0]), .12 + (p[1] - .12) * k, p[2] * k]; }, .03, .0035), bones = skeleton(S), nb = bones.length, side = (a) => [a, a.map((n) => n.replace('_L', '_R'))];
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: spineWeights(bones, SPINE), iters: kd === 2 ? 8 : 16, keepOf: (p) => p[0] > .7 || p[0] < -.8 ? .9 : p[0] > .2 && p[0] < .62 && Math.abs(p[2]) < .2 ? .12 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'hand_L']), d: f.wing, pts: [S.S, S.T1, S.T2, S.T3], soft: [.05, .05], gate: (p) => p[0] < .5 && p[0] > -.6 ? smooth(S.S[2] - .05, S.S[2] + .05, p[2]) : 0, w: .03},
    {names: side(['thigh_L', 'shank_L', 'sole_L']), d: f.leg, pts: [S.H, S.Kn, S.An, S.F1], soft: [.03, .03], gate: (p) => p[0] < -.48 ? smooth(.01, .05, p[2]) * smooth(.06, -.02, p[1] + .25 * (p[0] + .75)) : 0, w: .03}]});
  const mesh = unwrapClear(pos, nor, idx, SIZE, {HX: .57, headK: 1.9}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE);
  const o = await writeModel({key, mesh, wts, bones, png, OUT, textureSize: SIZE, roughness: kd === 2 ? .94 : .6, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/cape/african-penguin-build.mjs)', source: 'proportions measured by eye from openly licensed photos; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris verts', mesh.P.length / 3, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', o.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
