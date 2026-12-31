// 조각보갑오징어(Sepia vermiculata) — 성체 · 어린 것 · 치어. 격자로 바로 짓는다(meshkit) — 얇은 지느러미와 납작한 외투막은 거리 함수가 먹어 버린다.
// 몸 = 외투막 관(앞이 열린 자루) + 머리 관 + 팔 여덟 + 몸 둘레 지느러미 한 겹 + 눈알 · 눈꺼풀 + 깔때기. 벌레 무늬는 튜링 무늬(가로로 긴 핵)를 외투막 칸 위에서 풀어 얻는다 — 좌우를 접지 않아 거울 이음새가 없다.
// 뼈: spine_0(뿌리) · mantle_1 · mantle_2 · head · funnel · hem_L1~12 · hem_R1~12(지느러미 — 앞 → 뒤) · arm_L1_1 ~ arm_R4_5(문어와 같은 이름 규칙). 움직임은 src/lib/aqua3d/cuttlemotion.ts.
// 비율은 iNaturalist · Wikimedia Commons 의 살아 있는 개체 사진을 눈으로 재서(cape/patchwork_cuttlefish.json), 색은 식으로 칠한다(사진 픽셀을 쓰지 않는다).
// node design/aqua3d-review/cape/cuttlefish-build.mjs [키…] [--out 폴더]   — 기본은 design/aqua3d-review/out/patchwork_cuttlefish
import {L3, len, sub, nrm, clamp, smooth, mix3, crossV, fbm, noise, cell, writeModel} from '../galapagos/sculpt/deps.mjs';
import {Mesh, curve} from '../galapagos/sculpt/meshkit.mjs';
import {turing, bspline, chainWeights} from './ceph-kit.mjs';
const FAMILY = 'patchwork_cuttlefish', args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : `design/aqua3d-review/out/${FAMILY}`;
const TAU = Math.PI * 2, N3 = (x, y, z, o = 4) => fbm([x, y, z], o), mul = (c, k) => c.map((v) => v * k), sp = (x, e) => Math.sign(x) * Math.abs(x) ** e, HEM = 12, SEG = 5;

/** 나이마다 다른 몸 — 어릴수록 짧고 둥글고 머리 · 눈이 크고 팔이 짧고 무늬가 성기다 */
const AGES = {
  adult: {SIZE: 1024, xF: .22, xB: -.92, W: .33, hu: .25, hd: .16, rear: [2.6, .7], fin: .112, hs: 1, head: 1.06, eye: .076, arm: .4, thick: 1, NT: 40, NX: 25, HN: 30, HM: 12, AM: 8, AN: 13, FN: 49, FV: 5, EM: 16, EN: 9, lines: 1},
  juv: {SIZE: 1024, xF: .16, xB: -.88, W: .335, hu: .255, hd: .18, rear: [2.8, .66], fin: .13, hs: 1.16, head: 1.08, eye: .097, arm: .42, thick: 1.08, NT: 36, NX: 22, HN: 28, HM: 12, AM: 8, AN: 11, FN: 43, FV: 5, EM: 16, EN: 9, lines: .55},
  fry: {SIZE: 512, xF: .08, xB: -.8, W: .4, hu: .33, hd: .255, rear: [3.2, .58], fin: .12, hs: 1.42, head: 1.22, eye: .142, arm: .34, thick: 1.2, NT: 24, NX: 14, HN: 18, HM: 8, AM: 6, AN: 7, FN: 37, FV: 3, EM: 12, EN: 7, lines: .2},
};
/** 색 — 성체는 갈색 바탕에 크림색 벌레 무늬, 어린 것은 적갈색에 크림 띠(바위 웅덩이 사진), 치어는 비치는 모래색에 큰 색소 점 */
const PAL = {
  adult: {base: [116, 82, 60], dark: [66, 43, 32], warm: [146, 94, 68], cream: [240, 228, 202], belly: [226, 212, 194], fin: [206, 186, 160], ring: [176, 100, 70], iris: [206, 212, 218]},
  juv: {base: [146, 66, 54], dark: [84, 30, 30], warm: [176, 86, 66], cream: [244, 226, 200], belly: [230, 208, 190], fin: [214, 196, 164], ring: [206, 104, 78], iris: [214, 218, 222]},
  fry: {base: [206, 172, 136], dark: [122, 54, 36], warm: [218, 150, 112], cream: [244, 232, 212], belly: [240, 228, 212], fin: [232, 222, 206], ring: [198, 122, 86], iris: [222, 226, 230]},
};

