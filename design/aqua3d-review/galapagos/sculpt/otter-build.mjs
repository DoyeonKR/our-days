// 수달(유라시아수달 Lutra lutra) — 2026-12-04 밤. 예전 몸은 헤엄 그림을 둥글린 관이라 다리가 없었고 모래사장에서도 그대로 누워 있었다.
// 네 발로 선 자세로 조각한다: 납작하고 넓은 머리 · 굵은 목 · 긴 몸통 · 짧은 다리와 물갈퀴 발 다섯 발가락 · 뿌리가 굵은 긴 꼬리. 비율 · 털빛은 우리 카드 그림(public/aqua/fish/otter.webp)을 눈으로 본 것, 털은 계산으로 칠한다.
// 관절 22: spine_0(머리) neck_1 spine_1(가슴) ~ spine_4(골반) spine_5 · tail_2 ~ 4(꼬리) · fin_*(어깨) fin_*_tip(팔꿈치) paw_*(손목) · leg_* knee_* ankle_* — 움직임은 src/lib/aqua3d/ottermotion.ts
// node design/aqua3d-review/galapagos/sculpt/otter-build.mjs [otter juv_otter fry_otter] [--out 폴더]
import {L3, len, sub, nrm, smin, smax, roundCone, ellipsoid, surface, simplify, unwrap, paintTexture, writeModel} from '../../polar/sculpt-kit.mjs';
import {mix3, addV, crossV, hash, tube, spineWeights, skinWeights, top4, hitOf, aoOf, paintEye, noise, fbm, clamp, smooth} from './creature.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', KEYS = args.length ? args : ['otter', 'juv_otter', 'fry_otter'];
export const GROUND = -.31;
function spec(key) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .42 : 0, m = (a, b) => L3(a, b, g);
  // [x, 윗선, 아랫선, 반폭, 초타원] 꼬리 끝 → 코
  const A = [[-1, .0, -.012, .006, 2], [-.975, .01, -.02, .015, 2], [-.88, .02, -.03, .027, 2], [-.72, .032, -.04, .042, 2], [-.54, .048, -.052, .06, 2], [-.38, .068, -.068, .08, 2], [-.26, .092, -.088, .101, 2], [-.16, .112, -.108, .12, 2], [-.04, .122, -.122, .13, 2.05], [.12, .12, -.13, .13, 2.1], [.28, .112, -.13, .126, 2.1], [.42, .11, -.122, .121, 2.1],
    [.53, .112, -.104, .112, 2], [.63, .116, -.078, .1, 2], [.71, .122, -.052, .092, 2], [.775, .132, -.034, .089, 2], [.83, .136, -.024, .088, 2.1], [.88, .124, -.02, .078, 2.1], [.92, .1, -.02, .064, 2.2], [.955, .087, -.016, .054, 2.2], [.98, .078, -.006, .042, 2.2], [.995, .062, .016, .024, 2], [1, .048, .03, .008, 2]];
  const B = [[-1, -.002, -.014, .006, 2], [-.975, .01, -.022, .016, 2], [-.89, .022, -.034, .03, 2], [-.75, .036, -.046, .048, 2], [-.6, .055, -.058, .068, 2], [-.46, .08, -.078, .092, 2], [-.34, .108, -.102, .118, 2], [-.24, .13, -.126, .138, 2], [-.1, .142, -.142, .149, 2.05], [.06, .14, -.15, .149, 2.1], [.2, .132, -.148, .143, 2.1], [.32, .128, -.138, .136, 2.1],
    [.42, .132, -.114, .126, 2], [.51, .146, -.086, .12, 2], [.6, .164, -.056, .122, 2], [.68, .178, -.034, .124, 2], [.765, .178, -.022, .12, 2.05], [.84, .162, -.018, .106, 2.1], [.9, .126, -.018, .082, 2.2], [.942, .104, -.014, .064, 2.2], [.972, .088, -.002, .046, 2.2], [.992, .068, .02, .026, 2], [.998, .052, .034, .008, 2]];
  // 2026-12-25 — 관처럼 가늘던 몸을 실제 비율로: 꼬리 뿌리는 몸통만큼 굵고 납작하게 뾰족해지고, 허리 위가 둥글게 솟고(걷는 수달의 굽은 등), 가슴 · 배가 더 깊다. 머리(x > .6)는 그대로
  const P = A.map((r, i) => r.map((q, k) => m(q, B[i][k]))).map(([x, t, b, w, e]) => { const tail = smooth(-.2, -.5, x) * smooth(-1, -.93, x), body = smooth(-.55, -.3, x) * smooth(.62, .4, x), hump = Math.exp(-(((x + .14) / .2) ** 2)); return [x, t * (1 + .1 * tail + .1 * body) + .024 * hump, b * (1 + .06 * tail + .1 * body), w * (1 + .3 * tail + .11 * body), e]; });
  return {key, g, P, m,
    fore: {S: [m(.47, .35), m(-.015, -.02), m(.072, .085)], E: [m(.415, .3), m(-.145, -.15), m(.112, .122)], W: [m(.452, .34), m(-.262, -.262), m(.11, .12)], rS: m(.07, .075), rE: m(.05, .055), rW: m(.034, .038), c: [m(.474, .362), GROUND + .02, m(.112, .122)], L: m(.08, .07), r: m(.0142, .015), fan: .3, n: 'f'},
    hind: {S: [m(-.1, -.17), m(-.005, -.01), m(.07, .082)], E: [m(-.025, -.1), m(-.128, -.135), m(.122, .135)], W: [m(-.122, -.19), m(-.238, -.238), m(.12, .13)], rS: m(.098, .106), rE: m(.064, .07), rW: m(.035, .039), c: [m(-.082, -.152), GROUND + .02, m(.122, .132)], L: m(.106, .092), r: m(.015, .0156), fan: .36, n: 'h'},
    eye: {x: m(.888, .868), y: m(.092, .1), r: m(.0142, .0178)}, ear: {x: m(.795, .705), y: m(.1, .118), z: m(.08, .112), r: m(.0225, .027)}, mouth: {x: m(.885, .868), y0: m(.014, .018), y1: m(.004, .004)}};
}
const toeDir = (l, i) => { const a = i / 2 * l.fan * 2 * .5 + .1; return [Math.cos(a), 0, Math.sin(a)]; }, toeLen = (l, i) => l.L * (1 - .05 * (i - .3) ** 2);
function makeSdf(S) {
  const torsoT = tube(S.P), g = S.g, torso = (p) => torsoT(p);
  const legBone = (p, l, hind) => { let d = roundCone(p, l.S, l.E, l.rS, l.rE); d = smin(d, roundCone(p, l.E, l.W, l.rE * .96, l.rW), .03); if (hind) d = smin(d, ellipsoid(p, [l.S[0] + .01, l.S[1] - .05, l.S[2] + .018], [.118, .122, .074]), .055); else d = smin(d, ellipsoid(p, [l.S[0] - .012, l.S[1] - .035, l.S[2] + .01], [.088, .104, .06]), .045); return d; };
  const paw = (p, l) => {
    let d = roundCone(p, [l.W[0], l.W[1], l.W[2]], [l.c[0], l.c[1] + .004, l.c[2]], l.rW, l.rW * .82);
    d = smin(d, ellipsoid(p, [l.c[0] + l.L * .18, l.c[1] - .001, l.c[2] + .006], [l.L * .42, .0165, l.L * .42]), .02);
    for (let i = -2; i <= 2; i++) { const v = toeDir(l, i), L = toeLen(l, i), z0 = l.c[2] + i * l.r * 1.02, a = [l.c[0] + l.L * .16, l.c[1] + .001, z0], b = [l.c[0] + v[0] * L, l.c[1] - .006, z0 + v[2] * L * .9]; d = smin(d, roundCone(p, a, b, l.r, l.r * .8), .009); }
    // 물갈퀴 — 발가락 사이 얇은 막(끝은 오목)
    const q = [p[0] - l.c[0], p[1] - (l.c[1] - .0045), p[2] - l.c[2] - .012], rr = len(q[0], q[2]), an = Math.atan2(q[2], q[0]); if (q[0] > 0 && Math.abs(an - .02) < .62) d = smin(d, Math.max(Math.abs(q[1]) - .0042, rr - l.L * (l.n === 'h' ? .86 : .74), Math.abs(an - .02) * rr - l.fan * 1.35 * rr), .006);
    return smax(d, GROUND - p[1], .006);
  };
  const limb = (p, l, hind) => smin(legBone(p, l, hind), paw(p, l), .016);
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = torso(p);
    if (p[0] > .15 && p[0] < .68) d = smin(d, limb(p, S.fore, false), .045);
    if (p[0] > -.36 && p[0] < .12) d = smin(d, limb(p, S.hind, true), .055);
    if (Math.abs(d) < .04) { const a = Math.atan2(p[1], p[2]), body = smooth(S.m(.78, .66), S.m(.62, .5), p[0]) * smooth(-.97, -.8, p[0]); d -= body * .007 * (noise(p[0] * 15 + 3, a * 10, 2) * .6 + noise(p[0] * 31, a * 21, 6) * .4 - .5); } // 젖은 털 다발 — 빛이 걸리는 굴곡
    if (p[0] > .55) {
      const e = S.ear, q = [p[0] - e.x, p[1] - e.y, p[2] - e.z]; let er = ellipsoid(q, [0, 0, 0], [e.r * .5, e.r, e.r * .8]); er = smax(er, -ellipsoid(q, [e.r * .55, .002, e.r * .35], [e.r * .5, e.r * .62, e.r * .55]), .006); d = smin(d, er, .014);
      d = smin(d, ellipsoid(p, [L3(.952, .94, g), .032, L3(.03, .032, g)], [.036, .029, .027]), .02); // 수염 볼
      d = smin(d, ellipsoid(p, [.94, L3(-.006, -.004, g), 0], [.042, .017, .028]), .018); // 아래턱
      d = smin(d, ellipsoid(p, [S.mouth.x - .03, .035, L3(.066, .076, g)], [.05, .04, .026]), .03); // 뺨
      d = smin(d, ellipsoid(p, [S.eye.x - .012, S.eye.y + S.eye.r * .95, S.ez - .004], [.03, .008, .014]), .012); // 눈두덩
      d = smin(d, ellipsoid(p, [S.eye.x, S.eye.y, S.ez], [S.eye.r, S.eye.r, S.eye.r * .75]), .005);
      d = smin(d, ellipsoid(p, [.992, L3(.058, .062, g), 0], [.014, .0155, .0225]), .008); // 코판
      d = smax(d, -ellipsoid(p, [1.005, L3(.056, .06, g), .011], [.011, .0055, .0052]), .003);
    }
    return d;
  };
  return Object.assign(f, {torso, fore: (p) => limb(p, S.fore, false), hind: (p) => limb(p, S.hind, true)});
}
const SPINE = ['spine_0', 'neck_1', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'tail_2', 'tail_3', 'tail_4'];
function skeleton(S) {
  const m = S.m, at = [[m(.79, .67), m(.05, .07)], [m(.665, .54), m(.02, .03)], [m(.5, .38), m(0, 0)], [m(.29, .2), -.006], [m(.09, .02), -.004], [m(-.1, -.17), m(.002, .002)], [m(-.26, -.35), .002], [m(-.44, -.51), -.002], [m(-.62, -.67), -.005], [m(-.8, -.83), -.006]];
  const B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, l] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`], S.fore], ['spine_4', [`leg_${s}`, `knee_${s}`, `ankle_${s}`], S.hind]]) [l.S, l.E, l.W].forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'tail_2', 'tail_3', 'tail_4', 'paw_L', 'paw_R', 'leg_L', 'leg_R', 'knee_L', 'knee_R', 'ankle_L', 'ankle_R'].map((n) => B.find((b) => b.name === n));
}
const COL = [{back: [80, 70, 62], side: [102, 90, 79], low: [132, 119, 105], pale: [216, 208, 194], paw: [84, 73, 66], web: [108, 93, 84]}, {back: [90, 77, 66], side: [113, 98, 84], low: [141, 125, 109], pale: [218, 210, 196], paw: [90, 77, 69], web: [114, 98, 88]}, {back: [108, 94, 81], side: [128, 113, 98], low: [152, 136, 119], pale: [216, 207, 192], paw: [100, 86, 77], web: [124, 106, 95]}];
function painter(S, f) {
  const g = S.g, C = COL[S.key.startsWith('fry_') ? 2 : S.key.startsWith('juv_') ? 1 : 0], ao = aoOf(f), hit = hitOf(f), eye = hit([S.eye.x + .004, S.eye.y, .3], [0, 0, -1]);
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], dt = f.torso(p), dF = p[0] > .12 && p[0] < .7 ? f.fore(p) : 9, dH = p[0] > -.4 && p[0] < .14 ? f.hind(p) : 9, lg = Math.max(smooth(.006, .05, dt - Math.max(0, dF)), smooth(.006, .05, dt - Math.max(0, dH)));
    const l = p[0] > .12 ? S.fore : S.hind, big = fbm([P[0] * 3.4 + 2, P[1] * 4, P[2] * 3.4], 3) - .5, med = fbm([P[0] * 13, P[1] * 13 + 5, P[2] * 13], 3) - .5, vy = p[1] / .12 + big * .6;
    let c = mix3(C.low, C.side, smooth(-1, -.35, vy)); c = mix3(c, C.back, smooth(-.1, .85, vy)); c = mix3(c, mix3(C.side, C.back, .4), lg * .85); c = c.map((v) => v * (1 + .14 * med + .1 * big));
    // 옅은 턱 · 목 · 가슴 — 뺨에서는 눈 밑 · 귀 밑까지, 가슴으로 갈수록 좁아진다
    // 배 — 가슴에서 사타구니까지 옆구리보다 밝은 은회색(카드 그림), 등 한가운데는 한 톤 짙다
    c = mix3(c, mix3(C.low, C.pale, .42), smooth(-.5, -1.05, vy) * smooth(-.62, -.4, p[0]) * (1 - lg) * .78); c = mix3(c, C.back.map((v) => v * .8), smooth(.55, 1.05, vy) * smooth(.9, .7, p[0]) * .5);
    const hx = smooth(S.m(.28, .18), S.m(.62, .5), p[0]), lineY = L3(-.085, S.m(.058, .07), smooth(S.m(.5, .38), S.m(.83, .74), p[0])) + .03 * smooth(.95, 1, p[0]), pale = hx * smooth(.022, -.022, p[1] - lineY + .05 * med); c = mix3(c, C.pale, pale * (1 - lg) * .92);
    // 털 — 몸은 머리에서 꼬리로, 다리는 아래로 흐르는 젖은 가닥(굵은 다발 + 가는 결)
    const a = Math.atan2(p[1], p[2]), hk = smooth(S.m(.66, .52), S.m(.8, .68), p[0]); let s = 0, t = 0; for (let i = 0; i < 5; i++) { s += noise(p[0] * 30 + i * .45 + 9, a * 30 + i * .2, p[2] * 6); t += noise(p[0] * 62 + i * .5, a * 74 + i * .1, 3 + p[2] * 9); } s = s / 5 - .5; t = t / 5 - .5; let s2 = 0, t2 = 0; for (let i = 0; i < 5; i++) { s2 += noise(p[1] * 34 + i * .45 + 2, p[0] * 70, p[2] * 70); t2 += noise(p[1] * 66 + i * .5, p[0] * 150, p[2] * 150 + 4); } s2 = s2 / 5 - .5; t2 = t2 / 5 - .5;
    const fur = L3(s, s2, lg), fine = L3(t, t2, lg), soft = L3(1, .5, hk) * (1 - .45 * pale); c = c.map((v) => v * (1 + soft * (.62 * fur + .62 * fine))); c = mix3(c, mix3(c, [170, 146, 118], .5), smooth(.08, .2, fur) * soft * .45 * smooth(-.3, .6, n[1]));
    // 발 — 털이 짧고 짙은 살, 물갈퀴와 발가락 사이 골, 발톱
    const pw = smooth(l.W[1] + .03, l.W[1] - .02, p[1]) * Math.max(lg, smooth(-.2, -.24, p[1])); if (pw > 0) {
      let k = mix3(C.paw, C.web, .4 + med); const q = [p[0] - l.c[0], p[2] - l.c[2]]; let best = 9, along = 0; for (let i = -2; i <= 2; i++) { const v = toeDir(l, i), L = toeLen(l, i), z0 = i * l.r * 1.02, dx = q[0] - l.L * .16, dz = q[1] - z0, ux = v[0] * L - l.L * .16, uz = v[2] * L * .9, uu = ux * ux + uz * uz, u = clamp((dx * ux + dz * uz) / uu), d = len(dx - ux * u, dz - uz * u); if (d < best) { best = d; along = (dx * ux + dz * uz) / uu; } }
      const gap = smooth(l.r * .55, l.r * 1.15, best) * smooth(.02, .035, q[0]); k = mix3(k, C.web.map((v) => v * 1.04), gap * .7); k = k.map((v) => v * (1 - .34 * smooth(l.r * .75, l.r * .98, best) * smooth(l.r * 1.5, l.r * 1.05, best) * smooth(.01, .03, q[0]))); k = mix3(k, [38, 32, 29], smooth(.94, 1.04, along) * smooth(l.r, l.r * .5, best)); c = mix3(c, k, pw * smooth(-.01, .03, q[0] + .02)); if (n[1] < -.6) c = mix3(c, [96, 78, 70], pw * .7);
    }
    c = c.map((v) => v * ao(P, n));
    if (p[0] > S.m(.66, .56)) {
      const E = S.ear, e = [p[0] - E.x - E.r * .3, p[1] - E.y, p[2] - E.z - E.r * .2]; c = mix3(c, [60, 44, 35], smooth(E.r * .7, E.r * .25, len(e[0], e[1], e[2])) * .75);
      const b = clamp((1 - p[0]) / (1 - S.mouth.x)), my = L3(S.mouth.y0, S.mouth.y1, smooth(.1, .7, b)) + .013 * smooth(.7, 1, b), on = smooth(S.mouth.x - .006, S.mouth.x + .01, p[0]), dl = Math.abs(p[1] - my); c = mix3(c, c.map((v) => v * .66), on * smooth(.011, .003, dl) * .5); c = mix3(c, [30, 22, 20], on * smooth(.0044, .0016, dl) * .9);
      const wx = (p[0] - S.m(.95, .938)) / .0105, wy = (p[1] - .034) / .0092; if (Math.abs(wx) < 2.7 && Math.abs(wy) < 2.2 && p[2] > .012) { const d = len(wx - Math.round(wx), wy + .3 * Math.round(wx) - Math.round(wy + .3 * Math.round(wx))); c = mix3(c, [52, 38, 30], smooth(.28, .14, d) * .7); }
      const nd = len((p[0] - 1.0) / .026, (p[1] - S.m(.06, .064)) / .0185, p[2] / .0265); c = mix3(c, mix3([28, 23, 23], [88, 80, 80], .55 * smooth(.5, .95, n[1]) + .2 * (noise(P[0] * 380, P[1] * 380, P[2] * 380) - .5)), smooth(1.08, .86, nd)); c = mix3(c, [26, 20, 20], smooth(.003, .0012, p[2]) * smooth(.982, .99, p[0]) * smooth(S.m(.046, .05), S.m(.04, .044), p[1]) * smooth(my, my + .003, p[1]) * .8);
      c = mix3(c, [44, 33, 27], .5 * smooth(.016, .005, len((p[0] - eye[0] - S.eye.r * 1.1) / 1.6, p[1] - eye[1] + S.eye.r * .5)) * (p[2] > .03 ? 1 : 0));
      c = paintEye(c, p, eye, S.eye.r, {lid: C.back.map((v) => v * .55), lidR: 1.7, lidK: .75, rim: [13, 11, 10], iris: [[40, 26, 18], [74, 48, 32]], pupil: .6, ax: 1.06, ay: .94});
    }
    return c;
  };
}
const SIZE = 1024, RES = 12, ROW = (SIZE - 6) / SIZE;
function strips(out) { for (let y = SIZE - RES; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const t = x / SIZE, c = mix3([110, 92, 74], [226, 216, 196], smooth(0, .5, t)), o = (y * SIZE + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); } }
/** 수염 — 볼에 뿌리를 묻은 가는 삼각뿔 */
function whiskers(S, f, bones, mesh, wts) {
  const bi = bones.findIndex((b) => b.name === 'spine_0'), hit = hitOf(f);
  for (const sg of [1, -1]) for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
    const x = .968 - k * .012 - r * .003, y = .046 - r * .0095, b = hit([x, y, .2], [0, 0, -1]), L = L3(.08, .062, S.g) * (.6 + .4 * hash(r, k, 1)) * (k === 3 ? 1.2 : 1), d = nrm([.18 - k * .24, -.3 - r * .12 + .25 * hash(k, r, 2), .9]), root = addV(b, d, -.005), s = nrm(crossV(d, [0, 1, 0])), u = crossV(s, d), rr = .0015, base = mesh.P.length / 3, ring = [0, 1, 2].map((i) => { const a = i / 3 * Math.PI * 2; return [0, 1, 2].map((j) => root[j] + (s[j] * Math.cos(a) + u[j] * Math.sin(a)) * rr); });
    const mid = addV(addV(root, d, L * .55), [0, -.003, 0]), tip = addV(addV(root, d, L), [-.006, -.014, 0]), ring2 = ring.map((q) => [0, 1, 2].map((j) => mid[j] + (q[j] - root[j]) * .6)), M = (q) => [q[0], q[1], q[2] * sg];
    for (const [q, t] of [...ring.map((q) => [q, 0]), ...ring2.map((q) => [q, .5]), [tip, .98]]) { mesh.P.push(...M(q)); mesh.N.push(...M(nrm(addV(sub(q, root), [0, .6, .2], .004)))); mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW); wts.push([[bi, 1]]); }
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, F = (a, b2, c) => sg > 0 ? mesh.I.push(base + a, base + b2, base + c) : mesh.I.push(base + a, base + c, base + b2); F(i, j, 3 + i); F(j, 3 + j, 3 + i); F(3 + i, 3 + j, 6); }
  }
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), prof = tube(S.P); { let z = .2; while (prof([S.eye.x, S.eye.y, z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * .18; }
  const f = makeSdf(S), raw = surface(f, .0058, [-1.03, -.34, -.24], [1.04, .24, .24]), {pos, idx, nor, err} = await simplify(raw, f, 6500, .02, .0035);
  const bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE), side = (a) => [a, a.map((n) => n.replace('_L', '_R'))], end = (l) => [l.c[0] + l.L * .6, l.c[1], l.c[2]];
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: sw, iters: 9, keepOf: (p) => p[0] > S.m(.78, .66) || p[1] < -.22 ? .9 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'paw_L']), d: f.fore, pts: [S.fore.S, S.fore.E, S.fore.W, end(S.fore)], soft: [.035, .02], gate: (p) => p[0] > .14 && p[0] < .68 ? smooth(S.fore.S[1] + .07, S.fore.S[1] - .06, p[1]) * smooth(0, .04, p[2]) : 0, w: .035},
    {names: side(['leg_L', 'knee_L', 'ankle_L']), d: f.hind, pts: [S.hind.S, S.hind.E, S.hind.W, end(S.hind)], soft: [.04, .02], gate: (p) => p[0] > -.36 && p[0] < .12 ? smooth(S.hind.S[1] + .08, S.hind.S[1] - .06, p[1]) * smooth(0, .04, p[2]) : 0, w: .04},
  ]});
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: S.m(.76, .64), headK: 2.6, reserve: RES}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE, strips); whiskers(S, f, bones, mesh, wts);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: .66, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/otter-build.mjs)', source: 'proportions by eye from public/aqua/fish/otter.webp; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · verts', mesh.P.length / 3, 'charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, 'sole', r.sole?.toFixed?.(3), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
