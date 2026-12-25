// 해달(Enhydra lutris) — 2026-12-05. 예전 몸은 세 나이가 같고 얼굴이 정수리에 번졌고 뒷발이 얇은 판 조각이었다.
// 통통한 몸통 · 굵은 목 · 크고 뭉툭한 흰 얼굴(수염 볼 · 큰 코 · 낮게 달린 작은 귀) · 벙어리장갑 앞발 · 바깥 발가락이 가장 긴 물갈퀴 뒷발 · 짧고 납작한 꼬리. 비율 · 털빛은 우리 카드(public/aqua/fish/sea_otter.webp)를 눈으로 본 것, 털은 계산으로 칠한다.
// 관절 이름은 수달(otter-build)과 같다 — 움직임 src/lib/aqua3d/ottermotion.ts(sea). node design/aqua3d-review/galapagos/sculpt/seaotter-build.mjs [키…] [--out 폴더]
import {L3, len, sub, nrm, smin, smax, roundCone, ellipsoid, surface, simplify, unwrap, paintTexture, writeModel} from '../../polar/sculpt-kit.mjs';
import {mix3, addV, crossV, hash, tube, spineWeights, skinWeights, top4, hitOf, aoOf, paintEye, noise, fbm, clamp, smooth} from './creature.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', KEYS = args.length ? args : ['sea_otter', 'juv_sea_otter', 'fry_sea_otter'];
const GROUND = -.4;
/* 나이 — 새끼는 머리가 몸에 견줘 크다: 목(x .56)을 앞뒤로 옮기고 머리 굵기를 키운다 */
const NECK = .56;
function spec(key) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .42 : 0, nk = L3(NECK, .4, g), hk = (1 - nk) / (1 - NECK), bk = (nk + 1) / (NECK + 1), fat = L3(1.22, 1.26, g), // 2026-12-25 — 몸통을 더 통통하게(1.15 → 1.22): 옆에서 닥스훈트처럼 가늘어 보였다
     X = (x) => x > NECK ? nk + (x - NECK) * hk : -1 + (x + 1) * bk, K = (x) => L3(fat, hk * .97, smooth(NECK - .18, NECK + .14, x));
  // [x, 윗선, 아랫선, 반폭, 초타원] 꼬리 끝 → 코
  // 2026-12-25 — 꼬리는 짧고 납작하고 끝이 뭉툭한 노(예전엔 수달처럼 길고 뾰족했다): 폭을 키우고 높이를 줄이고 끝을 둥글게
  const P = [[-1, .004, -.016, .03, 2.3], [-.975, .016, -.028, .058, 2.4], [-.88, .024, -.036, .078, 2.5], [-.74, .034, -.046, .088, 2.5], [-.62, .054, -.064, .096, 2.3], [-.5, .094, -.1, .116, 2.1], [-.36, .134, -.138, .146, 2], [-.2, .162, -.164, .172, 2.05], [-.02, .174, -.18, .184, 2.1], [.16, .17, -.18, .182, 2.1], [.32, .156, -.164, .168, 2.1], [.45, .148, -.138, .15, 2],
    [.55, .154, -.112, .14, 2], [.635, .176, -.09, .142, 2], [.715, .2, -.078, .152, 2], [.79, .205, -.066, .15, 2.05], [.86, .188, -.056, .134, 2.1], [.912, .15, -.048, .11, 2.15], [.952, .122, -.04, .086, 2.2], [.98, .104, -.02, .058, 2.2], [.996, .086, .016, .03, 2], [1.002, .068, .038, .01, 2]].map(([x, t, b, w, e]) => [X(x), t * K(x), b * K(x), w * K(x), e]);
  const B = (x, y, z) => [X(x), y * fat, z * fat], H = (x, y, z) => [X(x), y * hk * .97, z * hk * .97];
  return {key, g, P, X, B, H, nk, hk: hk * .97, fat,
    fore: {S: B(.38, -.035, .098), E: B(.335, -.18, .135), W: B(.39, -.285, .115), rS: .075 * fat, rE: .052 * fat, rW: .037 * fat, c: [X(.412), GROUND + .026, .117 * fat], L: .066, r: .0175, fan: .16, n: 'f'},
    hind: {S: B(-.27, -.02, .085), E: B(-.2, -.165, .14), W: B(-.31, -.28, .135), rS: .1 * fat, rE: .066 * fat, rW: .038 * fat, c: [X(-.275), GROUND + .024, .138 * fat], L: .225 * L3(1, .86, g), r: .022, fan: .42, n: 'h'},
    eye: {p: H(.882, .118, 0), r: L3(.0162, .019, g)}, ear: {p: H(.745, .07, .14), r: .028 * hk}, nose: H(.99, .084, 0)};
}
const isH = (l) => l.n === 'h', toeDir = (l, i) => { const a = isH(l) ? .08 + i * .2 : i * .11 + .04; return [Math.cos(a), 0, Math.sin(a)]; }, toeLen = (l, i) => isH(l) ? l.L * (.74 + .065 * (i + 2)) : l.L * (1 - .04 * i * i), toeZ = (l, i) => i * l.r * (isH(l) ? 1.15 : .82);
function makeSdf(S) {
  const torso = tube(S.P), k = S.hk, h = (x, y, z) => S.H(x, y, z), hx = k * .97;
  const legBone = (p, l) => { let d = roundCone(p, l.S, l.E, l.rS, l.rE); d = smin(d, roundCone(p, l.E, l.W, l.rE * .96, l.rW), .035); return smin(d, ellipsoid(p, [l.S[0] + .008, l.S[1] - .045, l.S[2] + .012], isH(l) ? [.11, .11, .07] : [.085, .09, .058]), .05); };
  const paw = (p, l) => {
    let d = roundCone(p, l.W, [l.c[0], l.c[1] + .006, l.c[2]], l.rW, l.rW * .84); const e = isH(l) ? [l.L * .3, .019, l.L * .24] : [l.L * .62, .026, l.L * .56]; d = smin(d, ellipsoid(p, [l.c[0] + l.L * (isH(l) ? .2 : .3), l.c[1], l.c[2] + .004], e), .022);
    for (let i = -2; i <= 2; i++) { const v = toeDir(l, i), L = toeLen(l, i), z0 = l.c[2] + toeZ(l, i), a = [l.c[0] + l.L * .12, l.c[1] + .001, z0], b = [l.c[0] + v[0] * L, l.c[1] - .006, z0 + v[2] * L]; d = smin(d, roundCone(p, a, b, l.r, l.r * (isH(l) ? .9 : .78)), isH(l) ? .012 : .015); }
    if (isH(l)) { const q = [p[0] - l.c[0], p[1] - (l.c[1] - .005), p[2] - l.c[2]], an = Math.atan2(q[2], Math.max(q[0], 1e-4)), rr = len(q[0], q[2]), lim = l.L * (.74 + .065 * (clamp((an - .08) / .2, -2, 2) + 2)) * .99; if (q[0] > 0) d = smin(d, Math.max(Math.abs(q[1]) - .011, rr - lim, q[2] - .062 - q[0] * .5, -q[2] - .055 - q[0] * .32), .012); }
    return smax(d, GROUND - p[1], .006);
  };
  const limb = (p, l) => smin(legBone(p, l), paw(p, l), .018);
  const f = (Q) => {
    const p = [Q[0], Q[1], Math.abs(Q[2])]; let d = torso(p);
    if (p[0] > S.X(.1) && p[0] < S.X(.6)) d = smin(d, limb(p, S.fore), .05);
    if (p[0] > S.X(-.62) && p[0] < S.X(0)) d = smin(d, limb(p, S.hind), .06);
    if (Math.abs(d) < .05) { const a = Math.atan2(p[1], p[2]), body = smooth(S.X(.9), S.X(.7), p[0]) * smooth(S.X(-.95), S.X(-.6), p[0]); d -= body * .0105 * (noise(p[0] * 17 + 3, a * 9, 2) * .6 + noise(p[0] * 34, a * 19, 6) * .4 - .5); } // 젖은 털 다발
    if (p[0] > S.X(.6)) {
      const E = S.ear.p, q = [p[0] - E[0], p[1] - E[1], p[2] - E[2]], er = S.ear.r; let ear = ellipsoid(q, [0, 0, 0], [er * .55, er, er * .72]); ear = smax(ear, -ellipsoid(q, [er * .5, .0, er * .42], [er * .5, er * .6, er * .5]), .006); d = smin(d, ear, .014);
      d = smin(d, ellipsoid(p, h(.946, .05, .045), [.05, .044, .044].map((v) => v * k)), .02); d = smin(d, ellipsoid(p, h(.93, -.012, 0), [.056, .03, .044].map((v) => v * k)), .018); d = smin(d, ellipsoid(p, h(.845, .04, .105), [.078, .068, .042].map((v) => v * k)), .035);
      const e = S.eye; d = smin(d, ellipsoid(p, [e.p[0] - .014, e.p[1] + e.r * 1.0, S.ez - .006], [.036, .01, .017]), .014); d = smin(d, ellipsoid(p, [e.p[0], e.p[1], S.ez], [e.r, e.r, e.r * .75]), .005);
      const n = S.nose; d = smin(d, ellipsoid(p, n, [.019, .025, .034].map((v) => v * k)), .008); d = smax(d, -ellipsoid(p, [n[0] + .014 * k, n[1] - .003, .0145 * k], [.012, .007, .0065].map((v) => v * k)), .003);
    } void hx;
    return d;
  };
  return Object.assign(f, {torso, fore: (p) => limb(p, S.fore), hind: (p) => limb(p, S.hind)});
}
const SPINE = ['spine_0', 'neck_1', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'tail_2', 'tail_3', 'tail_4'];
function skeleton(S) {
  const at = [[.72, .05], [.57, .02], [.39, -.005], [.17, -.005], [-.05, -.004], [-.27, -.002], [-.46, -.002], [-.6, -.004], [-.74, -.006], [-.87, -.006]].map(([x, y]) => [S.X(x), y]), B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, l] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`], S.fore], ['spine_4', [`leg_${s}`, `knee_${s}`, `ankle_${s}`], S.hind]]) [l.S, l.E, l.W].forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'tail_2', 'tail_3', 'tail_4', 'paw_L', 'paw_R', 'leg_L', 'leg_R', 'knee_L', 'knee_R', 'ankle_L', 'ankle_R'].map((n) => B.find((b) => b.name === n));
}
const COL = [{back: [58, 41, 32], side: [78, 56, 43], low: [98, 73, 56], pale: [220, 204, 178], paw: [46, 36, 31], web: [62, 49, 42]}, {back: [70, 50, 38], side: [94, 69, 52], low: [114, 87, 66], pale: [222, 206, 180], paw: [56, 44, 37], web: [74, 59, 50]}, {back: [124, 98, 68], side: [152, 124, 88], low: [170, 142, 104], pale: [230, 214, 184], paw: [84, 66, 52], web: [104, 84, 68]}];
function painter(S, f) {
  const g = S.g, C = COL[S.key.startsWith('fry_') ? 2 : S.key.startsWith('juv_') ? 1 : 0], ao = aoOf(f), hit = hitOf(f), E0 = S.eye, eye = hit([E0.p[0] + .004, E0.p[1], .34], [0, 0, -1]), k = S.hk, nz = S.nose, X = S.X;
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], dt = f.torso(p), dF = p[0] > X(.08) && p[0] < X(.62) ? f.fore(p) : 9, dH = p[0] > X(-.66) && p[0] < X(.02) ? f.hind(p) : 9, lg = Math.max(smooth(.008, .06, dt - Math.max(0, dF)), smooth(.008, .06, dt - Math.max(0, dH))), l = p[0] > X(.06) ? S.fore : S.hind;
    const big = fbm([P[0] * 3 + 2, P[1] * 4, P[2] * 3], 3) - .5, med = fbm([P[0] * 12, P[1] * 12 + 5, P[2] * 12], 3) - .5, vy = p[1] / .17 + big * .5; let c = mix3(C.low, C.side, smooth(-1, -.2, vy)); c = mix3(c, C.back, smooth(-.1, .9, vy)); c = mix3(c, C.back, lg * .6); c = c.map((v) => v * (1 + .16 * med + .12 * big));
    c = mix3(c, mix3(C.low, C.pale, .3), smooth(-.45, -1, vy) * smooth(X(-.5), X(-.2), p[0]) * (1 - lg) * .55); // 가슴 · 배는 한 톤 밝다(카드 그림)
    // 흰 머리 — 얼굴은 거의 희고 목 · 가슴으로 갈수록 갈색이 섞인다(목덜미는 더 짙다)
    const hx = smooth(X(.4), X(.72), p[0] + .05 * med - .12 * smooth(.02, .16, p[1]) * (1 - g * .4)), face = smooth(X(.74), X(.86), p[0]); c = mix3(c, mix3(mix3(C.pale, C.side, .3), C.pale, face), clamp(hx * (1 - lg) * .95)); if (g > .9) c = mix3(c, [214, 194, 160], smooth(.0, .15, p[1]) * .25 * (1 - face));
    const a = Math.atan2(p[1], p[2]), hk = smooth(X(.66), X(.8), p[0]); let s = 0, t = 0, s2 = 0, t2 = 0; for (let i = 0; i < 5; i++) { s += noise(p[0] * 36 + i * .5 + 9, a * 24 + i * .2, p[2] * 6); t += noise(p[0] * 76 + i * .5, a * 62 + i * .1, 3 + p[2] * 9); s2 += noise(p[1] * 28 + i * .5 + 2, p[0] * 56, p[2] * 56); t2 += noise(p[1] * 60 + i * .5, p[0] * 130, p[2] * 130 + 4); }
    const fur = L3(s / 5 - .5, s2 / 5 - .5, lg), fine = L3(t / 5 - .5, t2 / 5 - .5, lg), soft = L3(1.1, .42, hk); c = c.map((v) => v * (1 + soft * (.72 * fur + .6 * fine))); c = mix3(c, g > .9 ? [214, 188, 148] : [168, 146, 124], smooth(.1, .22, fur) * soft * .42 * (.2 + .8 * smooth(X(.3), X(.62), p[0])) * smooth(-.5, .5, n[1])); // 끝이 흰 겉털
    const pw = smooth(l.W[1] + .03, l.W[1] - .03, p[1]) * Math.max(lg, smooth(-.26, -.31, p[1])); if (pw > 0) {
      let q = mix3(C.paw, C.web, .4 + med); const u0 = [p[0] - l.c[0], p[2] - l.c[2]]; let best = 9, along = 0; for (let i = -2; i <= 2; i++) { const v = toeDir(l, i), L = toeLen(l, i), z0 = toeZ(l, i), dx = u0[0] - l.L * .12, dz = u0[1] - z0, ux = v[0] * L - l.L * .12, uz = v[2] * L, uu = ux * ux + uz * uz, u = clamp((dx * ux + dz * uz) / uu), d = len(dx - ux * u, dz - uz * u); if (d < best) { best = d; along = (dx * ux + dz * uz) / uu; } }
      const far = isH(l) ? 1 : .35; q = mix3(q, C.web.map((v) => v * 1.12), smooth(l.r * .5, l.r * 1.2, best) * smooth(.02, .05, u0[0]) * .7 * far); q = q.map((v) => v * (1 - .34 * far * smooth(l.r * .75, l.r * .98, best) * smooth(l.r * 1.5, l.r * 1.05, best) * smooth(.02, .05, u0[0]))); q = mix3(q, [26, 22, 20], smooth(.95, 1.04, along) * smooth(l.r, l.r * .5, best)); c = mix3(c, q, pw * smooth(-.02, .03, u0[0] + .02)); if (n[1] < -.6) c = mix3(c, isH(l) ? [58, 46, 42] : [70, 54, 48], pw * .8);
    }
    c = c.map((v) => v * ao(P, n));
    if (p[0] > X(.68)) {
      const e = [p[0] - S.ear.p[0] - S.ear.r * .3, p[1] - S.ear.p[1], p[2] - S.ear.p[2] - S.ear.r * .2]; c = mix3(c, [70, 50, 40], smooth(S.ear.r * .75, S.ear.r * .25, len(...e)) * .75);
      // 입 · 수염 구멍 · 코
      const mx0 = X(.885), b = clamp((nz[0] - p[0]) / (nz[0] - mx0)), my = L3(.012, .006, smooth(.1, .7, b)) * k + .016 * k * smooth(.7, 1, b), on = smooth(mx0 - .006, mx0 + .012, p[0]), dl = Math.abs(p[1] - my); c = mix3(c, c.map((v) => v * .68), on * smooth(.014, .004, dl) * .5); c = mix3(c, [34, 24, 22], on * smooth(.0052, .002, dl) * .9);
      const wx = (p[0] - X(.95)) / (.0125 * k), wy = (p[1] - .05 * k) / (.0125 * k); if (Math.abs(wx) < 2.7 && Math.abs(wy) < 2.3 && p[2] > .014) { const d = len(wx - Math.round(wx), wy + .3 * Math.round(wx) - Math.round(wy + .3 * Math.round(wx))); c = mix3(c, [64, 46, 38], smooth(.28, .14, d) * .7); }
      const nd = len((p[0] - nz[0] - .006) / (.03 * k), (p[1] - nz[1]) / (.0285 * k), p[2] / (.0385 * k)); c = mix3(c, mix3([26, 21, 22], [86, 78, 80], .55 * smooth(.4, .95, n[1]) + .2 * (noise(P[0] * 340, P[1] * 340, P[2] * 340) - .5)), smooth(1.08, .86, nd)); c = mix3(c, [34, 26, 25], smooth(.0036, .0014, p[2]) * smooth(X(.978), X(.988), p[0]) * smooth(nz[1] - .02 * k, nz[1] - .027 * k, p[1]) * smooth(my, my + .004, p[1]) * .8);
      c = mix3(c, [96, 70, 54], .5 * smooth(.03, .012, len((p[0] - eye[0]) / 1.5, p[1] - eye[1])) * (p[2] > .04 ? 1 : 0)); c = paintEye(c, p, eye, E0.r, {lid: [58, 42, 34], lidR: 1.6, lidK: .8, rim: [13, 11, 10], iris: [[34, 22, 16], [62, 42, 30]], pupil: .62, ax: 1.04, ay: .96});
    }
    return c;
  };
}
const SIZE = 1024, RES = 12, ROW = (SIZE - 6) / SIZE;
function strips(out) { for (let y = SIZE - RES; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const t = x / SIZE, c = mix3([176, 158, 134], [246, 242, 232], smooth(0, .4, t)), o = (y * SIZE + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); } }
/** 수염 — 볼에 뿌리를 묻은 가는 삼각뿔 */
function whiskers(S, f, bones, mesh, wts) {
  const bi = bones.findIndex((b) => b.name === 'spine_0'), hit = hitOf(f), k = S.hk;
  for (const sg of [1, -1]) for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) {
    const x = S.X(.968 - j * .013 - r * .003), y = (.062 - r * .013) * k, b = hit([x, y, .26], [0, 0, -1]), L = L3(.1, .075, S.g) * (.6 + .4 * hash(r, j, 1)) * (j === 3 ? 1.2 : 1), d = nrm([.16 - j * .22, -.42 - r * .14 + .25 * hash(j, r, 2), .9]), root = addV(b, d, -.005), s = nrm(crossV(d, [0, 1, 0])), u = crossV(s, d), rr = .0018, base = mesh.P.length / 3, ring = [0, 1, 2].map((i) => { const a = i / 3 * Math.PI * 2; return [0, 1, 2].map((q) => root[q] + (s[q] * Math.cos(a) + u[q] * Math.sin(a)) * rr); });
    const mid = addV(addV(root, d, L * .55), [0, -.004, 0]), tip = addV(addV(root, d, L), [-.006, -.02, 0]), ring2 = ring.map((q) => [0, 1, 2].map((i) => mid[i] + (q[i] - root[i]) * .6)), M = (q) => [q[0], q[1], q[2] * sg];
    for (const [q, t] of [...ring.map((q) => [q, 0]), ...ring2.map((q) => [q, .5]), [tip, .98]]) { mesh.P.push(...M(q)); mesh.N.push(...M(nrm(addV(sub(q, root), [0, .6, .2], .004)))); mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW); wts.push([[bi, 1]]); }
    for (let i = 0; i < 3; i++) { const q = (i + 1) % 3, F = (a, b2, c) => sg > 0 ? mesh.I.push(base + a, base + b2, base + c) : mesh.I.push(base + a, base + c, base + b2); F(i, q, 3 + i); F(q, 3 + q, 3 + i); F(3 + i, 3 + q, 6); }
  }
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), prof = tube(S.P); { let z = .3; while (prof([S.eye.p[0], S.eye.p[1], z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * .15; }
  const f = makeSdf(S), raw = surface(f, .0064, [-1.03, -.43, -.0064 * 56], [1.06, .34, .0064 * 56]), {pos, idx, nor, err} = await simplify(raw, f, 6900, .02, .0035);
  const bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE), side = (a) => [a, a.map((n) => n.replace('_L', '_R'))], end = (l) => [l.c[0] + l.L * .6, l.c[1], l.c[2]], X = S.X;
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: sw, iters: 9, keepOf: (p) => p[0] > X(.74) || p[1] < -.28 ? .9 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'paw_L']), d: f.fore, pts: [S.fore.S, S.fore.E, S.fore.W, end(S.fore)], soft: [.04, .022], gate: (p) => p[0] > X(.08) && p[0] < X(.62) ? smooth(S.fore.S[1] + .06, S.fore.S[1] - .08, p[1]) * smooth(0, .05, p[2]) : 0, w: .04},
    {names: side(['leg_L', 'knee_L', 'ankle_L']), d: f.hind, pts: [S.hind.S, S.hind.E, S.hind.W, end(S.hind)], soft: [.045, .022], gate: (p) => p[0] > X(-.66) && p[0] < X(.02) ? smooth(S.hind.S[1] + .07, S.hind.S[1] - .08, p[1]) * smooth(0, .05, p[2]) : 0, w: .045},
  ]});
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: X(.7), headK: 2.4, reserve: RES}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE, strips); whiskers(S, f, bones, mesh, wts);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: .7, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/seaotter-build.mjs)', source: 'proportions by eye from public/aqua/fish/sea_otter.webp; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · charts', mesh.charts, 'err', err.toFixed(4), 'bytes', r.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