async function build(key) {
  const t0 = Date.now(), age = key.startsWith('fry_') ? 'fry' : key.startsWith('juv_') ? 'juv' : 'adult', A = AGES[age], C = PAL[age], K = A.SIZE / 1024, M = new Mesh(A.SIZE), fry = age === 'fry', R = (x, y, w, h) => ({x: Math.round(x * K), y: Math.round(y * K), w: Math.round(w * K), h: Math.round(h * K)});
  const rM = R(4, 4, 636, 700), rH = R(650, 4, 368, 336), rA = [0, 1, 2, 3].map((i) => R(650, 350 + i * 90, 368, 80)), rF = R(4, 714, 1014, 130), rE = R(4, 854, 164, 164), rL = R(178, 854, 170, 90), rU = R(358, 854, 150, 80), rB = R(518, 854, 80, 80);
  const bones = [], bi = {}, B = (name, parent, at) => { bi[name] = bones.length; bones.push({name, parent, at}); return bi[name]; };
  /* ── 외투막 — t 0(앞 깃) → 1(뒤 끝), th 는 배 가운데(0)에서 한 바퀴(π 가 등) ── */
  const LEN = A.xF - A.xB, wP = (t) => (.84 + .16 * smooth(0, .34, t)) * (1 - clamp(t) ** A.rear[0]) ** A.rear[1], hP = (t) => (.76 + .24 * smooth(0, .36, t)) * (1 - clamp(t) ** (A.rear[0] * 1.08)) ** (A.rear[1] * .96), FY = -.018;
  const edge = (th) => { const c = -Math.cos(th); return .075 * smooth(.35, 1, c) - .03 * smooth(-.25, -1, c) - .012; }; // 등 쪽 깃은 앞으로 나오고 배 쪽은 파인다
  const mantle = (t, th, k = 1, back = 0) => { const c = -Math.cos(th), s = Math.sin(th), w = A.W * wP(t), h = (c > 0 ? A.hu : A.hd) * hP(t), z = w * sp(s, 2 / 2.25) * k, y = h * sp(c, c > 0 ? 2 / 2.15 : 2 / 2.7) * k; return [L3(A.xF + edge(th) - back, A.xB, t) + (t > .6 ? .0 : 0), y - .012 * t * t, z]; };
  const ts = [], NJ = A.NX; for (let j = 0; j < NJ; j++) { const q = j / (NJ - 1); ts.push(q < .5 ? q * 1.02 : 1 - (1 - q) * .98 * (1 - .55 * smooth(.62, 1, q)) - 0); } ts[0] = 0; ts[NJ - 1] = 1;
  const vOf = (th) => { const a = th / TAU, m = Math.abs(a - .5) * 2, e = m < .62 ? m * 1.24 : .7688 + (m - .62) * (1 - .7688) / .38; return .5 + Math.sign(a - .5) * e * .5; }; // 등에 텍스처를 더 준다
  const thOf = (v) => { let lo = 0, hi = TAU; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (vOf(m) < v) lo = m; else hi = m; } return (lo + hi) / 2; };
  const uOf = (t) => .05 + .95 * t, tOf = (u) => clamp((u - .05) / .95);
  B('spine_0', null, [0, 0, 0]); B('mantle_1', 'spine_0', [L3(A.xF, A.xB, .34), 0, 0]); B('mantle_2', 'mantle_1', [L3(A.xF, A.xB, .68), 0, 0]); const HX = A.xF - .1; B('head', 'spine_0', [HX, -.02, 0]);
  const wM = (x) => { const t = (A.xF - x) / LEN, a = smooth(.1, .5, t), b = smooth(.5, .86, t); return [[0, 1 - a], [1, a * (1 - b)], [2, a * b]].filter((q) => q[1] > .004); };
  // 벌레 무늬 — 칸의 가로(몸 길이) · 세로(몸 둘레)를 실제 거리 비율로 펴서 풀고, 줄이 몸을 가로지르게(둘레 쪽으로 긴 핵)
  const TW = fry ? 200 : 470, TH = fry ? 220 : 520, worm = turing(TW, TH, {s: fry ? 3 : 2.3, along: 3.1, soft: fry ? .8 : 2.1, seed: age === 'adult' ? 7 : 19, wrapY: true}), blot = (a, b, f, s) => N3(a * f + s, b * f * 1.1, s, 3);
  const bandOf = (t, b) => { const w = .05 * (N3(b * 7, 3, 1, 3) - .5) * 2 + .035 * Math.cos((b - .5) * TAU * 1.5); // 가로 띠 — 넓은 크림 띠 둘과 짙은 안장
    const g = (c, r, s = .035) => smooth(r + s, r - s, Math.abs(t + w - c)); return {pale: Math.max(g(.3, .055), g(.66, .05) * .9, g(.02, .03) * .5), dark: Math.max(g(.17, .05), g(.47, .07), g(.82, .05))}; };
  const skin = (a, b, t, side, seed) => { // side 1 등 ~ 0 옆 ~ -1 배
    const n1 = blot(a, b, 5, seed), n2 = blot(a, b, 17, seed + 4), n3 = noise(a * 420 + seed, b * 460, 3); let c = mix3(C.dark, C.base, smooth(.28, .56, n1 * .65 + n2 * .4)); c = mix3(c, C.warm, smooth(.5, .78, n2) * .55); return {c, n1, n2, n3}; };
  M.paint(rM, (a, b) => {
    const t = tOf(a), th = thOf(b), c0 = -Math.cos(th), z = Math.abs(Math.sin(th)), back = smooth(-.42, .1, c0), {pale, dark} = bandOf(t, b); let {c, n1, n2, n3} = skin(a, b, t, c0, 2);
    const stip = cell(a * (fry ? 46 : 104), b * (fry ? 50 : 116), 2, .8), dot = smooth(.42, .2, stip[2]);
    if (fry) { // 치어 — 비치는 살, 큰 색소 점이 듬성듬성, 가운데 붉은 띠 하나
      c = mix3(C.base, C.cream, smooth(.35, .65, n1)); c = mix3(c, C.warm, Math.max(pale * .0, bandOf(t, b).dark * .5)); c = mix3(c, C.dark, dot * (stip[1] > L3(.62, .3, bandOf(t, b).dark) ? .85 : 0)); c = mix3(c, [250, 244, 232], smooth(.3, .1, cell(a * 20, b * 22, 9)[2]) * .5 * back);
    } else {
      c = mix3(c, mul(C.dark, .8), dark * .62); const pk = clamp(pale * 1.25 * smooth(.3, .52, n2 + pale * .3)) * (age === 'juv' ? 1 : .72); c = mix3(c, mix3(C.cream, C.base, .12 + .3 * n2), pk);
      // 벌레 무늬 — 크림색 가는 줄. 군데군데 끊기고, 옆구리로 갈수록 가로로 길다
      const wv = worm(a, b), gap = smooth(.42, .56, N3(a * 17, b * 14, 21, 3) + .2 * A.lines - .09), ln = smooth(.27, .52, wv) * gap * L3(.6, 1, smooth(.95, .35, c0) * .6 + .4); c = mix3(c, mul(c, .78), smooth(0, -.6, wv) * .25); c = mix3(c, mix3(C.cream, C.base, .25 * n2), ln * (age === 'juv' ? .55 : .95) * (1 - pk * .4) * back); const gr = cell(a * 78, b * 88, 12, .9); c = mul(c, 1 + (.17 * smooth(.42, .1, gr[2]) - .1 * smooth(.45, .75, gr[2])) * back); // 좁쌀 돌기
      c = mix3(c, mul(C.dark, .75), dot * (stip[1] > .35 ? .4 : .1) * (1 - ln * .8)); c = mix3(c, [250, 246, 236], smooth(.28, .12, cell(a * 26, b * 28, 5)[2]) * (cell(a * 26, b * 28, 5)[1] > .72 ? .8 : 0) * back); // 흰 돌기 점
      const fl = smooth(.09, .03, Math.abs(c0 + .1)) * smooth(.06, .12, t) * smooth(1, .93, t), das = smooth(-.1, .35, Math.sin(a * 190 + 3 * n1)); c = mix3(c, mix3(C.cream, [206, 214, 226], .4), fl * das * .85); // 지느러미 뿌리의 흰 토막 줄
    }
    c = mix3(c, mix3(C.belly, [214, 214, 220], n1 * .7), (1 - back) * .94); c = mix3(c, C.warm, (1 - back) * dot * (stip[1] > .6 ? .5 : 0));
    c = mix3(c, fry ? mix3(C.base, C.cream, .45) : mix3(C.base, C.dark, .25), smooth(.88, .98, t) * .75 * back); // 뒤 끝 — 무늬가 한 점으로 모이지 않게 바탕색으로 가라앉힌다
    c = mix3(c, mix3(C.ring, C.cream, .35), smooth(.024, .008, Math.abs(a - .062)) * .7); c = mix3(c, mul(C.dark, .6), smooth(.05, .036, a)); // 깃의 살구빛 테 · 안쪽 그늘
    return mul(c, (.93 + .14 * n3) * (.9 + .1 * smooth(-.6, .4, c0)) * (.86 + .14 * smooth(0, .05, 1 - t)));
  });
  { const lip = [[.8, .1, .0], [.93, .012, .034]], J = NJ + 2; M.grid(A.NT + 1, J, (i, j) => { const th = i % A.NT / A.NT * TAU; return j < 2 ? mantle(0, th, lip[j][0], lip[j][1]) : mantle(ts[j - 2], th); }, rM, (i, j) => [j < 2 ? lip[j][2] : uOf(ts[j - 2]), i === A.NT ? 1 : vOf(i / A.NT * TAU)], (i, j, p) => wM(p[0]), {out: (i, j) => { const t = j < 2 ? 0 : ts[j - 2]; return [L3(A.xF, A.xB, t) + (t > .9 ? .1 : 0), 0, 0]; }, closeU: true}); }
  /* ── 지느러미 — 옆선을 따라 한 겹. 뒤에서는 뒤로 돌아 두 잎 사이에 틈을 남긴다. 마디 열둘을 3차 B-스플라인으로 섞어 매끈하게 물결친다 ── */
  const finBase = (s) => { const t = .035 + .945 * s, th = TAU * (.25 + .012), p = mantle(t, th, .97); return [p[0], FY - .012 * s, p[2]]; }, finW = (s) => A.fin * smooth(-.05, .24, s) ** .8 * (1 + .22 * smooth(.45, .86, s)) * (1 - .3 * smooth(.93, 1, s)), finDir = (s) => { const b = 1.36 * smooth(.7, 1.0, s) ** 1.2 - .12 * (1 - s); return [-Math.sin(b), 0, Math.cos(b)]; };
  const finAt = (s, v, sg) => { const p = finBase(s), d = finDir(s), w = finW(s) * v, r = (fry ? .004 : .014) * v * v * Math.sin(s * 31 + sg); return [p[0] + d[0] * w, p[1] - .05 * w - .5 * w * v * .12 + r, sg * Math.max(.006, p[2] + d[2] * w)]; };
  for (const [S, sg] of [['L', 1], ['R', -1]]) for (let k = 0; k < HEM; k++) { const p = finBase(k / (HEM - 1)); B(`hem_${S}${k + 1}`, k < 7 ? 'mantle_1' : 'mantle_2', [p[0], p[1], sg * p[2]]); }
  M.paint(rF, (a, b) => { const n1 = N3(a * 26, b * 3, 5, 3), n2 = N3(a * 90, b * 9, 2, 3), q = cell(a * (fry ? 70 : 190), b * (fry ? 7 : 17), 3, .8), ray = .5 + .5 * Math.sin(a * 330 + 2.5 * N3(a * 30, b * 2, 7)); let c = mix3(C.fin, mix3(C.base, C.fin, .35), smooth(.62, .1, b + .5 * (n1 - .5)) * (fry ? .3 : .85)); c = mix3(c, mix3(C.fin, [255, 250, 238], .5), ray * .22 + smooth(.55, .8, n2) * .25);
    c = mix3(c, C.dark, smooth(.4, .18, q[2]) * (q[1] > .5 ? .6 : .15) * smooth(.95, .35, b)); if (!fry) c = mix3(c, C.cream, smooth(.35, .8, Math.sin(a * 150 + 5 * n1)) * smooth(.52, .3, b) * smooth(.02, .12, b) * .75); c = mix3(c, [222, 232, 240], smooth(.8, .97, b) * .75); c = mix3(c, mix3(C.base, C.dark, .4), smooth(.04, 0, b) * (fry ? .2 : .6)); return c; });
  // 두 겹 — 아랫면도 위에서 받은 빛으로 밝힌다(법선을 위로 둔다). 얇은 막에 빛이 비치는 느낌이고, 들려 올라간 아랫면이 검게 뒤집히지 않는다
  for (const [S, sg] of [['L', 1], ['R', -1]]) for (const under of [0, 1]) { const a = M.P.length; M.grid(A.FN, A.FV, (i, j) => { const p = finAt(i / (A.FN - 1), (j / (A.FV - 1)) ** .9, sg); return [p[0], p[1] - under * .004 * (1 - j / (A.FV - 1)), p[2]]; }, rF, (i, j) => [sg > 0 ? i / (A.FN - 1) : 1 - i / (A.FN - 1) * .98, (j / (A.FV - 1)) ** .9], (i) => bspline(i / (A.FN - 1) * (HEM - 1), HEM).map(([k, w]) => [bi[`hem_${S}${k + 1}`], w]), {out: () => [-.3, under ? 9 : -9, 0]}); if (under) for (let q = a; q < M.N.length; q++) M.N[q] *= -1; }
  /* ── 머리 ── x 는 머리 앞뒤 자리(몸 좌표), 눈 자리는 봉긋하다 */
  const h = A.hs, X0 = A.xF - .14, XE = A.xF + .1 * h, X1 = A.xF + .3 * h, HW = curve([[0, .2], [.26, .206], [.46, .203], [.62, .178], [.76, .155], [.88, .134], [.95, .112], [1, .001]], 1), HU = curve([[0, .196], [.26, .184], [.46, .162], [.62, .143], [.76, .133], [.88, .122], [.95, .106], [1, .001]], 1), HD = curve([[0, .092], [.1, .106], [.24, .126], [.6, .134], [.76, .134], [.88, .127], [.95, .112], [1, .001]], 1), HL = X1 - X0, hy = -.022, kh = A.head;
  const EYE = [XE, hy + .05 * kh, .178 * kh], er = A.eye, headAt = (t, th) => { const c = -Math.cos(th), s = Math.sin(th), p = [X0 + HL * t, hy + (c > 0 ? HU(t) : HD(t)) * kh * sp(c, .92), HW(t) * kh * sp(s, .9)], d = len(p[0] - EYE[0], p[1] - EYE[1]) / (er * 1.55), k = Math.exp(-d * d) * smooth(.2, .6, Math.abs(s)); p[2] += Math.sign(s) * k * er * .42; p[1] += .012 * k; return p; };
  const wH = (x) => { const k = smooth(X0 + .02, X0 + .16, x); return [[0, 1 - k], [bi.head, k]].filter((q) => q[1] > .004); };
  const wormH = turing(290, 390, {s: 2.3, along: 2.2, soft: 1.9, seed: 31, wrapY: true});
  M.paint(rH, (a, b) => { const th = thOf(b), c0 = -Math.cos(th), p = headAt(a, th), back = smooth(-.5, .0, c0); let {c, n1, n2, n3} = skin(a, b, 0, c0, 40); const stip = cell(a * (fry ? 26 : 62), b * (fry ? 40 : 104), 6, .8), dot = smooth(.42, .2, stip[2]), de = len(p[0] - EYE[0], p[1] - EYE[1], (Math.abs(p[2]) - EYE[2]) * .8) / er;
    if (fry) { c = mix3(C.base, C.cream, smooth(.35, .65, n1)); c = mix3(c, C.dark, dot * (stip[1] > .6 ? .85 : 0)); } else { const wv = wormH(a, b), ln = smooth(.27, .52, wv) * smooth(.4, .58, N3(a * 11, b * 13, 3, 3) + .15 * A.lines); c = mix3(c, C.cream, ln * .85 * back * smooth(1.35, 1.8, de) * (age === 'juv' ? .5 : 1)); const gr = cell(a * 48, b * 80, 14, .9); c = mul(c, 1 + (.16 * smooth(.42, .1, gr[2]) - .1 * smooth(.45, .75, gr[2])) * back); c = mix3(c, mul(C.dark, .7), dot * (stip[1] > .4 ? .45 : .12)); if (age === 'juv') c = mix3(c, C.cream, smooth(.09, .05, Math.abs(a - .36 + .1 * (n2 - .5))) * back * .85); }
    c = mix3(c, C.ring, smooth(1.55, 1.2, de) * .45 * smooth(0, .4, Math.abs(Math.sin(th)))); c = mix3(c, mul(C.dark, .7), smooth(1.16, 1.0, de) * .5 * smooth(0, .4, Math.abs(Math.sin(th))));
    c = mix3(c, mix3(C.belly, [214, 214, 220], n1 * .7), (1 - back) * .9); c = mul(c, L3(.62, 1, smooth(.1, .3, a))); return mul(c, .93 + .14 * n3); });
  M.grid(A.HN + 1, A.HM, (i, j) => headAt((j / (A.HM - 1)) ** .9, i % A.HN / A.HN * TAU), rH, (i, j) => [(j / (A.HM - 1)) ** .9, i === A.HN ? 1 : vOf(i / A.HN * TAU)], (i, j, p) => wH(p[0]), {out: (i, j) => [L3(X0, X1 - .1, j / (A.HM - 1)), hy, 0], closeU: true});
  /* ── 눈 — 은빛 눈알에 W 자 눈동자, 위 눈꺼풀이 반쯤 덮는다 ── */
  M.paint(rE, (a, b) => { const y = (a - .5) * 2, x = (b - .5) * 2, r = len(x, y), n = N3(a * 14, b * 14, 3, 3), sp1 = cell(a * 40, b * 40, 4, .9); let c = mix3(C.iris, mix3(C.iris, [150, 166, 192], .55), smooth(.0, .34, y + .12 * (n - .5))); c = mix3(c, [108, 128, 160], smooth(.3, .66, Math.abs(x)) * .7); c = mix3(c, mix3(C.warm, C.dark, .4), smooth(.36, .16, sp1[2]) * (sp1[1] > .5 ? .55 : .15) * smooth(-.1, .3, y)); c = mix3(c, [84, 82, 96], smooth(.52, .78, r) * .7); c = mul(c, 1 - .18 * smooth(-.02, .24, y));
    // 보이는 구멍은 y −.35 ~ .1 · x ±.47 뿐이다. 그 가운데에 가는 W — 양 끝이 올라가고 가운데가 솟는다. 위에는 살빛 덮개가 드리우고 둘레는 은빛
    const xs = x / .4, mid = -.17 + .15 * xs * xs + .075 * Math.exp(-((xs / .3) ** 2)), in1 = smooth(1.04, .96, Math.abs(xs)), hw = .062 * Math.sqrt(Math.max(0, 1 - .8 * xs * xs)), low = mid - hw, pu = smooth(low - .014, low + .014, y) * smooth(mid + hw + .014, mid + hw - .014, y) * in1;
    c = mix3(c, mix3(mix3(C.warm, [170, 150, 152], .55), C.dark, smooth(.4, .16, sp1[2]) * .45), smooth(mid + hw - .01, mid + hw + .03, y) * smooth(1.02, .8, Math.abs(xs)) * (fry ? .5 : .85));
    c = mix3(c, [240, 242, 244], smooth(low - .07, low - .035, y) * smooth(low + .01, low - .02, y) * in1 * .8); c = mix3(c, [9, 8, 11], pu); return mix3(c, [255, 255, 255], .95 * smooth(.055, .03, len(x - .17, y + .0)) + .5 * smooth(.035, .015, len(x + .2, y + .24))); });
  M.paint(rL, (a, b) => { const n = N3(a * 5, b * 16, 4), q = cell(a * 14, b * 44, 2, .8), up = .5 + .5 * Math.cos(b * TAU); let c = mix3(mix3(C.dark, C.base, smooth(.25, .6, n)), mix3(C.ring, [150, 140, 150], .35), .35 * up); c = mix3(c, C.cream, smooth(.55, .75, N3(a * 9, b * 30, 7)) * .5 * (fry ? .3 : 1)); c = mix3(c, C.dark, smooth(.4, .2, q[2]) * (q[1] > .5 ? .5 : .1)); c = mix3(c, mix3(C.ring, C.cream, .3), smooth(.72, .88, a) * .8); return mix3(c, mul(C.dark, .45), smooth(.93, .99, a) * .9); });
  for (const sg of [1, -1]) { const c = [EYE[0], EYE[1], sg * (EYE[2] + er * .02)], ax = nrm([.16, .1, sg]), w = [[bi.head, 1]]; // 살짝 앞 · 위를 본다
    M.ball(c, [er * .74, er, er], rE, w, {ax, up: [0, 1, 0], m: A.EM, n: A.EN, uv: (i, j) => { const q = (i % A.EM) / A.EM * TAU, r = .5 * (j / (A.EN - 1)); return [.5 + r * 1.5 * Math.cos(q), .5 + r * 1.5 * Math.sin(q) * -sg]; }});
    // 눈꺼풀 — 눈을 두르는 살 고리. 위가 두툼하게 내려와 덮고 바깥은 머리 속으로 잠긴다
    const U = nrm(sub([0, 1, 0], ax.map((v) => v * ax[1]))), V = crossV(ax, U), LN = fry ? 18 : 22, LM = 5, open = (q) => { const u = Math.cos(q); return (u > 0 ? L3(.98, .2, u ** 1.2) : L3(.98, .74, -u)); };
    M.grid(LN + 1, LM, (i, j) => { const q = i % LN / LN * TAU, f = j / (LM - 1), e = L3(2.2, open(q), f), k = [1.02, 1.12, 1.15, 1.12, 1.025][j]; return [0, 1, 2].map((d) => c[d] + ax[d] * Math.cos(e) * er * .8 * k + (U[d] * Math.cos(q) + V[d] * Math.sin(q)) * Math.sin(e) * er * k); }, rL, (i, j) => [j / (LM - 1), i / LN], () => w, {out: () => c, closeU: true}); }
  /* ── 깔때기 ── */
  B('funnel', 'head', [XE - .12 * h, hy - .1 * kh, 0]); M.paint(rU, (a, b) => { const n = N3(a * 5, b * 6, 8); return mix3(mix3(C.belly, [206, 196, 196], n), mul(C.dark, .5), smooth(.88, .95, a)); }); { const P = [[-.16, -.06, .05, .09], [-.09, -.098, .054, .084], [-.02, -.122, .05, .07], [.05, -.137, .04, .052], [.1, -.142, .034, .04], [.115, -.143, .02, .024]]; M.tube(P.map(([x, y]) => [XE + x * h, hy + y * kh, 0]), (k) => [P[k][2] * kh, P[k][3] * kh], fry ? 7 : 10, rU, (k) => k < 2 ? [[bi.head, 1]] : k < 3 ? [[bi.head, .5], [bi.funnel, .5]] : [[bi.funnel, 1]], {uv: (i, j) => [j / 7, i / (fry ? 7 : 10)]}); }
  /* ── 팔 여덟 — 앞으로 모인 다발. 1(등) → 4(배, 가장 넓다). 바깥은 살갗 무늬, 안쪽은 흰 살과 빨판 ── */
  const crown = [X0 + HL * .74, hy - .005, 0], PHI = [.36, 1.1, 1.92, 2.72], CR = [.098 * kh, .1 * kh], AR = [.046, .049, .053, .064], AL = [.92, .98, 1, .97], tip = X1 + A.arm;
  B('mouth', 'head', [X1 - .06, hy, 0]); M.paint(rB, (a) => mix3(C.belly, C.dark, smooth(.1, .5, a) * .6)); M.ball([X1 - .03, hy - .01, 0], [.09 * kh, .085 * kh, .1 * kh], rB, [[bi.head, 1]], {ax: [1, 0, 0], m: fry ? 7 : 10, n: fry ? 5 : 6});
  const armC = (i, sg, t) => { const L = (tip - crown[0]) * AL[i], f = PHI[i], sy = Math.cos(f), sz = Math.sin(f), gather = L3(1, .17, smooth(.1, 1, t)) * L3(.68, 1, smooth(0, .24, t)) + .07 * Math.sin(Math.PI * t), droop = -.075 * t ** 1.7 * A.arm / .5 + (i === 0 ? .02 * t : 0), end = smooth(.72, 1, t); return [crown[0] + L * (t - .05 * end * end), crown[1] + sy * CR[1] * gather + droop - .035 * end * end * (i === 0 ? -.4 : 1), sg * sz * CR[0] * gather * (1 + .12 * end)]; };
  const armR = (i, t) => { const r = AR[i] * A.thick * kh ** .5 * (.36 + .64 * smooth(-.03, .24, t)) * (.88 * (1 - t) ** .62 + .12); return [r * .8, r * 1.22 * (i === 3 ? 1.08 : 1)]; };
  for (let i = 0; i < 4; i++) M.paint(rA[i], (a, b) => { const o = -Math.cos(b * TAU), n1 = N3(a * 9, b * 5, i * 7 + 1, 3), n2 = N3(a * 30, b * 12, i * 5, 3), q = cell(a * (fry ? 26 : 80), b * (fry ? 9 : 22), i + 2, .8), dot = smooth(.42, .2, q[2]); let c = mix3(C.dark, C.base, smooth(.25, .55, n1 * .6 + n2 * .45)); // o 1 바깥 ~ -1 안쪽(빨판)
    if (fry) { c = mix3(C.cream, C.base, smooth(.35, .6, n1)); c = mix3(c, C.dark, dot * (q[1] > .55 ? .8 : 0)); } else { c = mix3(c, C.warm, smooth(.5, .7, n2) * .5); const band = smooth(.1, .75, Math.sin(a * 40 + 2.6 * n1 + i)); c = mix3(c, mix3(C.cream, C.base, .4), band * .5 * smooth(.08, .4, a)); c = mix3(c, C.cream, smooth(.5, .62, N3(a * 56, b * 6 + i * 3, 9, 3)) * smooth(.4, .55, N3(a * 14, b * 4, i + 30)) * .75 * smooth(.02, .2, a)); const gr = cell(a * 90, b * 26, i + 9, .9); c = mul(c, 1 + .15 * smooth(.42, .1, gr[2]) - .09 * smooth(.45, .75, gr[2])); c = mix3(c, mul(C.dark, .75), dot * (q[1] > .45 ? .5 : .1)); }
    const edge = smooth(.42, .1, Math.abs(o + .28)); c = mix3(c, [212, 226, 240], edge * (fry ? .35 : .7)); const inn = smooth(-.3, -.52, o); c = mix3(c, [238, 226, 214], inn); const L = a * (fry ? 16 : 34), uu = L - Math.floor(L) - .5, vv = Math.abs(((b * 4 + 100) % 1) - .5), sk = len(uu, (Math.abs(b < .5 ? b : 1 - b) - .055) * 16); c = mix3(c, [196, 168, 158], inn * smooth(.42, .32, sk) * smooth(.14, .24, sk) * .9); if (i === 3) c = mix3(c, mix3(C.belly, C.base, .25), smooth(.3, .04, a) * smooth(.2, .9, o)); c = mix3(c, [214, 226, 238], smooth(.86, 1, a) * .35); return mul(c, L3(.8, 1, smooth(0, .12, a)) * (.95 + .1 * noise(a * 300, b * 90, i))); });
  for (const [S, sg] of [['L', 1], ['R', -1]]) for (let i = 0; i < 4; i++) {
    const pts = Array.from({length: SEG + 1}, (_, k) => armC(i, sg, [.1, .3, .5, .68, .85, 1][k])); for (let k = 0; k < SEG; k++) B(`arm_${S}${i + 1}_${k + 1}`, k ? `arm_${S}${i + 1}_${k}` : 'head', pts[k]);
    const at = Array.from({length: A.AN}, (_, k) => (k / (A.AN - 1))), P = at.map((t) => armC(i, sg, t)), out = [0, Math.cos(PHI[i]), sg * Math.sin(PHI[i])], js = [.1, .3, .5, .68, .85];
    M.tube(P, (k) => armR(i, at[k]), A.AM, rA[i], (k) => chainWeights(at[k], js, .075).map(([q, w]) => [q < 0 ? bi.head : bi[`arm_${S}${i + 1}_${q + 1}`], w]), {up: out, uv: (u, j) => [clamp((j - 1) / (A.AN - 1)), (u / A.AM + .5) % 1.0001]});
  }
  for (let i = 1; i < M.N.length; i += 3) if (M.N[i] < 0) { const n = nrm([M.N[i - 1], M.N[i] * .6, M.N[i + 1]]); M.N[i - 1] = n[0]; M.N[i] = n[1]; M.N[i + 1] = n[2]; } // 물속은 아래에서도 빛이 되비친다 — 배 쪽 법선을 조금 눕혀 옆 · 배의 경계가 검게 갈리지 않게
  const r = await writeModel({key, mesh: M, wts: M.W, bones, png: await M.png(), OUT, roughness: .46, textureSize: A.SIZE, webpQuality: 84, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/cape/cuttlefish-build.mjs)', source: 'proportions by eye from living Sepia vermiculata photographs; painted procedurally, no photo pixels'}});
  console.log(key, M.I.length / 3, 'tris', M.P.length / 3, 'verts', bones.length, 'bones', r.bytes, 'bytes', 'scale', r.scale.toFixed(3), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of args.length ? args : [FAMILY, 'juv_' + FAMILY, 'fry_' + FAMILY]) await build(k);
