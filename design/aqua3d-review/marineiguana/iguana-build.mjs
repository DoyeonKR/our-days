// 바다이구아나 3판(2026-12-03) — 네 발로 벌려 선 몸을 거리 함수로 조각한다(북극곰과 같은 도구 polar/sculpt-kit.mjs).
// 2판(V4 — 헤엄치는 네 방향 그림 깎기)은 다리가 몸 옆에 파묻힌 검은 덩어리였고, 땅에 오르면 펭귄처럼 꼬리 끝으로 섰다(PENGUIN_WALKERS · habit walk).
// 쉬는 자세는 도마뱀의 벌린 네 발(팔꿈치 · 무릎이 옆으로). 긴 발가락 다섯 · 발톱, 옆으로 납작한 긴 꼬리, 목덜미에서 꼬리까지 선 가시, 뭉툭한 얼굴 · 소금 낀 머리 혹.
// 비율 · 빛깔은 galapagos/reference 의 사진과 카드 그림을 눈으로 본 것(픽셀은 안 쓴다 — 전부 계산으로 칠한다).
// 관절 22: spine_0 머리 · 1 목 · 2 어깨 · 3 허리 · 4 골반 · 5 꼬리 뿌리 · tail_1~4 · 다리 넷 × 3(북극곰과 같은 이름). 움직임은 src/lib/aqua3d/iguanamotion.ts
// node design/aqua3d-review/marineiguana/iguana-build.mjs [marine_iguana juv_marine_iguana fry_marine_iguana] [--out 폴더]
import {noise, fbm, clamp, smooth} from '../polar/kit.mjs';
import {L3, len, sub, dot, nrm, smin, smax, profiler, roundCone, ellipsoid, grad, surface, simplify, unwrap, paintTexture, writeModel} from '../polar/sculpt-kit.mjs';

const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
const KEYS = args.length ? args : ['marine_iguana', 'juv_marine_iguana', 'fry_marine_iguana'];
const mix3 = (a, b, t) => [L3(a[0], b[0], t), L3(a[1], b[1], t), L3(a[2], b[2], t)];

