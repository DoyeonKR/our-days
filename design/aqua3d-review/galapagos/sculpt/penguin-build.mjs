// 펭귄 다섯(갈라파고스 · 황제 · 젠투 · 턱끈 · 아델리)의 몸 — 남극 넷은 2026-12-04 밤에 더했다(KIND 표와 painter 의 머리 갈래만 다르다). 예전 남극 넷은 부위로 지은 몸이라 배 · 등이 울퉁불퉁하고 다리 관절이 하나였다.
// 갈라파고스 펭귄 새 몸(2026-12-04) — 예전 몸은 배가 자로 자른 듯 평평했고 다리 관절이 하나뿐이라 서면 발이 매달려 있었다.
// 거리 함수로 한 몸을 조각한다(creature.mjs). 짓는 자세: 헤엄치는 어뢰 몸 · 날개는 옆 · 뒤로 · 발은 뒤 · 아래 45°(헤엄에선 뒤로 뻗고 땅에선 앞으로 꺾는 가운데).
// 관절 20: spine_0 머리 · neck_1 · neck_2 · spine_1 어깨 · 2 가슴 · 3 배 · 4 골반 · 5 꼬리 · 날개 셋(fin · fin_tip · hand) × 2 · 다리 셋(thigh · shank · foot) × 2. 목 관절은 목구멍 쪽에 두어 서서 고개를 숙여도 목구멍이 접히지 않는다. 움직임은 src/lib/aqua3d/penguinmotion.ts
// node design/aqua3d-review/galapagos/sculpt/penguin-build.mjs [키…] [--out 폴더]
import {L3, len, sub, dot, nrm, smin, smax, roundCone, ellipsoid, surface, simplify, unwrap, paintTexture, writeModel, mix3, addV, hash, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, hitOf, aoOf, cell, paintEye, noise, fbm, clamp, smooth} from './deps.mjs';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', ALL = ['galapagos_penguin', 'emperor_penguin', 'gentoo_penguin', 'chinstrap_penguin', 'adelie_penguin'], KEYS = args.length ? args : ALL.flatMap((K) => [K, 'juv_' + K, 'fry_' + K]), SIZE = 1024, mul = (c, k) => c.map((v) => v * k);

