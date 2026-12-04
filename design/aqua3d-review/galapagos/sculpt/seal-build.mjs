// 점박이물범(Phoca largha) — 2026-12-05. 예전 몸은 얼룩을 흩뿌린 매끈한 관에 뒷지느러미가 노 두 장처럼 꽂혀 있었고 앞발 · 얼굴이 거의 없었다.
// 물범은 귓바퀴가 없고 앞지느러미가 짧으며(발톱 다섯) 뒷지느러미가 늘 뒤로 뻗어 발바닥을 맞댄다 — 땅에서 앞으로 못 돌린다. 둥근 머리 · 짧은 주둥이 · 큰 눈 · 통통한 몸. 새끼는 흰 배냇털에 머리가 크다.
// 비율 · 빛깔은 우리 카드(public/aqua/fish/*spotted_seal.webp)를 눈으로 본 것, 무늬는 계산으로 칠한다.
// 관절 22: spine_0 머리 · neck_1 · spine_1 가슴 ~ spine_5 골반 · tail_1 · 앞발 넷(fin · fin_tip · paw · blade) × 2 · 뒷지느러미 셋(leg · ankle · toe) × 2. 움직임 src/lib/aqua3d/sealmotion.ts
// node design/aqua3d-review/galapagos/sculpt/seal-build.mjs [키…] [--out 폴더]
import {smax, smin, L3, len, sub, nrm, roundCone, ellipsoid, surface, simplify, unwrap, paintTexture, writeModel} from '../../polar/sculpt-kit.mjs';
import {mix3, crossV, addV, hash, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, hitOf, aoOf, cell, paintEye, noise, fbm, clamp, smooth} from './creature.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', KEYS = args.length ? args : ['spotted_seal', 'juv_spotted_seal', 'fry_spotted_seal'];
const NECK = .56;
function spec(key) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .4 : 0, slim = key.startsWith('juv_') ? .93 : 1, nk = L3(NECK, .42, g), hk = (1 - nk) / (1 - NECK), bk = (nk + .74) / (NECK + .74), fat = L3(1, 1.04, g) * slim, X = (x) => x > NECK ? nk + (x - NECK) * hk : -.74 + (x + .74) * bk, K = (x) => L3(fat, hk * .93, smooth(NECK - .2, NECK + .12, x));
  const P = [[-.74, .022, -.022, .014, 2], [-.71, .036, -.036, .036, 2], [-.64, .058, -.062, .064, 2], [-.54, .092, -.104, .1, 2], [-.4, .136, -.154, .146, 2.05], [-.22, .178, -.196, .19, 2.1], [-.02, .202, -.216, .213, 2.15], [.16, .206, -.216, .215, 2.15], [.32, .19, -.204, .198, 2.1], [.45, .168, -.178, .17, 2.05],
    [.56, .156, -.146, .146, 2], [.65, .156, -.118, .132, 2], [.735, .166, -.1, .13, 2], [.81, .163, -.088, .125, 2.05], [.87, .138, -.08, .109, 2.1], [.918, .102, -.074, .087, 2.15], [.955, .078, -.064, .068, 2.2], [.982, .064, -.046, .046, 2.2], [.998, .046, -.012, .022, 2], [1.003, .032, .004, .008, 2]].map(([x, t, b, w, e]) => [X(x), t * K(x), b * K(x), w * K(x), e]);
  const H = (x, y, z) => [X(x), y * hk * .93, z * hk * .93], s = L3(1, .9, g), S = [X(.36), -.105 * fat, .15 * fat], E = addV(S, [-.06 * s, -.05 * s, .052 * s]), W = addV(E, [-.035 * s, -.03 * s, .04 * s]), blade = frame(W, [-.66, -.3, .69], [.7, -.1, .6]), bl = .205 * s, T1 = toWorld(blade, [bl * .5, 0, 0]), T2 = toWorld(blade, [bl, -.01, 0]);
  const Hp = [-.64, -.002, .034], Kn = [-.745, -.004, .062], hb = frame(Kn, [-.975, 0, .22], [0, 1, 0]), hl = .255 * s, HT1 = toWorld(hb, [hl * .5, 0, 0]), HT2 = toWorld(hb, [hl, 0, 0]);
  return {key, g, P, X, H, hk: hk * .93, fat, s, S, E, W, blade, bl, T1, T2, Hp, Kn, hb, hl, HT1, HT2, eye: {p: H(.884, .078, 0), r: L3(.0205, .0235, g)}, nose: H(.99, .046, 0)};
}
/* 뒷지느러미 — 부채꼴: 바깥 두 발가락이 길고 가운데가 오목하다. 폭은 위아래(y), 두께는 얇다 */
const fanW = (S, u) => S.s * (.034 + .078 * smooth(0, .95, u)), fanL = (S, v) => S.hl * (.8 + .22 * Math.abs(v) ** 1.6 - .02 * Math.cos(v * 12));
const padW = (S, u) => S.s * (.05 - .006 * u) * (1 - .55 * smooth(.72, 1.05, u));
function makeSdf(S) {
  const torso = tube(S.P), g = S.g, k = S.hk, h = S.H;
  const fore = (p) => { let d = smin(roundCone(p, S.S, S.E, .062 * S.s, .046 * S.s), roundCone(p, S.E, S.W, .046 * S.s, .036 * S.s), .03); const q = toLocal(S.blade, p), u = q[0] / S.bl; if (u > -.4 && u < 1.5) { const w = padW(S, clamp(u)), th = .02 * S.s * (1 - .62 * clamp(u)) + .0022 * Math.cos(q[1] / w * 7.2) * smooth(.2, .6, u), tip = S.bl * (1 - .16 * Math.max(0, -q[1] / w) - .05 * (q[1] / w) ** 2); d = smin(d, Math.max(Math.abs(q[2]) - th, Math.abs(q[1]) - w, q[0] - tip, -q[0] - .02) - .004, .02);
    for (let i = -2; i <= 2; i++) { const y = i * .0165 * S.s, x = S.bl * (1 - .16 * Math.max(0, i * -.33) - .05 * (i * .33) ** 2); d = smin(d, roundCone(q, [x - .014, y, .006], [x + .016 * S.s, y * 1.04, -.004], .0052 * S.s, .0018), .003); } } return d; };
  const hind = (p) => { let d = roundCone(p, S.Hp, S.Kn, .046 * S.s, .03 * S.s); const q = toLocal(S.hb, p), u = clamp(q[0] / S.hl); if (q[0] > -.08) { const w = fanW(S, u), v = q[1] / w, th = (.0135 * (1 - .62 * u) + .0026 * Math.cos(v * 6.28 * 1.02)) * S.s; d = smin(d, Math.max(Math.abs(q[2]) - th, Math.abs(q[1]) - w, q[0] - fanL(S, clamp(v, -1, 1)), -q[0] - .03) - .0035, .022); } return d; };
  const f = (Q) => {
    const p = [Q[0], Q[1], Math.abs(Q[2])]; let d = torso(p) - .008 * (noise(p[0] * 4.5 + 3, p[1] * 6, p[2] * 6 + 1) - .5) * smooth(S.X(.8), S.X(.66), p[0]);
    if (p[0] > S.X(-.12) && p[0] < S.X(.56) && p[2] > .02) d = smin(d, fore(p), .035);
    if (p[0] < -.52) d = smin(d, hind(p), .03);
    if (p[0] > S.X(.66)) {
      d = smin(d, ellipsoid(p, h(.952, .018, .037), [.046, .036, .034].map((v) => v * k)), .02); d = smin(d, ellipsoid(p, h(.936, -.038, 0), [.052, .026, .036].map((v) => v * k)), .018); d = smin(d, ellipsoid(p, h(.85, .012, .086), [.075, .062, .038].map((v) => v * k)), .035);
      const e = S.eye; d = smin(d, ellipsoid(p, [e.p[0] - .014, e.p[1] + e.r * .95, S.ez - .006], [.034, .011, .018]), .014); d = smin(d, ellipsoid(p, [e.p[0], e.p[1], S.ez], [e.r, e.r, e.r * .78]), .006);
      const n = S.nose; d = smin(d, ellipsoid(p, [n[0] - .006, n[1], 0], [.02, .02, .028].map((v) => v * k)), .012); const q = [p[0] - n[0] - .012 * k, p[1] - n[1] - .004 * k, p[2] - .0125 * k], c = .5, r = [q[0], q[1] * Math.cos(c) - q[2] * Math.sin(c), q[1] * Math.sin(c) + q[2] * Math.cos(c)]; d = smax(d, -ellipsoid(r, [0, 0, 0], [.014, .0135, .0045].map((v) => v * k)), .003); // 비스듬한 콧구멍
      d = smax(d, -ellipsoid(p, h(.79, .052, .128), [.011, .008, .014].map((v) => v * k)), .006); // 귓구멍
    } void g;
    return d;
  };
  return Object.assign(f, {torso, fore, hind});
}
const SPINE = ['spine_0', 'neck_1', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'tail_1'];
function skeleton(S) {
  const at = [[.75, .02], [.6, 0], [.44, 0], [.22, 0], [-.02, 0], [-.24, 0], [-.44, 0], [-.6, 0]].map(([x, y]) => [S.X(x), y]), B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, ps] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`], [S.S, S.E, S.W, S.T1]], ['tail_1', [`leg_${s}`, `ankle_${s}`, `toe_${s}`], [S.Hp, S.Kn, S.HT1]]]) ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'tail_1', 'paw_L', 'paw_R', 'blade_L', 'blade_R', 'leg_L', 'leg_R', 'ankle_L', 'ankle_R', 'toe_L', 'toe_R'].map((n) => B.find((b) => b.name === n));
}
const COL = [{back: [112, 112, 114], side: [158, 157, 154], belly: [206, 202, 192], face: [170, 166, 160], flip: [116, 112, 108], spot: [44, 43, 44], n: 1}, {back: [92, 100, 106], side: [136, 144, 144], belly: [196, 200, 190], face: [138, 144, 144], flip: [100, 104, 104], spot: [42, 46, 50], n: .8}, {back: [232, 226, 212], side: [240, 235, 222], belly: [238, 230, 212], face: [242, 238, 228], flip: [226, 216, 200], spot: [148, 142, 134], n: .22}];
function painter(S, f) {
  const g = S.g, pup = g > .9, C = COL[pup ? 2 : S.key.startsWith('juv_') ? 1 : 0], ao = aoOf(f), hit = hitOf(f), eye = hit([S.eye.p[0] + .004, S.eye.p[1], .34], [0, 0, -1]), k = S.hk, nz = S.nose, X = S.X;
  /* 점 — 크기 다른 두 층. 등에 빽빽하고 배로 갈수록 드물다. 몸을 따라 조금 길쭉하다 */
  const spots = (P, q, keep, r0, r1, sd) => { const c = cell(P[0] * q * .72 + sd, P[1] * q, P[2] * q, .8); if (c[1] > keep) return 0; const r = L3(r0, r1, hash(c[1] * 917, sd, 3)), w = .16 * (noise(P[0] * q * 2.6 + sd, P[1] * q * 2.6, P[2] * q * 2.6) - .5); return smooth(r + .07, r - .03, c[2] + w); };
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], dt = f.torso(p), fk = p[0] > X(-.14) && p[0] < X(.58) ? smooth(.008, .045, dt - Math.max(0, f.fore(p))) : 0, hk = p[0] < -.55 ? smooth(.004, .03, dt - Math.max(0, f.hind(p))) : 0, big = fbm([P[0] * 3, P[1] * 4, P[2] * 3 + 4], 3) - .5, med = fbm([P[0] * 11 + 3, P[1] * 11, P[2] * 11], 3) - .5;
    const vy = p[1] / .205 + big * .5; let c = mix3(C.belly, C.side, smooth(-.8, -.1, vy)); c = mix3(c, C.back, smooth(.05, .85, vy)); c = c.map((v) => v * (1 + (pup ? .06 : .13) * med + .08 * big)); c = mix3(c, C.face, smooth(X(.8), X(.93), p[0]) * .6);
    const dens = C.n * L3(.4, .95, smooth(-.9, .4, vy)), hd = smooth(X(.6), X(.78), p[0]), sp = Math.max(spots(P, 16.5, dens * .8, .18, .4, 3), spots(P, 29, dens * .72, .18, .38, 11) * .9, hd * spots(P, 42, dens * .8, .2, .36, 23)) * (1 - .92 * smooth(X(.89), X(.95), p[0])) * (1 - .6 * hd * (p[0] < X(.86) ? 0 : 1)); if (!pup) c = mix3(c, mix3(C.side, [214, 210, 200], .6), smooth(.02, .5, sp) * .0 + .22 * smooth(.35, .8, noise(P[0] * 9, P[1] * 12, P[2] * 12 + 7)) * smooth(0, .7, vy)); c = mix3(c, C.spot, clamp(sp) * (pup ? .55 : .9));
    const a = Math.atan2(p[1], p[2]); let s = 0; for (let i = 0; i < 5; i++) s += noise(p[0] * 40 + i * .45 + 9, a * 60 + i * .13, p[2] * 8); s = s / 5 - .5; const t = noise(P[0] * 90, P[1] * 200, P[2] * 200) - .5; c = c.map((v) => v * (1 + (pup ? .34 : .2) * s + .07 * t));
    if (fk > 0) { const q = toLocal(S.blade, p), u = clamp(q[0] / S.bl), w = padW(S, u), on = smooth(-.02, .05, q[0]) * fk, ln = .5 + .5 * Math.cos(q[1] / w * 7.2); let m = mix3(c, C.flip.map((v) => v * (.82 + .3 * ln)), .6); c = mix3(c, m, on); for (let i = -2; i <= 2; i++) { const y = i * .0165 * S.s, x = S.bl * (1 - .16 * Math.max(0, i * -.33) - .05 * (i * .33) ** 2); c = mix3(c, [50, 44, 40], on * smooth(.008, .004, Math.abs(q[1] - y)) * smooth(x - .012, x - .003, q[0])); } }
    if (hk > 0) { const q = toLocal(S.hb, p), u = clamp(q[0] / S.hl), w = fanW(S, u), v = q[1] / w, on = smooth(0, .06, q[0]) * hk, ln = .5 + .5 * Math.cos(v * 6.28 * 1.02); let m = mix3(C.flip.map((x) => x * .62), C.flip.map((x) => x * 1.12), ln); m = mix3(m, C.flip.map((x) => x * .7), .5 * smooth(.6, 1, u)); c = mix3(c, m, on * .9); for (let i = -2; i <= 2; i++) c = mix3(c, [52, 46, 42], on * smooth(1.2, .8, len((q[0] - fanL(S, i * .49) * .93) / .012, (q[1] - i * .49 * fanW(S, .9)) / .0042)) * .8); }
    c = c.map((v) => v * ao(P, n));
    if (p[0] > X(.68)) {
      const ear = S.H(.79, .052, .128); c = mix3(c, [46, 42, 42], smooth(.012 * k, .005 * k, len(p[0] - ear[0], p[1] - ear[1])) * (p[2] > .07 ? .8 : 0));
      const nd = len((p[0] - nz[0] - .006) / (.026 * k), (p[1] - nz[1]) / (.021 * k), p[2] / (.028 * k)); c = mix3(c, mix3([34, 31, 33], [92, 88, 90], .5 * smooth(.4, .95, n[1])), smooth(1.1, .85, nd) * (pup ? .95 : .9));
      const mx0 = X(.882), b = clamp((nz[0] + .01 - p[0]) / (nz[0] + .01 - mx0)), my = L3(-.018, -.03, smooth(.1, .7, b)) * k + .022 * k * smooth(.66, 1, b), on = smooth(mx0 - .006, mx0 + .012, p[0]), dl = Math.abs(p[1] - my); c = mix3(c, c.map((v) => v * .66), on * smooth(.014, .004, dl) * .5); c = mix3(c, [34, 28, 28], on * smooth(.0052, .002, dl) * .9); c = mix3(c, [36, 30, 30], smooth(.0032, .0012, p[2]) * smooth(X(.97), X(.985), p[0]) * smooth(nz[1] - .016 * k, nz[1] - .022 * k, p[1]) * smooth(my, my + .004, p[1]) * .8);
      const wx = (p[0] - X(.952)) / (.0125 * k), wy = (p[1] - .02 * k) / (.0115 * k); if (Math.abs(wx) < 2.8 && Math.abs(wy) < 2.3 && p[2] > .014) { const d = len(wx - Math.round(wx), wy + .25 * Math.round(wx) - Math.round(wy + .25 * Math.round(wx))); c = mix3(c, [54, 48, 46], smooth(.28, .14, d) * .75); }
      c = mix3(c, pup ? [196, 184, 168] : [70, 66, 64], .5 * smooth(.034, .014, len((p[0] - eye[0] - .004) / 1.35, p[1] - eye[1] + .004)) * (p[2] > .04 ? 1 : 0)); c = paintEye(c, p, eye, S.eye.r, {lid: pup ? [92, 82, 74] : [40, 37, 37], lidR: 1.5, lidK: .85, rim: [12, 11, 12], iris: [[24, 18, 16], [46, 36, 30]], pupil: .7, ax: 1.04, ay: .97});
    }
    return c;
  };
}
const SIZE = 1024, RES = 12, ROW = (SIZE - 6) / SIZE;
function strips(out) { for (let y = SIZE - RES; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const t = x / SIZE, c = mix3([170, 162, 150], [246, 243, 236], smooth(0, .4, t)), o = (y * SIZE + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); } }
function whiskers(S, f, bones, mesh, wts) {
  const bi = bones.findIndex((b) => b.name === 'spine_0'), hit = hitOf(f), k = S.hk;
  for (const sg of [1, -1]) for (let r = 0; r < 4; r++) for (let j = 0; j < 4; j++) {
    const x = X0(S, .97 - j * .013 - r * .003), y = (.038 - r * .0115) * k, b = hit([x, y, .26], [0, 0, -1]), L = L3(.09, .075, S.g) * (.6 + .4 * hash(r, j, 1)) * (j === 3 ? 1.2 : 1), d = nrm([.14 - j * .22, -.36 - r * .12 + .25 * hash(j, r, 2), .9]), root = addV(b, d, -.005), s = nrm(crossV(d, [0, 1, 0])), u = crossV(s, d), rr = .0018, base = mesh.P.length / 3, ring = [0, 1, 2].map((i) => { const a = i / 3 * Math.PI * 2; return [0, 1, 2].map((q) => root[q] + (s[q] * Math.cos(a) + u[q] * Math.sin(a)) * rr); });
    const mid = addV(addV(root, d, L * .55), [0, -.004, 0]), tip = addV(addV(root, d, L), [-.006, -.018, 0]), ring2 = ring.map((q) => [0, 1, 2].map((i) => mid[i] + (q[i] - root[i]) * .6)), M = (q) => [q[0], q[1], q[2] * sg];
    for (const [q, t] of [...ring.map((q) => [q, 0]), ...ring2.map((q) => [q, .5]), [tip, .98]]) { mesh.P.push(...M(q)); mesh.N.push(...M(nrm(addV(sub(q, root), [0, .6, .2], .004)))); mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW); wts.push([[bi, 1]]); }
    for (let i = 0; i < 3; i++) { const q = (i + 1) % 3, F = (a, b2, c) => sg > 0 ? mesh.I.push(base + a, base + b2, base + c) : mesh.I.push(base + a, base + c, base + b2); F(i, q, 3 + i); F(q, 3 + q, 3 + i); F(3 + i, 3 + q, 6); }
  }
}
const X0 = (S, x) => S.X(x);
async function build(key) {
  const S = spec(key), t0 = Date.now(), prof = tube(S.P); { let z = .3; while (prof([S.eye.p[0], S.eye.p[1], z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * .18; }
  const h = .0062, f = makeSdf(S), raw = surface(f, h, [-1.05, -.34, -h * 72], [1.04, .27, h * 72]), {pos, idx, nor, err} = await simplify(raw, f, 6700, .02, .0035);
  const bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE), side = (a) => [a, a.map((n) => n.replace('_L', '_R'))];
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: sw, iters: 9, keepOf: (p) => p[0] > S.X(.8) || p[0] < -.8 ? .9 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'paw_L', 'blade_L']), d: f.fore, pts: [S.S, S.E, S.W, S.T1, S.T2], soft: [.03, .025, .04], gate: (p) => p[0] > S.X(-.14) && p[0] < S.X(.58) ? smooth(S.S[2] - .02, S.S[2] + .05, p[2]) : 0, w: .03},
    {names: side(['leg_L', 'ankle_L', 'toe_L']), d: f.hind, pts: [S.Hp, S.Kn, S.HT1, S.HT2], soft: [.03, .045], gate: (p) => p[0] < -.6 ? smooth(0, .03, p[2]) : 0, w: .022},
  ]});
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: S.X(.74), headK: 2.2, reserve: RES}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE, strips); whiskers(S, f, bones, mesh, wts);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: .62, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/seal-build.mjs)', source: 'proportions by eye from public/aqua/fish/spotted_seal.webp; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · charts', mesh.charts, 'err', err.toFixed(4), 'bytes', r.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