function spec(key) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .5 : 0, m = (a, b) => L3(a, b, g), v = (a, b) => a.map((x, i) => m(x, b[i]));
  // [x, 윗선, 아랫선, 반폭, 단면 초타원] — 꼬리 끝 → 코
  const A = [
    [-1, .07, .05, .004, 2], [-.97, .082, .042, .009, 2], [-.86, .104, .03, .015, 2], [-.72, .128, .02, .022, 2], [-.57, .152, .016, .031, 2], [-.42, .178, .018, .043, 2], [-.29, .203, .024, .059, 2], [-.18, .228, .034, .08, 2.1],
    [-.08, .254, .046, .102, 2.2], [.02, .288, .05, .128, 2.3], [.14, .322, .044, .155, 2.4], [.27, .344, .04, .172, 2.4], [.39, .348, .046, .168, 2.3], [.49, .34, .066, .146, 2.2], [.57, .328, .104, .118, 2.1],
    [.64, .335, .14, .1, 2], [.70, .352, .172, .092, 2], [.75, .375, .193, .094, 2.1], [.80, .392, .207, .097, 2.2], [.85, .398, .218, .092, 2.3], [.895, .388, .227, .082, 2.4], [.935, .364, .234, .071, 2.5], [.967, .336, .241, .058, 2.5], [.988, .308, .252, .04, 2.3], [1, .283, .268, .01, 2],
  ];
  // 새끼 — 큰 머리 · 가는 몸 · 긴 꼬리
  const F = [
    [-1, .068, .054, .003, 2], [-.97, .076, .048, .006, 2], [-.86, .092, .04, .011, 2], [-.72, .11, .034, .016, 2], [-.57, .128, .03, .022, 2], [-.42, .148, .03, .03, 2], [-.29, .168, .034, .042, 2], [-.18, .19, .04, .058, 2.1],
    [-.08, .213, .05, .076, 2.2], [.02, .238, .056, .096, 2.3], [.14, .262, .058, .114, 2.4], [.27, .276, .06, .122, 2.4], [.39, .282, .07, .118, 2.3], [.47, .283, .088, .107, 2.2], [.54, .286, .112, .096, 2.1],
    [.60, .3, .138, .09, 2], [.66, .33, .155, .095, 2], [.72, .368, .168, .106, 2.1], [.785, .392, .178, .112, 2.2], [.845, .395, .19, .106, 2.3], [.895, .376, .202, .093, 2.4], [.935, .345, .212, .078, 2.5], [.967, .316, .222, .062, 2.5], [.988, .29, .235, .042, 2.3], [1, .268, .25, .01, 2],
  ];
  return {
    key, g, P: A.map((r, i) => r.map((q, k) => m(q, F[i][k]))),
    // 다리 — 관절 자리 · 굵기 · 발바닥 가운데 · 발가락(각도는 바깥쪽으로, 길이)
    fore: {S: v([.52, .19, .098], [.485, .175, .078]), E: v([.455, .172, .238], [.425, .168, .2]), W: v([.532, .052, .272], [.49, .05, .236]), rS: m(.066, .05), rE: m(.044, .035), rW: m(.029, .0245), c: v([.572, .019, .288], [.526, .018, .25]), rP: m(.03, .026), toes: [[-24, .055], [2, .075], [26, .083], [50, .075], [84, .055]], rT: m(.0102, .0092)},
    hind: {S: v([.005, .165, .088], [.005, .15, .07]), E: v([.092, .178, .242], [.088, .17, .208]), W: v([-.012, .055, .276], [-.01, .052, .24]), rS: m(.078, .06), rE: m(.05, .04), rW: m(.03, .025), c: v([.038, .019, .296], [.035, .018, .258]), rP: m(.031, .027), toes: [[-18, .055], [4, .085], [22, .108], [40, .118], [82, .07]], rT: m(.0104, .0094)},
    eye: {x: m(.893, .868), y: m(.332, .318), r: m(.0165, .0235)}, mouth: {y0: m(.262, .245), y1: m(.252, .222), x: m(.83, .79)}, nostril: [m(.972, .968), m(.315, .298), m(.026, .026)], ear: [m(.775, .7), m(.3, .285), m(.017, .016)],
  };
}
const toeEnd = (l, i, hind) => { const [deg, L] = l.toes[i], a = deg * Math.PI / 180, k = l.rP / .03; return [l.c[0] + Math.cos(a) * (L * k + l.rP * .55), .011, l.c[2] + Math.sin(a) * (L * k + l.rP * .55)]; };