/** 종마다 다른 것 — head 머리 크기 · body 몸 굵기 · bill 부리 굵기 · bx 부리가 시작되는 자리 · tail 꼬리 길이 · wing 날개 길이. 빛깔은 [어른, 어린 것, 새끼] */
const KIND = {
  galapagos_penguin: {sp: 'gala', head: 1, body: 1, bill: 1, bx: 0, tail: 1, wing: 1},
  emperor_penguin: {sp: 'emperor', head: .86, body: 1.03, bill: .68, bx: 0, tail: 1, wing: 1.02, back: [[58, 66, 82], [84, 92, 106], [150, 152, 154]], edge: [[96, 108, 128], [120, 128, 142], [176, 178, 180]], hd: [[26, 27, 32], [58, 62, 70], [34, 34, 38]], white: [[246, 242, 230], [238, 236, 230], [196, 197, 198]], bc: [[222, 104, 62], [120, 96, 92], [60, 56, 58]], foot: [[38, 36, 40], [44, 42, 46], [52, 50, 54]], iris: [[52, 34, 26], [86, 56, 40]]},
  gentoo_penguin: {sp: 'gentoo', head: .97, body: .97, bill: .86, bx: 0, tail: 1.75, wing: 1.04, back: [[40, 45, 58], [58, 64, 78], [118, 120, 126]], edge: [[74, 84, 102], [92, 100, 114], [146, 148, 154]], hd: [[24, 26, 33], [40, 44, 54], [98, 100, 108]], white: [[244, 243, 238], [240, 239, 234], [226, 224, 220]], bc: [[236, 92, 34], [226, 112, 52], [150, 92, 66]], foot: [[240, 132, 52], [232, 138, 70], [222, 146, 92]], iris: [[70, 42, 26], [116, 72, 44]]},
  chinstrap_penguin: {sp: 'chin', head: .95, body: .96, bill: .68, tip: 1.16, /* 2026-12-29 시트에서 잰 부리 — 예전 .92 는 밑동이 1.5배 두꺼웠고, 끝은 반대로 가늘었다(tip 끝의 두께 배수) */ feather: true, bx: 0, tail: 1.65, wing: 1.02, back: [[41, 39, 39], [61, 60, 62], [150, 152, 154]], edge: [[62, 60, 61], [86, 85, 88], [178, 179, 180]], hd: [[25, 24, 24], [42, 42, 45], [126, 128, 130]], white: [[246, 246, 243], [240, 240, 236], [204, 205, 204]], bc: [[34, 32, 36], [44, 42, 46], [46, 44, 48]], foot: [[232, 158, 148], [224, 160, 150], [206, 158, 148]], iris: [[48, 28, 20], [98, 60, 42]], irisFry: [[112, 52, 24], [188, 104, 46]] /* 새끼는 카드의 호박색 눈 */},
  adelie_penguin: {sp: 'adelie', head: 1, body: .97, bill: 1.04, bx: .07, tail: 1.75, wing: 1, back: [[36, 42, 58], [60, 68, 84], [84, 76, 70]], edge: [[70, 84, 108], [94, 104, 120], [112, 102, 94]], hd: [[20, 22, 28], [44, 48, 58], [56, 50, 47]], white: [[247, 246, 243], [242, 241, 238], [108, 98, 90]], bc: [[126, 54, 40], [70, 52, 48], [44, 40, 40]], foot: [[236, 170, 158], [226, 168, 156], [190, 146, 134]], iris: [[60, 34, 22], [112, 62, 38]]},
};
function spec(key) {
  const N = KIND[key.replace(/^(juv|fry)_/, '')];
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .42 : 0, m = (a, b) => L3(a, b, g), kind = key.startsWith('fry_') ? 2 : key.startsWith('juv_') ? 1 : 0;
  // [x, 윗선, 아랫선, 반폭, 초타원] 꼬리 → 부리 끝
  const A = [[-.875, .062, .044, .03, 2], [-.85, .078, .034, .062, 2.2], [-.78, .098, .008, .076, 2.1], [-.71, .122, -.05, .104, 2], [-.62, .155, -.125, .15, 2], [-.47, .193, -.206, .2, 2.05], [-.25, .222, -.25, .234, 2.05], [0, .238, -.264, .247, 2.05], [.2, .236, -.252, .238, 2.05], [.33, .23, -.22, .212, 2], [.43, .232, -.17, .178, 2],
    [.51, .252, -.11, .15, 2], [.585, .284, -.048, .134, 2], [.655, .298, .004, .126, 2], [.715, .288, .036, .11, 2], [.765, .25, .06, .083, 2], [.8, .216, .078, .058, 2.1], [.85, .198, .09, .041, 2.2], [.91, .19, .098, .031, 2.2], [.96, .176, .1, .022, 2.2], [.99, .15, .092, .012, 2], [1, .122, .094, .004, 2]];
  // 새끼 — 큰 배 · 굵은 목 · 둥근 머리 · 짧은 부리, 솜털
  const B = [[-.86, .07, .05, .02, 2], [-.83, .084, .03, .045, 2.1], [-.77, .11, -.01, .08, 2], [-.7, .145, -.075, .13, 2], [-.6, .188, -.16, .186, 2], [-.45, .23, -.25, .24, 2], [-.22, .258, -.3, .276, 2], [.02, .262, -.3, .28, 2], [.2, .25, -.268, .258, 2], [.33, .24, -.212, .222, 2], [.43, .25, -.15, .188, 2],
    [.515, .28, -.09, .168, 2], [.595, .314, -.035, .158, 2], [.67, .325, .005, .15, 2], [.74, .306, .03, .13, 2], [.8, .262, .052, .098, 2], [.838, .214, .078, .06, 2], [.872, .19, .09, .04, 2.1], [.915, .178, .098, .029, 2.2], [.96, .164, .104, .02, 2.2], [.988, .146, .102, .011, 2], [1, .126, .104, .004, 2]];
  const shape = (r) => { // 종의 비율 — 머리 · 부리 굵기, 꼬리 길이
    let [x, a, b, w, e] = r; const hk = L3(1, N.head, smooth(.42, .6, x)), bk = L3(1, N.bill, smooth(.765 + N.bx, .82 + N.bx, x)) * (N.bx && x > .78 && x < .9 ? 1 + .55 * Math.sin(Math.PI * clamp((x - .78) / .12)) ** 1.2 * .5 : 1), bd = L3(N.body * (N.sp === 'gala' ? 1 : 1 + .2 * g * g * smooth(-.78, -.45, x)), 1, smooth(.3, .52, x)), cy = L3(0, .142, smooth(.4, .66, x)); a = cy + (a - cy) * hk * bk * bd; b = cy + (b - cy) * hk * bk * bd; w *= hk * bk * bd; if (N.tip && g < .9) { const c = (a + b) / 2, q = smooth(.86, .95, x), u = L3(1, N.tip, q); a = c + (a - c) * u; b = c + (b - c) * u; w *= L3(1, 1.15, q); } if (x < -.71) { const t = (-.71 - x) / .165; x = -.71 - .165 * t * L3(1, N.tail, 1 - g * .7); const k = L3(1, .82, t * (N.tail - 1)); a = .07 + (a - .07) * k; b = .07 + (b - .07) * k; } return [x, a, b, w, e]; };
  const P = A.map((r, i) => r.map((q, k) => m(q, B[i][k]))).map(shape), ws = m(1, .66) * N.wing, S = [m(.285, .27), m(.0, .0), m(.2, .215)], wf = frame(S, [-.6, -.22, .77], [.78, -.1, .58]), wl = .56 * ws, H = [-.5, -.09, m(.1, .115)], Kn = [-.6, m(-.185, -.21), m(.112, .125)], An = [-.775, m(-.12, -.13), m(.105, .12)], ff = frame(An, [-.72, -.69, .1], [0, 0, 1]), fl = m(.225, .215);
  return {key, g, kind, N, sp: N.sp, P, S, wf, wl, ws, H, Kn, An, ff, fl, T1: toWorld(wf, [wl * .34, 0, 0]), T2: toWorld(wf, [wl * .67, 0, 0]), T3: toWorld(wf, [wl, 0, 0]), F1: toWorld(ff, [fl, 0, 0]),
    wing: [[-.07, .06, -.07, .05, 2], [0, .064, -.074, .041, 2], [.1, .06, -.074, .029, 2], [.22, .058, -.072, .0205, 2], [.34, .05, -.064, .0155, 2], [.44, .036, -.052, .012, 2], [.52, .014, -.036, .0085, 2], [.56, -.01, -.02, .004, 2]].map((r) => [r[0] * ws, r[1] * ws, r[2] * ws, r[3] * L3(1, .85, g), r[4]]),
    foot: [[-.05, .03, -.03, .03, 2], [0, .035, -.035, .026, 2], [.05, .046, -.046, .02, 2], [.11, .064, -.064, .0155, 2.2], [.165, .078, -.078, .0125, 2.6], [.2, .08, -.08, .0095, 3], [fl, .07, -.07, .005, 3]], eye: {x: m(.69, .705), y: m(.142 + (.198 - .142) * N.head, .142 + (.2 - .142) * N.head), r: m(.0205, .0245) * L3(1, N.head, .6)}};
}
function makeSdf(S) {
  const bodyT = tube(S.P), wingT = tube(S.wing), footT = tube(S.foot), g = S.g, torso = (p) => bodyT(p);
  const wing = (p) => { const q = toLocal(S.wf, p); q[1] += .16 * Math.max(0, q[0]) ** 2 / S.ws; return wingT(q); }, TOE = .052;
  const leg = (p) => { let d = smin(roundCone(p, S.H, S.Kn, .075, .066), roundCone(p, S.Kn, S.An, .062, .035), .03); const q = toLocal(S.ff, p); if (q[0] > -.08) { const u = clamp(q[0] / S.fl), lane = q[1] / TOE, t = Math.cos(lane * Math.PI * 2 * .5 * 2) * .5 + .5; q[0] -= .028 * u * (t - .55); q[2] -= .005 * t * smooth(.15, .5, u) * (q[2] > 0 ? 1 : .2); d = smin(d, footT(q), .022); for (const i of [-1, 0, 1]) d = Math.min(d, roundCone(q, [S.fl * .93 + (i ? -.012 : .006), i * TOE, .004], [S.fl * 1.07 + (i ? -.012 : .006), i * TOE * 1.02, -.012], .0085, .003)); } return d; };
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = torso(p); const down = S.kind === 2 ? 1 : 0;
    if (p[0] < .74) d -= (down ? .016 * (fbm([p[0] * 17, p[1] * 17, P[2] * 17], 3) - .5) : .004 * (noise(p[0] * 7, p[1] * 8, P[2] * 8) - .5)) * smooth(.74, .66, p[0]);
    d = smin(d, ellipsoid(p, [-.04, -.135, .0], [.43, .128, .13]), .11); // 가슴 근육 · 배 — 아래가 둥글다
    if (p[0] < .62 && p[0] > -.6 && p[2] > .05) d = smin(d, wing(p), .045);
    if (p[0] < -.3) d = smin(d, leg(p), .03);
    if (p[0] < -.66 && p[1] > -.02) d += .0035 * (.5 + .5 * Math.cos(P[2] * 190)) * smooth(-.72, -.82, p[0]); // 꼬리깃 갈래
    if (p[0] > .55) {
      d = smin(d, ellipsoid(p, [S.eye.x - .05, S.eye.y - .085, L3(.072, .09, g)], [.085, .06, .05]), .045); // 뺨
      d = smin(d, ellipsoid(p, [S.eye.x + .012, S.eye.y + .03, L3(.075, .095, g)], [.05, .012, .022]), .02); // 눈썹뼈
      d = smin(d, ellipsoid(p, [S.eye.x, S.eye.y, S.ez], [S.eye.r, S.eye.r, S.eye.r * .72]), .006);
      // 입 — 부리 옆을 따라 눈 밑까지 파인 금, 윗부리 끝이 아래로 굽었다
      const my = mouthY(S, p[0]), on = smooth(S.eye.x + .015, S.eye.x + .05, p[0]) * smooth(1, .985, p[0]); d += .0055 * on * smooth(.006, .0015, Math.abs(p[1] - my)) * (p[2] > .003 ? 1 : 0);
      d = smin(d, roundCone(p, [.968, .142 + (.15 - .142) * S.N.bill, 0], [.998, .142 + (.096 - .142) * S.N.bill, 0], .012 * S.N.bill, .004), .012);
    }
    return d;
  };
  return Object.assign(f, {torso, wing, leg});
}
const mouthY = (S, x) => S.sp !== 'gala' ? .142 + (mouth0(x) - .142) * S.N.head * .9 : mouth0(x), mouth0 = (x) => L3(.108, .138, smooth(.74, .95, x)) - .012 * smooth(.76, .72, x);
const SPINE = ['spine_0', 'neck_1', 'neck_2', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5'];
function skeleton(S) {
  const at = [[.63, .095], [.54, .03], [.44, -.03], [.31, 0], [.08, 0], [-.17, 0], [-.43, 0], [-.68, .045]], B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, ps] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `hand_${s}`], [S.S, S.T1, S.T2]], ['spine_4', [`thigh_${s}`, `shank_${s}`, `sole_${s}`], [S.H, S.Kn, S.An]]]) ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'neck_2', 'hand_L', 'hand_R', 'thigh_L', 'thigh_R', 'shank_L', 'shank_R', 'sole_L', 'sole_R'].map((n) => B.find((b) => b.name === n));
}
function painter(S, f) {
  const ao = aoOf(f), hit = hitOf(f), eye = hit([S.eye.x + .002, S.eye.y, .35], [0, 0, -1]), kd = S.kind, sp = S.sp, T = sp === 'gala' ? null : {back: S.N.back[kd], edge: S.N.edge[kd], hd: S.N.hd[kd], white: S.N.white[kd], bc: S.N.bc[kd], foot: S.N.foot[kd]}, BLACK = T ? T.back : kd === 2 ? [112, 100, 92] : kd === 1 ? [78, 80, 90] : [50, 53, 64], EDGE = T ? T.edge : kd === 2 ? [140, 128, 118] : kd === 1 ? [108, 112, 122] : [84, 90, 104], WHITE = T ? T.white : kd === 2 ? [214, 206, 196] : [240, 238, 232], PINK = T ? T.bc : kd === 2 ? [120, 104, 100] : kd === 1 ? [188, 150, 142] : [232, 160, 150];
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], [x, y, z] = p, dt = f.torso(p), wk = x < .5 && x > -.6 ? smooth(.008, .03, dt - Math.max(0, f.wing(p))) : 0, lk = x < -.45 ? smooth(.0, .02, dt - Math.max(0, f.leg(p))) : 0, rag = (fbm([x * 34, y * 34, P[2] * 34], 2) - .5), big = fbm([x * 4, y * 4, P[2] * 4], 3) - .5;
    // 깃 — 몸을 따라 포갠 비늘 같은 작은 깃(끝이 옅다)
    const th = Math.atan2(z, -y + .01), r = .24, fs = cell(x / .021, th * r / .0125, 2.5, .5), lap = clamp(fs[0] * 1.2), fx = noise(x * 60, th * 30, 5) - .5;
    let back = mix3(mix3(EDGE, BLACK, .35 + .65 * lap), mul(BLACK, 1.12 + .3 * big), .4), white = mul(WHITE, 1 + .05 * fx - .05 * (1 - lap) * .6); let c;
    if (S.ft && kd < 2) { // 턱끈 — 비늘무늬 대신 시트의 깃 결, 어깨에 갈빛
      const db = S.ft.back(x, (Math.PI - th) * r * Math.sign(P[2] || 1)), dw = S.ft.belly(x, th * r * Math.sign(P[2] || 1)), tan = smooth(.05, .2, big) * .55 * smooth(-.5, -.1, x) * smooth(.5, .3, x); back = mul(mix3(mix3(BLACK, EDGE, .22), kd ? [82, 74, 68] : [66, 55, 47], tan), db ** 1.5); white = mul(WHITE, dw ** .9); S.db = db; }
    const ph = th + .25 * rag * .4, top = 1.62 + .1 * smooth(.1, -.5, x) - .12 * smooth(-.5, -.75, x);
    if (T) { // 남극 펭귄 — 흰 배와 짙은 등이 옆구리에서 곧게 갈린다
      const t0 = L3(1.36, 1.5, smooth(-.1, .3, x)) - .22 * smooth(-.45, -.72, x) + (kd === 2 ? .1 : 0), q = ph + .22 * rag * (kd === 2 ? 1.6 : .35); c = mix3(white, back, smooth(t0 - (kd === 2 ? .12 : .03), t0 + (kd === 2 ? .12 : .03), q)); if (sp === 'emperor' && kd < 2) c = mix3(c, kd ? mul(BLACK, .7) : [30, 31, 36], smooth(.075, .03, Math.abs(q - t0 + .02)) * smooth(-.45, -.2, x) * .85); if (sp === 'emperor' && kd === 0) c = mix3(c, [250, 234, 168], .5 * smooth(.06, .4, x) * smooth(t0, t0 - .5, q)); if (kd === 2 && sp !== 'gentoo') c = mix3(c, back, sp === 'adelie' ? .6 : .55); }
    else if (kd === 0) {
      // 가슴을 가로질러 옆구리로 내려가는 말굽 띠 — 안쪽은 흰 배, 바깥은 흰 테, 그 밖은 등
      const c0 = 1.2 - .14 * smooth(0, -.6, x), dd = x < .25 ? (ph - c0) * r : (len((x - .25) / .16, ph / c0) - 1) * .16 * L3(1, 1.25, clamp(1 - ph)), w = .03 + .014 * rag, band = smooth(w + .007, w - .003, Math.abs(dd)) * smooth(-.68, -.56, x), out = dd + .02 * rag;
      c = mix3(white, back, band); const ring = .098 + .03 * smooth(-.1, .25, x) + .42 * smooth(.16, .5, x) * smooth(1.75, .85, ph); c = mix3(c, back, smooth(ring - .006, ring + .006, out)); c = mix3(c, back, smooth(-.64, -.74, x) * smooth(-.04, .0, y));
      c = mix3(c, mul(BLACK, .8), smooth(.22, .12, cell(x / .05, y / .05, P[2] / .05, .8)[2]) * (cell(x / .05, y / .05, P[2] / .05, .8)[1] > .72 ? .75 : 0) * (band < .5 && dd < 0 && x > -.3 ? 1 : 0)); // 배의 잔점
    } else c = mix3(white, back, smooth(top - .34 - .05, top - .34 + .05, ph + .3 * rag * (kd === 2 ? .9 : .4)));
    if (kd === 2 && !T) c = mix3(c, back, .35);
    // 머리
    const hx = smooth(.4, .47, x - .12 * smooth(.05, -.1, y)), ex = (x - .645) / .14, ey = (y - .148) / .1, e = len(ex, ey), an = Math.atan2(ey, ex);
    if (T) { c = antarcticHead(S, T, c, back, white, {x, y, z, hx, rag, kd, sp, fx}); }
    else if (kd === 0) {
      const throat = smooth(.045, .015, y + .012 * rag) * smooth(.64, .58, x), capK = hx * (1 - throat * smooth(.95, 1.05, e)); c = mix3(c, back, capK); c = mix3(c, white, hx * throat * smooth(1.0, 1.08, e));
      const a2 = an < -Math.PI * .2 ? an + Math.PI * 2 : an, onA = smooth(1.15, 1.35, a2) * smooth(4.75, 4.45, a2), wl = L3(.055, .13, smooth(1.4, 4.2, a2)); c = mix3(c, white, onA * smooth(wl + .03, wl - .03, Math.abs(e - 1.02) + .04 * rag) * (z > .02 ? 1 : 0)); c = mix3(c, white, smooth(.05, .03, y - .06) * smooth(.7, .74, x) * smooth(.8, .77, x) * .8 * smooth(.09, .075, y));
    } else if (kd === 1) { c = mix3(c, back, hx * smooth(.0, .05, y)); c = mix3(c, [176, 178, 182], hx * smooth(1.05, .6, len((x - .6) / .1, (y - .12) / .075)) * .75); c = mix3(c, white, hx * smooth(.06, .02, y) * .85); }
    else { c = mix3(c, mul(BLACK, .86), hx * smooth(.02, .08, y) * .7); c = mix3(c, WHITE, hx * smooth(1.1, .6, len((x - .64) / .1, (y - .13) / .07)) * .4); }
    // 부리 — 검은 윗부리, 분홍 밑동과 아랫부리 · 맨살 눈 앞
    const bb = sp === 'chin' ? (kd < 2 ? ((e) => smooth(e - .004, e + .004, x + .004 * rag))(L3(S.eye.x + .062, .822, smooth(.0, .036, Math.abs(y - mouthY(S, x) - .004)) ** .8)) /* 검은 부리가 눈 밑까지 쐐기로 파고든다 */ : smooth(L3(.796, .822, S.g), L3(.804, .831, S.g), x + .16 * Math.abs(y - .15))) : smooth(L3(.775, .81, S.g) + S.N.bx, L3(.8, .835, S.g) + S.N.bx, x + .25 * Math.abs(y - .15) * .4); if (x > .66) {
      const my = mouthY(S, x), low = smooth(my + .004, my - .004, y), bk = mix3([52, 48, 50], [92, 86, 86], clamp(.5 + 1.6 * (noise(x * 50, y * 130, z * 130) - .5))); let b = mix3(bk, PINK, low * smooth(.965, .9, x)); if (sp === 'gentoo') b = mix3(mix3(bk, PINK, smooth(.178, .166, y)), bk, smooth(.95, .985, x)); else if (sp === 'adelie') b = mix3(bk, PINK, .75 * smooth(.97, .92, x)); else if (sp === 'emperor') b = mix3(bk, mix3(PINK, [196, 120, 150], .25), smooth(my + .002, my - .005, y) * smooth(.97, .88, x)); else if (sp === 'chin') b = kd < 2 ? mul(bk, .74) : bk; if (!T) b = mix3(b, PINK, smooth(.835, .8, x) * .7 * smooth(.2, .165, y)); b = mix3(b, [150, 146, 148], (S.ft && kd < 2 ? 0 : 1) * smooth(.018, .006, Math.abs(x - .945)) * (1 - low) * .45); c = mix3(c, b, bb);
      if (kd < 2 && !T) c = mix3(c, PINK, (1 - bb) * smooth(1.05, .7, len((x - (S.eye.x + .05)) / .06, (y - (S.eye.y - .014 - .25 * (x - S.eye.x - .05))) / .0155)) * .85); if (!T) c = mix3(c, PINK, (1 - bb) * smooth(.013, .004, Math.abs(y - my)) * smooth(S.eye.x + .025, S.eye.x + .06, x) * .8);
      c = mix3(c, [26, 20, 22], smooth(.0045, .0015, Math.abs(y - my)) * smooth(S.eye.x + .015, S.eye.x + .04, x) * .9); c = mix3(c, [24, 20, 22], smooth(1.1, .7, len((x - .845) / .013, (y - .172) / .0045)) * (z > .01 ? .9 : 0));
      if (T) c = paintEye(c, p, eye, S.eye.r, {lid: sp === 'adelie' && kd === 0 ? [250, 250, 247] : sp === 'gentoo' && kd < 2 ? [244, 243, 238] : sp === 'chin' && kd < 2 ? [40, 38, 42] : mul(T.hd, 1.25), lidR: sp === 'adelie' && kd === 0 ? 1.72 : sp === 'gentoo' ? 1.5 : 1.35, lidK: sp === 'adelie' || sp === 'gentoo' ? .97 : .8, rim: [14, 12, 12], iris: kd === 2 && S.N.irisFry || S.N.iris, pupil: .54}); else
      c = paintEye(c, p, eye, S.eye.r, {lid: kd === 2 ? [80, 72, 68] : [226, 190, 182], lidR: 1.42, lidK: .92, rim: [16, 13, 13], iris: [[74, 40, 26], [128, 74, 44]], pupil: .5});
    }
    if (wk > 0) { const q = toLocal(S.wf, p), u = clamp(q[0] / S.wl), under = q[2] * (dot(n, S.wf.C) > 0 ? 1 : -1), low = smooth(.1, -.3, dot(n, S.wf.C) * (S.wf.C[1] > 0 ? 1 : -1)), sc = cell(q[0] / .016, q[1] / .011, 1, .45), bl = S.ft && kd < 2 ? mul(mix3(BLACK, EDGE, .3), S.ft.back(q[0] * 1.3 - .3, q[1]) ** 1.3 * (.92 + .1 * clamp(sc[0] * 1.3))) : mix3(EDGE, BLACK, .3 + .7 * clamp(sc[0] * 1.3)); let w = mix3(bl, T ? mix3(WHITE, [226, 190, 182], .18 + .2 * big) : mix3(WHITE, PINK, .25 + .3 * big), low * smooth(.072 * S.ws, .05 * S.ws, Math.abs(q[1] + .01)) * .85); w = mix3(w, WHITE, smooth(.012, .004, Math.abs(q[1] + L3(.07, .05, u) * S.ws)) * smooth(.95, .8, u) * .5 * (kd === 2 ? .3 : 1)); c = mix3(c, w, wk); void under; }
    if (lk > 0) { const q = toLocal(S.ff, p), u = clamp(q[0] / S.fl), bare = lk * smooth(-.075, -.03, q[0]), lane = q[1] / .052, toe = .5 + .5 * Math.cos(lane * Math.PI * 2), sc = cell(q[0] / .012, q[1] / .012, q[2] / .012, .6); let k = T ? mix3(mul(T.foot, .82), mul(T.foot, 1.06), clamp(.5 + 2.2 * (fbm([x * 16, y * 16, P[2] * 16 + 3], 3) - .5) + .12 * toe)) : mix3([62, 54, 56], [150, 118, 112], .55 * smooth(.45, .62, fbm([x * 16, y * 16, P[2] * 16 + 3], 3)) + .15 * toe); k = mul(k, .78 + .26 * clamp(sc[0] * 1.4)); k = mix3(k, mul(k, .55), smooth(.35, .0, toe) * smooth(.2, .5, u)); k = mix3(k, [24, 20, 20], smooth(.955, 1, u) * smooth(.35, .6, toe)); c = mix3(c, k, bare); }
    return mul(c, ao(P, n));
  };
}
/** 남극 펭귄 머리 — 황제: 귀의 노란 얼룩 · 젠투: 눈 위 흰 띠 · 턱끈: 흰 얼굴과 턱 밑 검은 끈 · 아델리: 온통 검은 머리. 어린 것 · 새끼는 다른 얼굴 */
function antarcticHead(S, T, c, back, white, {x, y, z, hx, rag, kd, sp}) {
  const E = S.eye, hd = T.hd, hc = S.ft && kd < 2 ? mul(hd, 1.12 * S.db ** 1.5) : mix3(hd, mul(hd, 1.5), .25 + .5 * rag), r2 = .35 * rag, thr = smooth(.05, .0, y + .02 * rag);
  if (sp === 'emperor') {
    if (kd === 2) { const b = hx, mask = smooth(1.06, .94, len((x - (E.x + .005)) / .115, (y - (E.y - .062)) / .112) + r2 * .2); c = mix3(c, hc, b * smooth(-.02, .06, y)); return mix3(c, [240, 240, 236], b * Math.max(mask, smooth(.06, -.02, y) * .9)); }
    c = mix3(c, hc, hx); // 검은 머리 · 목
    const pts = [[E.x - .055, E.y - .035, .026], [.56, .075, .04], [.5, -.0, .055], [.42, -.08, .075]]; let d = 9, t = 0; for (let i = 0; i < 3; i++) { const a = pts[i], b = pts[i + 1], k = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)), e = len(x - L3(a[0], b[0], k), y - L3(a[1], b[1], k)) / L3(a[2], b[2], k); if (e < d) { d = e; t = (i + k) / 3; } }
    const on = smooth(1.08, .82, d + r2 * .12) * smooth(.018, .04, z) * smooth(1.02, .72, t); return kd === 0 ? mix3(c, mix3(mix3([236, 136, 24], [252, 196, 48], smooth(.05, .35, t)), [252, 236, 160], smooth(.35, .85, t)), on) : mix3(mix3(c, [206, 208, 210], on * .9), [206, 206, 204], hx * thr * .8);
  }
  if (sp === 'gentoo') {
    if (kd === 2) return mix3(c, hc, hx * smooth(-.03, .05, y) * .85);
    c = mix3(c, hc, hx); const band = smooth(1.08, .86, len((x - (E.x - .006)) / (z < .05 ? .02 : .042), (y - (E.y + .052)) / .042) + r2 * .22) , crown = smooth(.022, .012, Math.abs(x - (E.x - .02))) * smooth(E.y + .05, E.y + .062, y), fl = cell(x / .02, y / .02, z / .02, .9); c = mix3(c, [246, 246, 242], Math.max(band, crown) * (kd ? .85 : 1)); return mix3(c, [236, 236, 232], (fl[2] < .13 && fl[1] > .7 ? .8 : 0) * hx * smooth(E.y - .03, E.y + .02, y) * smooth(.5, .62, x));
  }
  if (sp === 'chin') {
    if (kd === 2) return mix3(c, hc, hx * smooth(.0, .09, y) * .5);
    hx = smooth(.418, .45, x - .12 * smooth(.05, -.1, y) + .03 * rag); const capY = E.y + .018 + .34 * Math.max(0, E.x - .055 - x) * -1 + .02 * smooth(.74, .8, x), wz = L3(.082, .024, clamp((x - E.x - .01) / (.8 - E.x - .01)) ** .8), cap = Math.max(smooth(-.005, .005, y - capY + .008 * rag), smooth(.005, -.005, z - wz + .008 * rag) * smooth(E.x, E.x + .02, x) * smooth(.0, .02, y - mouthY(S, x))) /* 이마에서 부리 위까지 쐐기로 이어지는 검은 모자(시트의 위 · 앞 칸) */; c = mix3(c, white, hx * (1 - cap)); /* 목덜미에 흰 고리가 비치지 않게 */ c = mix3(c, hc, hx * cap); c = mix3(c, back, (1 - hx) * smooth(.35, .45, x) * smooth(.1, .16, y));
    // 턱끈 — 시트에서 잰 자리: 눈 뒤에서 시작해 눈 밑을 비스듬히 지나 턱 앞에서 만난다(예전엔 곧은 빗금이었다)
    const TK = [[-.155, -.008], [-.112, -.022], [-.052, -.036], [.012, -.062], [.055, -.1], [.074, -.17]]; let sd = 9; for (let i = 0; i < 5; i++) { const a = TK[i], b = TK[i + 1], ax = x - E.x - a[0], ay = y - E.y - a[1], bx = b[0] - a[0], by = b[1] - a[1], k = clamp((ax * bx + ay * by) / (bx * bx + by * by)); sd = Math.min(sd, len(ax - bx * k, ay - by * k)); } const st = smooth(.0068, .003, sd + .0016 * rag) * smooth(E.x - .16, E.x - .145, x); c = mix3(c, hd, st * (kd ? .75 : .97)); if (kd) c = mix3(c, hc, .5 * hx * (1 - cap) * smooth(.5, .72, fbm([x * 150, y * 150, z * 150], 2)) * smooth(E.y - .05, E.y + .015, y)); return c;
  }
  if (kd === 2) return mix3(c, hc, hx * .85); // 아델리
  return mix3(c, kd ? mix3(hc, white, smooth(E.y - .04, E.y - .055, y + .006 * rag) * smooth(.83, .8, x)) : hc, hx);
}
/** 시트의 깃 결(2026-12-29) — 뒤 칸(등)과 앞 칸(배)에서 '색 ÷ 흐린 색'만 떠 온다. 날개가 겹친 옆구리는 등 · 배 가운데 띠를 접어 잇는다(늘어나지 않는다). x 몸 자리, a 등뼈(배 가운데)에서 둘레로 잰 길이 */
let FEATHER; async function feathers() {
  if (FEATHER) return FEATHER; const im = sharp(fileURLToPath(new URL('../../polar/sheets/chinstrap_penguin-sheet.png', import.meta.url))).removeAlpha(), {data, info: {width: W, height: H}} = await im.clone().raw().toBuffer({resolveWithObject: true}), low = await im.clone().blur(5).raw().toBuffer();
  const at = (b, x, y) => { const X = clamp(x, 0, W - 2), Y = clamp(y, 0, H - 2), i = X | 0, j = Y | 0, u = X - i, v = Y - j, g = (k, l) => { const o = (l * W + k) * 3; return b[o] + b[o + 1] + b[o + 2]; }; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }, fold = (u, w) => { const q = Math.abs(((u / w + 1) % 4 + 4) % 4 - 2) - 1; return -q * w; }, ratio = (x, y, k) => (at(data, x, y) + k) / (at(low, x, y) + k);
  return FEATHER = {back: (x, a) => { const y = 398 + fold(142 + (.72 - x) * 298 - 398, 240); return ratio(510 + fold(a * 330, 34 + 40 * smooth(215, 330, y) - 34 * smooth(560, 620, y)), y, 30); }, belly: (x, a) => { const y = 410 + fold((.5 - x) * 330 - 170, 140); return clamp(ratio(835 + fold(a * 330, 46), y, 30), .9, 1.08); }};
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), prof = tube(S.P); { let z = .3; while (prof([S.eye.x, S.eye.y, z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * .12; }
  if (S.N.feather) S.ft = await feathers();
  const f = makeSdf(S), raw = surface(f, .0068, [-1.06, -.47, -.748], [1.04, .38, .748]), {pos, idx, nor, err} = await simplify(raw, f, 6800, .02, .004), bones = skeleton(S), nb = bones.length, side = (a) => [a, a.map((n) => n.replace('_L', '_R'))];
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: spineWeights(bones, SPINE), iters: 8, keepOf: (p) => p[0] > .7 || p[0] < -.8 ? .9 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'hand_L']), d: f.wing, pts: [S.S, S.T1, S.T2, S.T3], soft: [.05, .05], gate: (p) => p[0] < .5 && p[0] > -.6 ? smooth(S.S[2] - .05, S.S[2] + .05, p[2]) : 0, w: .03},
    {names: side(['thigh_L', 'shank_L', 'sole_L']), d: f.leg, pts: [S.H, S.Kn, S.An, S.F1], soft: [.03, .03], gate: (p) => p[0] < -.48 ? smooth(.01, .05, p[2]) * smooth(.06, -.02, p[1] + .25 * (p[0] + .75)) : 0, w: .03}]});
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: .6, headK: 1.9}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: S.kind === 2 ? .92 : .62, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/penguin-build.mjs)', source: 'proportions by eye; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris verts', mesh.P.length / 3, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