function makeSdf(S) {
  const prof = profiler(S.P), o = [0, 0, 0, 0], x0 = S.P[0][0], x1 = S.P[S.P.length - 1][0], g = S.g;
  const torso = (p) => {
    prof(p[0], o); const h = (o[0] - o[1]) / 2, cy = (o[0] + o[1]) / 2, w = o[2], e = o[3];
    // 단면은 위가 좁은 달걀꼴(등은 지붕처럼, 배는 넓게) — 꼬리 · 머리로 갈수록 덜하다
    const body = smooth(-.25, .05, p[0]) * smooth(.72, .5, p[0]), dy0 = (p[1] - cy) / h, w2 = w * (1 - .16 * body * clamp(dy0)), dy = Math.abs(dy0), dz = Math.abs(p[2]) / w2, r = (dy ** e + dz ** e) ** (1 / e), gr = len(dy / h, dz / w2) || 1;
    const d = r < 1e-6 ? -Math.min(h, w2) : (r - 1) * r / gr * (r > .05 ? 1 : .05), ex = Math.max(x0 - p[0], p[0] - x1, 0); return ex > 0 ? len(Math.max(d, 0), ex) : d;
  };
  const leg = (p, l, hind) => {
    let d = smin(roundCone(p, l.S, l.E, l.rS, l.rE), roundCone(p, l.E, l.W, l.rE * .98, l.rW), .03);
    // 위팔 · 허벅지 살, 팔뚝 · 종아리 살
    const k = l.rS / (hind ? .078 : .066), q = (a, b, t) => [0, 1, 2].map((i) => L3(a[i], b[i], t)), u = q(l.S, l.E, .52), f = q(l.E, l.W, .34);
    d = smin(d, ellipsoid(p, [u[0] - (hind ? .012 : -.004), u[1] - .006, u[2]], [(hind ? .072 : .052) * k, (hind ? .062 : .05) * k, .075 * k]), .035); d = smin(d, ellipsoid(p, f, [.041 * k, .046 * k, .038 * k]), .025); return d;
  };
  const paw = (p, l, hind) => {
    let d = smin(ellipsoid(p, l.c, [l.rP * 1.15, l.rP * .62, l.rP]), roundCone(p, l.W, [l.c[0] - l.rP * .3, l.c[1] + .004, l.c[2]], l.rW * .98, l.rP * .6), .022);
    for (let i = 0; i < 5; i++) { const e = toeEnd(l, i, hind), a = e[0] - l.c[0], b = e[2] - l.c[2], n = len(a, b), s = [l.c[0] + a / n * l.rP * .5, .016, l.c[2] + b / n * l.rP * .5], mid = [L3(s[0], e[0], .55), .0185, L3(s[2], e[2], .55)]; d = smin(d, Math.min(roundCone(p, s, mid, l.rT * 1.12, l.rT), roundCone(p, mid, e, l.rT, l.rT * .86)), .008); }
    return smax(d, -p[1], .006);
  };
  const bumps = [[.945, .364, 0, .013], [.921, .381, .022, .0135], [.898, .394, 0, .0145], [.874, .398, .032, .0145], [.85, .404, .004, .014], [.822, .4, .036, .0135], [.8, .402, 0, .0125], [.908, .373, .05, .0115], [.96, .345, .022, .0115], [.858, .384, .062, .012], [.775, .392, .022, .0115]];
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = torso(p);
    if (p[0] > .34 && p[0] < .72) { d = smin(d, leg(p, S.fore), .045); d = Math.min(d, 9); d = smin(d, paw(p, S.fore), .014); }
    if (p[0] > -.17 && p[0] < .25) { d = smin(d, leg(p, S.hind, true), .05); d = smin(d, paw(p, S.hind, true), .014); }
    if (p[0] > .6) {
      const dx = L3(0, -.028, g), dy = L3(0, -.008, g);
      // 볼(턱 근육) · 눈두덩 · 목주름
      d = smin(d, ellipsoid(p, [.79 + dx * 2, .262 + dy * 3, L3(.074, .084, g)], [.062, .05, .036]), .03);
      d = smin(d, ellipsoid(p, [S.eye.x - .004, S.eye.y + S.eye.r * 1.15, L3(.066, .078, g)], [.038, .0135, .02]), .016);
      d = smin(d, ellipsoid(p, [S.eye.x, S.eye.y, L3(.0715, .083, g)], [S.eye.r, S.eye.r, S.eye.r * .85]), .006);
      d = smin(d, ellipsoid(p, [.70 + dx * 2, .185 + dy, 0], [.07, .045, .05]), .04);
      // 콧구멍 둘레가 볼록하다
      d = smin(d, ellipsoid(p, S.nostril, [.013, .0115, .011]), .008);
      // 머리 위 혹(어릴수록 낮다)
      for (const [bx, by, bz, r] of bumps) d = smin(d, ellipsoid(p, [bx + dx, by + dy - r * .42 - g * .004, bz], [r, r * L3(1.1, .6, g), r]), .006);
    }
    return d;
  };
  return Object.assign(f, {torso, leg, paw, top: (x) => { let y = .52; for (let i = 0; i < 90; i++) { const d = f([x, y, 0]); if (d < 4e-4) break; y -= d * .8; } return y; }});
}

const SPINE = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'tail_1', 'tail_2', 'tail_3', 'tail_4'];
function skeleton(S) {
  const m = (a, b) => L3(a, b, S.g), at = [[m(.745, .66), m(.285, .255)], [m(.625, .575), m(.232, .208)], [m(.5, .465), m(.205, .18)], [m(.25, .25), m(.195, .168)], [m(.01, .01), m(.172, .148)], [m(-.17, -.17), m(.133, .116)], [-.35, m(.107, .094)], [-.53, m(.086, .08)], [-.7, m(.074, .072)], [-.85, m(.067, .066)]];
  const B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [l, par, n] of [[S.fore, 'spine_2', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`]], [S.hind, 'spine_4', [`leg_${s}`, `knee_${s}`, `ankle_${s}`]]]) [l.S, l.E, l.W].forEach((v, i) => B.push({name: n[i], parent: i ? n[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  const order = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'paw_L', 'paw_R', 'leg_L', 'knee_L', 'ankle_L', 'leg_R', 'knee_R', 'ankle_R', 'tail_1', 'tail_2', 'tail_3', 'tail_4'];
  return order.map((n) => B.find((b) => b.name === n));
}
/** 척추 가중치 — x 로 두 마디 사이를 부드럽게 */
function spineW(bones, x) {
  const s = SPINE.map((n) => [bones.findIndex((b) => b.name === n), bones.find((b) => b.name === n).at[0]]); if (x >= s[0][1]) return [[s[0][0], 1]]; if (x <= s[9][1]) return [[s[9][0], 1]];
  let i = 0; while (i < 8 && x < s[i + 1][1]) i++; const t = clamp((s[i][1] - x) / (s[i][1] - s[i + 1][1])), q = t * t * (3 - 2 * t); return [[s[i][0], 1 - q], [s[i + 1][0], q]];
}
function weights(S, f, bones, pos, idx) {
  const n = pos.length / 3, nb = bones.length, bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), W = new Float32Array(n * nb);
  const chain = (p, l) => {
    const a = [l.S, l.E, l.W, [l.c[0] + .08, .015, l.c[2] + .03]]; let best = 1e9, s = 0, acc = 0; const Ls = [];
    for (let i = 0; i < 3; i++) { const ba = sub(a[i + 1], a[i]), L = len(...ba), pa = sub(p, a[i]), t = clamp(dot(pa, ba) / (L * L), i ? 0 : -.6, 1), d = len(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t); if (d < best) { best = d; s = acc + t * L; } acc += L; Ls.push(acc); }
    const mid = smooth(Ls[0] - .034, Ls[0] + .034, s), end = smooth(Ls[1] - .022, Ls[1] + .014, s); return [1 - mid, mid * (1 - end), mid * end];
  };
  for (let v = 0; v < n; v++) {
    const P = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], sg = P[2] >= 0 ? 'L' : 'R', p = [P[0], P[1], Math.abs(P[2])], w = W.subarray(v * nb, v * nb + nb); let legW = 0; const dt = f.torso(p);
    for (const [l, hind, names] of [[S.fore, false, [`fin_${sg}`, `fin_${sg}_tip`, `paw_${sg}`]], [S.hind, true, [`leg_${sg}`, `knee_${sg}`, `ankle_${sg}`]]]) {
      if (hind ? p[0] > .3 : p[0] < .3 || p[0] > .75) continue; const dl = Math.min(f.leg(p, l, hind), f.paw(p, l, hind));
      const k = clamp(smooth(-.038, .03, dt - dl) * smooth(l.S[2] - .03, l.S[2] + .065, p[2])), c = chain(p, l); if (k <= 0) continue; legW = Math.max(legW, k); names.forEach((nm, i) => { w[bi[nm]] = k * c[i]; });
    }
    for (const [b, q] of spineW(bones, p[0])) w[b] += q * (1 - legW);
  }
  const nbr = Array.from({length: n}, () => new Set()); for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nbr[idx[t + a]].add(idx[t + b]); nbr[idx[t + b]].add(idx[t + a]); }
  let cur = W; for (let it = 0; it < 8; it++) { const nx = new Float32Array(cur.length); for (let v = 0; v < n; v++) { const keep = pos[v * 3 + 1] < .045 || pos[v * 3] > .72 ? .9 : .5, k = (1 - keep) / nbr[v].size; for (let b = 0; b < nb; b++) { let s = 0; for (const u of nbr[v]) s += cur[u * nb + b]; nx[v * nb + b] = keep * cur[v * nb + b] + k * s; } } cur = nx; }
  return cur;
}

/** 비늘 — 칸 잡음(가장 가까운 씨앗과 둘째의 차이). 돌려주는 값 [가장자리 0 ~ 가운데 1, 비늘마다 다른 값] */
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function cell(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let a = 9, b = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const X = ix + i, Y = iy + j, Z = iz + k, d = len(X + .5 + .36 * (hash(X, Y, Z) - .5) * 2 - x, Y + .5 + .36 * (hash(Y, Z, X) - .5) * 2 - y, Z + .5 + .36 * (hash(Z, X, Y) - .5) * 2 - z); if (d < a) { b = a; a = d; id = hash(X + 3, Y + 7, Z + 1); } else if (d < b) b = d; } return [clamp((b - a) / .42), id]; }

const C = {base: [112, 112, 106], dark: [70, 71, 70], belly: [160, 147, 124], rust: [146, 84, 62], green: [112, 126, 94], salt: [214, 212, 203], head: [128, 126, 118], claw: [30, 28, 27]};
function painter(S, f) {
  const g = S.g, hit = (p, d) => { let q = [...p]; for (let i = 0; i < 90; i++) { const v = f(q); if (v < 4e-4) break; q = [0, 1, 2].map((c) => q[c] + d[c] * v * .8); } return q; };
  const eye = hit([S.eye.x + .02, S.eye.y + .01, .3], nrm([-.09, -.045, -1])), ear = hit([S.ear[0], S.ear[1], .3], [0, 0, -1]), nos = hit([S.nostril[0] + .03, S.nostril[1] + .03, S.nostril[2] + .06], nrm([-.5, -.4, -.8]));
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], headK = smooth(L3(.7, .62, g), L3(.82, .76, g), p[0]), tailK = smooth(-.08, -.3, p[0]), up = n[1], legD = Math.min(f.leg(p, p[0] > .3 ? S.fore : S.hind, p[0] <= .3), f.paw(p, p[0] > .3 ? S.fore : S.hind, p[0] <= .3)), legK = smooth(.02, .06, f.torso(p) - Math.max(0, legD));
    const big = fbm([P[0] * 3.4, P[1] * 4, P[2] * 3.4], 3), med = fbm([P[0] * 9 + 4, P[1] * 9, P[2] * 9], 3);
    let c = mix3(C.dark, C.base, clamp(.35 + (big - .5) * 2.2 + (med - .5) * 1.1));
    // 배 — 옅은 회갈색
    c = mix3(c, C.belly, smooth(-.25, -.8, up) * (1 - legK) * (1 - .6 * tailK) * .85);
    // 옆구리 붉은 얼룩 · 등과 앞다리의 초록(다 큰 수컷만 짙다)
    const r = smooth(.46, .66, fbm([P[0] * 5.2 + 11, P[1] * 7.5, P[2] * 5.2], 3)) * smooth(-.2, .1, p[0]) * smooth(.72, .55, p[0]) * smooth(-.5, -.1, up) * (1 - legK * .55), gr = smooth(.48, .6, fbm([P[0] * 4.4 + 31, P[1] * 5.5, P[2] * 4.4], 3)) * Math.max(smooth(.1, .7, up) * .9, legK * .8) * (1 - .6 * tailK);
    c = mix3(c, C.rust, r * (.62 + .5 * (med - .5)) * L3(.82, .06, g)); c = mix3(c, C.green, gr * L3(.6, .1, g) * (1 - r * .7));
    // 새끼 · 어린 것 — 등을 가로지르는 옅은 띠
    c = mix3(c, [122, 116, 98], g * .5 * smooth(.62, .8, .5 + .5 * Math.sin(P[0] * 34 + (big - .5) * 5)) * smooth(-.2, .5, up) * (1 - headK));
    // 머리 — 회색, 위쪽 혹 · 콧등엔 하얀 소금
    c = mix3(c, C.head, headK * .55); const salt = headK * smooth(.35, 1.05, up + (fbm([P[0] * 17, P[1] * 17, P[2] * 17], 3) - .5) * 2.4) * smooth(L3(.27, .25, g), L3(.36, .34, g), p[1]); c = mix3(c, C.salt, salt * L3(.82, .3, g));
    // 등줄기 둘레 옅은 얼룩
    c = mix3(c, [146, 142, 124], .3 * smooth(.02, .004, p[2]) * smooth(.5, .9, up) * (.4 + med));
    // 비늘 — 몸은 잔 알갱이, 꼬리는 고리로 늘어선 네모 비늘, 머리는 굵은 혹 비늘, 다리는 가운데 크기
    const q = tailK > .5 ? cell(P[0] / .0205, P[1] / .0125, P[2] / .0125) : headK > .5 ? cell(P[0] / .0185, P[1] / .0175, P[2] / .0185) : legK > .5 ? cell(P[0] / .0135, P[1] / .0135, P[2] / .0135) : cell(P[0] / .0145, P[1] / .0125, P[2] / .0145), ring = tailK * (.5 + .5 * Math.cos(P[0] / .0205 * Math.PI * 2));
    const sc = L3(.7, 1.16, smooth(.05, .55, q[0])) * (1 + (q[1] - .5) * .26) * (1 - .16 * ring * tailK);
    let occ = 0, wt = 1; for (const h of [.008, .02, .045, .09]) { occ += wt * clamp((h - f([P[0] + n[0] * h, P[1] + n[1] * h, P[2] + n[2] * h])) / h); wt *= .72; }
    const ao = 1 - .42 * clamp(occ / 2); c = c.map((v) => v * sc * ao);
    // 발바닥 · 발가락은 어둡게
    if (p[1] < .03 && legK > .3) c = mix3(c, [40, 39, 38], .5);
    if (p[0] > L3(.66, .58, g)) {
      // 귀(고막) — 어두운 타원
      const ed = len((p[0] - ear[0]) / S.ear[2], (p[1] - ear[1]) / (S.ear[2] * 1.25)); if (p[2] > .04) { c = mix3(c, [128, 122, 112], smooth(1.5, 1.1, ed) * smooth(.8, 1, ed) * .6); c = mix3(c, [38, 35, 34], smooth(1, .75, ed) * .85); }
      // 입 — 뭉툭한 주둥이를 돌아 뒤로, 입꼬리에서 조금 올라간다
      const back = clamp((1 - p[0]) / (1 - S.mouth.x)), my = L3(S.mouth.y0, S.mouth.y1, smooth(0, .55, back)) + .014 * smooth(.72, 1, back), on = smooth(S.mouth.x - .008, S.mouth.x + .012, p[0]), dl = Math.abs(p[1] - my);
      c = mix3(c, [150, 145, 134], on * smooth(.017, .006, dl) * .4); c = mix3(c, [22, 19, 19], on * smooth(.0046, .0018, dl) * .95);
      // 콧구멍
      c = mix3(c, [16, 14, 14], smooth(.0062, .0032, len(p[0] - nos[0], (p[1] - nos[1]) * .85, p[2] - nos[2])));
      // 눈 — 주름진 눈꺼풀 속 적갈색 눈동자
      const e = sub(p, eye), ex = e[0], ey = e[1], rr = len(...e) / S.eye.r; if (rr < 2.4) {
        c = mix3(c, [142, 136, 124], smooth(1.9, 1.15, rr) * .55); c = c.map((v) => v * (1 - .35 * smooth(.2, 0, Math.abs(rr - 1.45)))); const al = len(ex / 1.12, ey / .82) / S.eye.r;
        c = mix3(c, [20, 17, 16], smooth(.94, .84, al)); const ir = len(ex, ey) / S.eye.r; c = mix3(c, mix3([120, 66, 34], [176, 112, 52], noise(P[0] * 500, P[1] * 500, 3)), smooth(.8, .72, al) * smooth(.36, .44, ir)); c = mix3(c, [244, 246, 248], smooth(.2, .1, len(ex - S.eye.r * .2, ey - S.eye.r * .3) / S.eye.r));
      }
    }
    return c;
  };
}

/** 등가시 · 발톱 — 몸에 뿌리를 묻은 따로 된 삼각형. 색은 텍스처 맨 아래 띠(가시 = 뿌리 → 끝 그라디언트, 발톱) */
const SIZE = 1024, RES = 24, CRESTV = (SIZE - 15) / SIZE, CLAWV = (SIZE - 5) / SIZE, U = (t) => (8 + t * (SIZE - 16)) / SIZE;
function strips(out) {
  for (let y = SIZE - RES + 4; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const t = clamp((x - 8) / (SIZE - 16)), c = y < SIZE - 10 ? mix3([58, 58, 54], [186, 182, 158], smooth(.25, 1, t)) : mix3([62, 58, 54], C.claw, smooth(0, .5, t)), o = (y * SIZE + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); }
}
function extras(S, f, bones, mesh, wts) {
  const bi = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const cone = (base, tip, row, w) => { // base: 둘레 점들(바깥에서 보아 반시계), tip
    const b = mesh.P.length / 3, c = [0, 1, 2].map((k) => base.reduce((s, p) => s + p[k], 0) / base.length), ax = nrm(sub(tip, c)); for (const p of base) { mesh.P.push(...p); mesh.N.push(...nrm([0, 1, 2].map((k) => nrm(sub(p, c))[k] + ax[k] * .25))); mesh.UV.push(U(0), row); wts.push(w); } mesh.P.push(...tip); mesh.N.push(...ax); mesh.UV.push(U(1), row); wts.push(w); const n = base.length;
    for (let i = 0; i < n; i++) { const A = base[i], B = base[(i + 1) % n], u = sub(B, A), v = sub(tip, A), nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = dot(nn, sub([0, 1, 2].map((k) => (A[k] + B[k]) / 2), c)) > 0; mesh.I.push(b + i, out ? b + (i + 1) % n : b + n, out ? b + n : b + (i + 1) % n); }
  };
  // 목덜미 → 꼬리 끝. 목덜미가 가장 길고, 엉덩이 뒤로 낮아진다. 가시마다 길이가 조금씩 다르고 뒤로 눕는다
  const x1 = L3(.755, .68, S.g), H = (x) => { const T = [[-.97, .006], [-.6, .013], [-.2, .02], [0, .03], [.25, .04], [.45, .048], [.6, .063], [.7, .076], [.755, .046]]; let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; return L3(T[i][1], T[i + 1][1], clamp((x - T[i][0]) / (T[i + 1][0] - T[i][0]))) * L3(1, .36, S.g); };
  for (let x = x1, i = 0; x > -.965; i++) { const h = H(x) * (.8 + .4 * hash(i, 3, 7)), y = f.top(x), b = L3(.0125, .0085, S.g) * L3(.75, 1, smooth(-.9, .3, x)), w = .0062 * L3(.5, 1, smooth(-.9, .2, x)) * L3(1, .7, S.g), yb = y - .007 - b * .25; cone([[x + b, yb, 0], [x, yb, w], [x - b, yb, 0], [x, yb, -w]], [x - h * .42 - b * .3, y + h, (hash(i, 1, 2) - .5) * h * .12], CRESTV, spineW(bones, x)); x -= b * 2 * 1.02 + .0015; }
  for (const [l, hind, names] of [[S.fore, false, ['paw_L', 'paw_R']], [S.hind, true, ['ankle_L', 'ankle_R']]]) for (const sg of [1, -1]) for (let i = 0; i < 5; i++) {
    const e = toeEnd(l, i, hind), a = l.toes[i][0] * Math.PI / 180, d = [Math.cos(a), 0, Math.sin(a) * sg], s = [-d[2], 0, d[0]], r = l.rT * .62, L = L3(.03, .021, S.g), c = [e[0] - d[0] * .004, e[1] + .0015, e[2] * sg - d[2] * .004], ring = [0, 1, 2, 3].map((k) => { const t = k / 4 * Math.PI * 2; return [0, 1, 2].map((j) => c[j] + s[j] * Math.cos(t) * r + (j === 1 ? Math.sin(t) * r * 1.2 : 0)); });
    cone(ring, [c[0] + d[0] * L, .0015, c[2] + d[2] * L], CLAWV, [[bi[names[sg > 0 ? 0 : 1]], 1]]);
  }
}

async function build(key) {
  const S = spec(key), f = makeSdf(S), t0 = Date.now(), raw = surface(f, .0062, [-1.04, -.02, -.4402], [1.04, .46, .4402]);
  const {pos, idx, nor, err} = await simplify(raw, f, S.g === 1 ? 4700 : 6300, .02, .004);
  const bones = skeleton(S), W = weights(S, f, bones, pos, idx), mesh = unwrap(pos, nor, idx, SIZE, {HX: L3(.74, .66, S.g), headK: 2.1, reserve: RES}), nb = bones.length;
  const wts = mesh.src.map((v) => [...W.subarray(v * nb, v * nb + nb)].map((w, i) => [i, w]).filter((x) => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4));
  const png = await paintTexture(mesh, painter(S, f), SIZE, strips); extras(S, f, bones, mesh, wts);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: .86, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/marineiguana/iguana-build.mjs)', source: 'proportions by eye from galapagos/reference; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · verts', mesh.P.length / 3, 'charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, 'sole', r.sole.toFixed(3), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
