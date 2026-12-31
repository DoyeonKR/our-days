// 삼천발이(Astrocladus euryale) — 원반에서 열 팔이 나와 거듭 둘로 갈라지고, 잔가지 끝은 덩굴손처럼 말린다.
// 비율은 사진에서 쟀다: 원반 지름 20cm · 팔 50cm(원반 반지름 1 : 팔 길이 5) · 팔 밑동 굵기는 원반 지름의 1/9 · 말린 끝의 지름은 원반 지름의 1/7.
// 처음 자세 = 밤에 먹이를 거르는 바구니 — 팔 밑동은 원반에서 둥글게 휘어 내려와 바닥을 스치고, 거기서 팔마다 다른 각도로 펼쳐진다(ARM 표 — 눕는 팔 · 서는 팔 · 안으로 굽는 팔). 움직임은 src/lib/aqua3d/basketstarmotion.ts
// 뼈: spine_0(원반) → bsk<i>_0(팔 뿌리) → bsk<i>_1(휜 자리) → bsk<i>_2<a|b>(첫 갈래, 바닥에 닿는 자리) → _3 → _4<aa…> → _5<aaa…>. 이름 순서는 안 본다 — 움직임이 자식을 따라가며 끝까지 센다.
// node design/aqua3d-review/cape/basket-star-build.mjs [키…] [--out 폴더]
import {L3, len, clamp, smooth, mix3, fbm, hash, nrm, sub, dot, crossV, addV, writeModel} from '../galapagos/sculpt/deps.mjs';
import {Mesh} from '../galapagos/sculpt/meshkit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'design/aqua3d-review/out/basket_star', TAU = Math.PI * 2, RAD = Math.PI / 180;
const mulV = (v, k) => v.map((c) => c * k), dirOf = (az, el) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
/** 벡터 v 를 단위축 k 로 a 만큼 돌린다 */
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = crossV(k, v); return v.map((q, i) => q * c + x[i] * s + k[i] * d); };

/** 나이마다 — 어린 것은 갈래가 적고 원반이 크다. lv = 갈래 단계(길이 · 굵기[팔 밑동의 몇 배] · 마디 수 · 옆면 수 · 벌어지는 각), n1 = 첫 갈래 수, side = 마지막 가지 옆에 덩굴손 하나 더 */
const AGE = {
  adult: {R: .222, armR: .036, base: .27, rings: 7, n1: 2, lv: [[.2, [.84, .7], 4, 4, 17], [.19, [.6, .46], 3, 3, 24], [.15, [.4, .29], 2, 2, 28]], twig: .115, coil: .033, disc: 40, knobs: 1, seed: 3, arm: (i) => ARM[i]},
  juv: {R: .26, armR: .038, base: .27, rings: 7, n1: 2, lv: [[.2, [.82, .64], 4, 4, 18], [.2, [.54, .36], 3, 3, 27]], side: 1, twig: .14, coil: .04, disc: 40, knobs: .6, seed: 11, arm: (i) => { const a = ARM[i ^ 1]; return [a[0], a[1], -a[2], a[3]]; }},
  fry: {R: .33, armR: .047, base: .26, rings: 6, n1: 1, lv: [[.17, [.86, .62], 3, 4, 0], [.13, [.5, .36], 2, 3, 26]], twig: .1, coil: .046, disc: 30, knobs: .3, seed: 23, arm: (i) => { const a = ARM[(i + 4) % 10]; return [a[0] * .8, a[1] * .9, a[2], a[3]]; }},
};
/** 팔마다 — [가운데 서는 각, 끝이 서는 각(바깥 수평 0° · 위 90° · 안쪽 180°), 옆으로 휘는 각, 길이]. 짝수 · 홀수가 한 줄기에서 갈라진 두 팔, 방위는 18 · -18 · 90 · 54 · 162 · 126 · 234 · 198 · 306 · 270° */
const ARM = [[56, 82, 18, 1.08], [31, 54, -24, 1.08], [72, 122, -16, 1], [16, 36, 26, 1.12], [66, 78, -26, 1.04], [46, 94, 12, 1.14], [22, 36, -14, 1.1], [40, 66, 28, 1.05], [76, 104, 16, .88], [54, 98, -28, 1.12]];
const PAL = {
  adult: {disc: [[104, 98, 86], [158, 148, 126]], dark: [58, 42, 46], halo: [232, 222, 188], knob: [250, 246, 236], skin: [148, 128, 122], cream: [238, 224, 186], tip: [246, 234, 200], line: [122, 90, 78]},
  juv: {disc: [[142, 130, 108], [190, 174, 142]], dark: [70, 46, 40], halo: [240, 228, 196], knob: [252, 246, 230], skin: [176, 148, 124], cream: [244, 226, 186], tip: [250, 236, 202], line: [122, 80, 62]},
  fry: {disc: [[212, 186, 160], [238, 218, 192]], dark: [150, 96, 78], halo: [246, 234, 214], knob: [255, 250, 242], skin: [226, 196, 170], cream: [250, 236, 212], tip: [255, 246, 228], line: [186, 132, 108]},
};
async function star(key) {
  const age = key.startsWith('fry_') ? 'fry' : key.startsWith('juv_') ? 'juv' : 'adult', A = AGE[age], C = PAL[age], M = new Mesh(512), t0 = Date.now(), bones = [{name: 'spine_0', parent: null, at: [0, 0, 0]}], bi = {spine_0: 0}, B = (name, parent, at) => { bi[name] = bones.length; bones.push({name, parent, at}); return bi[name]; };
  const H = (...k) => hash(k[0] + A.seed, k[1] ?? 0, k[2] ?? 0), H1 = (...k) => H(...k) * 2 - 1, count = {}, tally = (n, f) => { const a = M.I.length; f(); count[n] = (count[n] ?? 0) + (M.I.length - a) / 3; };
  // ── 칸 ──
  const rT = M.rect(290, 290), rB = M.rect(150, 150), rA = M.rect(400, 92), rX = M.rect(400, 40), rW = M.rect(220, 24), rK = M.rect(16, 16);
  /** 가지 하나 — 중심선 P, 반지름 r(k), 옆면 수 n(3 이상 = 닫힌 관, 2 = 등 쪽 두 면만 있는 골판 — 잔가지). up 은 등 쪽. u(k) 는 칸 안 길이 자리 */
  const strand = (P, r, n, up, rect, u, w) => {
    const N = P.length, T = P.map((_, i) => nrm(sub(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]))), open = n === 2, cols = open ? 3 : n + 1, g = M.P.length / 3; let U = up;
    for (let i = 0; i < N; i++) { const t = T[i], k = dot(t, U); U = nrm(sub(U, mulV(t, k))); const V = crossV(t, U), rr = r(i); for (let j = 0; j < cols; j++) { const a = open ? (j - 1) * 1.95 : (j / n - .5) * TAU, d = addV(mulV(U, Math.cos(a)), mulV(V, Math.sin(a))); M.P.push(...addV(P[i], mulV(d, rr))); M.N.push(...d); M.UV.push(...M.uv(rect, u(i), .5 + a / TAU)); M.W.push(w(i)); } }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = g + i * cols + j, b = a + cols; if (r(i) > 1e-5) M.I.push(a, a + 1, b); M.I.push(b, a + 1, b + 1); }
  };
  // ── 원반 ── 팔이 나오는 열 자리로 조금 뻗고, 다섯 칸 사이는 오목하다. 가운데에서 팔로 이어지는 열 줄기(방사판)가 도톰하다
  const R = A.R, ray = (a) => { let b = 9, s = 0; for (let k = 0; k < 5; k++) { let d = a - k * TAU / 5; d -= TAU * Math.round(d / TAU); if (Math.abs(d) < Math.abs(b)) { b = d; s = k; } } return [b, s]; }, HALF = 15 * RAD;
  const rim = (a) => { const [d] = ray(a), lob = Math.exp(-(((Math.abs(d) - HALF) / .17) ** 2)); return R * (.9 + .12 * lob - .045 * smooth(.42, .628, Math.abs(d))); };
  const topY = (a, q) => { const [d] = ray(a), rib = Math.exp(-(((Math.abs(d) - HALF * (.75 + .25 * q)) / (.05 + .1 * q)) ** 2)); return R * (.2 * (1 - q ** 2.6) + .1 * rib * smooth(.12, .4, q) * (1 - .55 * q) - .055 * smooth(.3, 0, q)); };
  const NA = A.disc, QT = [0, .24, .58, .9, 1], QB = [1, .72, 0], SECT = NA === 40 ? [-36, -25, -18, -10, 0, 10, 18, 25] : [-36, -23, -13, 0, 13, 23], angJ = (i) => (Math.floor((i % NA) / SECT.length) * 72 + SECT[i % NA % SECT.length]) * RAD, W0 = [[0, 1]];
  const uvD = (x, z) => [.5 + x / R / 2.12, .5 + z / R / 2.12];
  tally('disc', () => {
    M.grid(NA + 1, QT.length, (i, j) => { const a = angJ(i), r = rim(a) * QT[j]; return [r * Math.cos(a), topY(a, QT[j]) - (j === QT.length - 1 ? R * .03 : 0), r * Math.sin(a)]; }, rT, (i, j) => { const a = angJ(i), r = rim(a) * QT[j]; return uvD(r * Math.cos(a), r * Math.sin(a)); }, () => W0, {out: () => [0, -9, 0], closeU: true});
    M.grid(NA + 1, QB.length, (i, j) => { const a = angJ(i), r = rim(a) * QB[j] * (j === 0 ? 1 : .98); return [r * Math.cos(a), j === 0 ? topY(a, 1) - R * .03 : -R * (.24 * (1 - QB[j] ** 4) + .02) + (j === 2 ? R * .06 : 0), r * Math.sin(a)]; }, rB, (i, j) => { const a = angJ(i), r = rim(a) * QB[j]; return uvD(r * Math.cos(a), r * Math.sin(a)); }, () => W0, {out: () => [0, 9, 0], closeU: true});
  });
  // 혹 — 자리 목록 [x, z, 반지름]. 방사판 줄마다 바깥은 무더기, 안쪽은 한두 알(사진 그대로 줄마다 다르게)
  const knobs = []; for (let k = 0; k < 5; k++) for (const s of [1, -1]) { const id = k * 2 + (s > 0 ? 0 : 1), a0 = k * TAU / 5 + s * HALF; const put = (q, off, r) => { const a = a0 * 1 - s * HALF * .22 * (1 - q) + off, rr = rim(a) * q; knobs.push([rr * Math.cos(a), rr * Math.sin(a), R * r, a, q]); };
    if (A.knobs >= .3) { put(.86, .055, .05); put(.82, -.07, .045); } if (A.knobs >= .6) { put(.7, .0, .044); put(.94, -.02, .036); if (H(id, 1) > .35) put(.62 + .05 * H(id, 2), .04 * H1(id, 3) - .1, .036); } if (A.knobs >= 1) { if (H(id, 4) > .3) put(.76, .13 + .03 * H1(id, 7), .032); put(.44 + .07 * H(id, 5), .05 * H1(id, 6), .05 + .01 * H(id, 8)); if (H(id, 9) > .5) put(.25, .12 * H1(id, 10), .03); } }
  const knob3 = (p, n, r, w) => { const g = M.P.length / 3, a = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], U = nrm(crossV(n, a)), V = crossV(n, U), m = 4; for (let i = 0; i < m; i++) { const t = i / m * TAU, d = addV(mulV(U, Math.cos(t)), mulV(V, Math.sin(t))); M.P.push(...addV(addV(p, mulV(d, r)), mulV(n, -r * .25))); M.N.push(...nrm(addV(d, mulV(n, .35)))); M.UV.push(...M.uv(rK, .5 + .5 * Math.cos(t), .5 + .5 * Math.sin(t))); M.W.push(w); } M.P.push(...addV(p, mulV(n, r * .95))); M.N.push(...n); M.UV.push(...M.uv(rK, .5, .5)); M.W.push(w); for (let i = 0; i < m; i++) M.I.push(g + i, g + (i + 1) % m, g + m); };
  tally('knobs', () => knobs.forEach(([x, z, r, a, q]) => knob3([x, topY(a, q), z], nrm([Math.cos(a) * .25 * q, 1, Math.sin(a) * .25 * q]), r, W0)));
  // ── 팔 ──
  /** 팔의 틀(바깥 O · 위 · 옆 S)에서 본 방향 — a = 서는 각, b = 옆으로 벌어진 각. up 은 그 등 쪽 */
  const heading = (O, S, a, b) => [0, 1, 2].map((c) => Math.cos(b) * (Math.cos(a) * O[c] + (c === 1 ? Math.sin(a) : 0)) + Math.sin(b) * S[c]), back = (O, a) => [0, 1, 2].map((c) => -Math.sin(a) * O[c] + (c === 1 ? Math.cos(a) : 0));
  /** 말리는 끝 — 곧게 가다가 점점 세게 감긴다. nS 곧은 마디 · nC 감긴 마디, k 감는 축 */
  const tendril = (p, d, L, cr, k, r0, w, up, {nS = 2, nC = 5, turns = .8, u0 = 0} = {}) => { const P = [p]; let c = p, e = d; for (let i = 0; i < nS; i++) { e = spin(e, k, -.1 + .04 * i); c = addV(c, mulV(e, L / nS)); P.push(c); } for (let i = 0; i < nC; i++) { const a = turns * TAU / nC, rr = L3(cr, cr * (turns > 1 ? .36 : .7), i / (nC - 1)); e = spin(e, k, a); c = addV(c, mulV(e, 2 * rr * Math.sin(a / 2))); P.push(c); } const N = P.length; strand(P, (i) => L3(r0, r0 * .62, i / (N - 1)), 2, up, rW, (i) => L3(u0, 1, i / (N - 1)), () => w); };
  const half = (a, b) => [[a, .5], [b, .5]];
  for (let i = 0; i < 10; i++) {
    const k = i >> 1, s = i & 1 ? -1 : 1, a0 = k * TAU / 5 + s * HALF, az = k * TAU / 5 + s * 18 * RAD + 5 * RAD * H1(i, 20), [mid, end, bend, long] = A.arm(i), r1 = A.armR, O = dirOf(az, 0), S = [-O[2], 0, O[0]];
    const b0 = [R * .97 * Math.cos(a0), -R * .07, R * .97 * Math.sin(a0)], start = [R * .8 * Math.cos(a0), -R * .05, R * .8 * Math.sin(a0)];
    // 밑동 — 원반에서 둥글게 넘어가 바닥을 스치며 눕는다(꺾이는 데가 없다)
    const slope = (t) => (t < .62 ? L3(14, -62, smooth(0, .62, t) * .55 + t / .62 * .45) : L3(-62, 0, smooth(.62, 1.04, t))) * RAD, NB = A.rings, base = [b0]; { const fine = 48; let c = b0; for (let q = 1; q <= fine; q++) { c = addV(c, mulV(dirOf(az, slope((q - .5) / fine)), A.base / fine)); if (q % (fine / 8) === 0) base.push(c); } }
    const at = (t) => { const x = clamp(t) * 8, j = Math.min(7, Math.floor(x)); return addV(mulV(base[j], 1 - (x - j)), mulV(base[j + 1], x - j)); }, KN = .42, p1 = at(KN), p2 = base[8], n0 = B(`bsk${i}_0`, 'spine_0', b0), n1 = B(`bsk${i}_1`, `bsk${i}_0`, p1), F1 = A.n1 === 2 ? [1, -1] : [0], tags = F1.map((_, q) => 'ab'[q]), n2s = tags.map((t) => B(`bsk${i}_2${t}`, `bsk${i}_1`, p2));
    /* 바닥에 닿는 고리는 거의 _2 뼈에 — 밑동이 돌아도 닿은 살이 안 밀린다 */ const wb = (t) => { const k1 = smooth(KN - .24, KN + .24, t); return t === 0 ? [[0, .5], [n0, .5]] : t === 1 ? [[n1, .12], ...n2s.map((n) => [n, .88 / n2s.length])] : [[n0, 1 - k1], [n1, k1]].filter((q) => q[1] > .01); }, T0 = Array.from({length: NB}, (_, j) => j / (NB - 1)), L1 = [start, ...T0.map(at)];
    tally('arm0', () => strand(L1, (j) => r1 * L3(1.1, .88, j / NB), 4, [0, 1, 0], rA, (j) => j / NB, (j) => (j ? wb(T0[j - 1]) : [[0, 1]])));
    if (A.knobs >= .6) tally('knobs', () => { for (let q = 0; q < 3; q++) { const t = .1 + q * .2, a = slope(t), up = back(O, a), sd = S, th = (q & 1 ? 1 : -1) * .5, n = addV(mulV(up, Math.cos(th)), mulV(sd, Math.sin(th))); knob3(addV(at(t), mulV(n, r1 * .93)), n, r1 * .26, wb(t)); } });
    // 갈래 — 거듭 둘로. 한쪽은 곧고 길게(줄기를 잇는다), 한쪽은 짧고 많이 벌어진다. 단계마다 가늘어진다
    const total = A.lv.reduce((q, l) => q + l[0], 0), lean = (u) => (u < .34 ? L3(2, mid, smooth(0, .34, u)) : L3(mid, end, smooth(.3, 1.02, u))), twist = .5 * H1(i, 22);
    const grow = (lvl, p, da, b, u, tag, parent, w0, id) => { // da = 서는 각에 더하는 몫 · b = 벌어진 각 · u = 온 길이에서의 자리
      const [len0, rr, n, sides, open] = A.lv[lvl], last = lvl === A.lv.length - 1, prim = H(i, id, 7) > .5 ? 1 : -1;
      (lvl === 0 ? F1 : [1, -1]).forEach((f, q) => {
        const T = lvl === 0 ? tags[q] : tag + 'ab'[q], me = id * 2 + q, main = f === prim, off = lvl === 0 ? f * open : f * open * (main ? .62 : 1.2), LL = len0 * long * (lvl === 0 ? 1 : main ? 1.1 : .84) * (1 + .08 * H1(i, me, 31)), turn = bend * .5 * len0 / total, da1 = da + off * twist + (lvl ? 5 : 3) * H1(i, me, 32) * (lvl + 1) * .6;
        const P = [p], D = [], U = []; let c = p, A1 = 0, B1 = 0; for (let j = 1; j <= n; j++) { const v = (j - .5) / n, uu = u + v * len0 / total; A1 = clamp((lean(uu) + da1 * smooth(0, .3, uu)), 2 + 3 * uu, 170) * RAD; B1 = clamp(b + off * (.5 + .62 * smooth(0, .6, v) - .2 * smooth(.6, 1, v)) + turn * 2 * v + 5 * Math.sin(v * 3 + me * 1.9), -74, 74) * RAD; const d = heading(O, S, A1, B1); c = addV(c, mulV(d, LL / n)); P.push(c); D.push(d); U.push(back(O, A1)); }
        const n2 = lvl === 0 ? n2s[q] : B(`bsk${i}_${lvl + 3}${T}`, parent[1], p), name = lvl === 0 ? `bsk${i}_2${T}` : `bsk${i}_${lvl + 3}${T}`; let tipBone = n2, tipName = name; if (lvl === 0) { tipName = `bsk${i}_3${T}`; tipBone = B(tipName, name, P[n >> 1]); }
        const kids = last ? null : 1, wj = (j) => { if (j === 0) return lvl === 0 ? [[n1, .12], [n2, .88]] : half(parent[0], n2); if (lvl === 0) { const h = n >> 1; return j < h ? [[n2, 1]] : j === h ? half(n2, tipBone) : [[tipBone, 1]]; } return [[n2, 1]]; }, rad = (j) => r1 * L3(rr[0], rr[1], j / n);
        tally('lv' + (lvl + 1), () => strand([addV(p, mulV(D[0], -(lvl ? .45 : .6) * r1 * (lvl ? A.lv[lvl - 1][1][1] : .88))), ...P.slice(1)] /* 첫 고리는 어미 가지 안에 묻는다 — 꺾인 바깥쪽이 벌어지지 않게 */, rad, sides, U[0], sides === 4 ? rA : sides === 3 ? rX : rW, (j) => (sides === 4 ? .12 + .88 * j / n : sides === 3 ? j / n : .5 * j / n), wj));
        if (kids) grow(lvl + 1, P[n], da1, b + off * .92 + turn * 2, u + len0 / total, T, [tipBone, tipName], null, me + 2);
        else { // 덩굴손 — 하나는 달팽이처럼 감기고 하나는 갈고리. 감기는 쪽은 가지마다 다르다
          const e = D[n - 1], nn = U[n - 1], sg = H(i, me, 40) > .5 ? 1 : -1, tilt = (z) => nrm(addV(nn, mulV(e, .55 * H1(i, me, z)))), r0 = rad(n) * .92, w = [[tipBone, 1]], Lt = A.twig * long;
          tally('tendril', () => { tendril(P[n], spin(e, nn, sg * .32), Lt * (.72 + .2 * H1(i, me, 41)), A.coil * (1.1 + .2 * H1(i, me, 42)), mulV(tilt(43), sg), r0, w, nn, {nS: 1, nC: 6, turns: 1.2, u0: .3}); tendril(P[n], spin(e, nn, -sg * .5), Lt * (1.05 + .3 * H1(i, me, 44)), A.coil * (.95 + .2 * H1(i, me, 45)), mulV(tilt(46), H(i, me, 47) > .35 ? -sg : sg), r0 * .9, w, nn, {nS: 2, nC: 5, turns: .8, u0: .3}); if (A.side) { const j = n - 1, d1 = D[j - 1]; tendril(P[j], spin(d1, U[j - 1], sg * .85), Lt * .95, A.coil, mulV(tilt(48), sg), rad(j) * .8, wj(j), U[j - 1], {u0: .2}); } });
        }
      });
    };
    grow(0, p2, 0, 0, 0, '', [n1, ''], null, 1);
  }
  // ── 그림 ──
  const near = (x, z) => { let d = 9; for (const q of knobs) d = Math.min(d, len(x - q[0], z - q[1]) / q[2]); return d; };
  M.paint(rT, (u, v) => { const x = (u - .5) * R * 2.12, z = (v - .5) * R * 2.12, a = Math.atan2(z, x), q = len(x, z) / rim(a), [d] = ray(a), n = fbm([x * 14 / R * .2, z * 14 / R * .2, 1], 3), g = fbm([x * 60 / R * .2, z * 60 / R * .2, 4], 2); let c = mix3(C.disc[0], C.disc[1], clamp(.2 + .9 * n)); c = mix3(c, mulV(C.disc[1], 1.1), .42 * Math.exp(-(((Math.abs(d) - HALF) / .13) ** 2)) * smooth(.15, .5, q)); c = mix3(c, mulV(C.disc[0], .74), .55 * smooth(.05, .012, Math.min(Math.abs(d), Math.abs(Math.abs(d) - TAU / 10))) * smooth(.1, .4, q) + .4 * smooth(.26, .02, q)); c = mulV(c, .92 + .18 * g); c = mix3(c, C.skin, smooth(.86, 1, q) * .5); const k = near(x, z) + .22 * (g - .5); c = mix3(c, C.halo, smooth(2.75, 2.45, k)); c = mix3(c, mulV(C.dark, .7), smooth(2.3, 2.05, k)); return mix3(c, C.knob, smooth(1.05, .9, k)); });
  M.paint(rB, (u, v) => { const x = (u - .5) * R * 2.12, z = (v - .5) * R * 2.12, a = Math.atan2(z, x), q = len(x, z) / rim(a), [d] = ray(a), n = fbm([x * 40, z * 40, 9], 3); let c = mix3(mulV(C.skin, 1.05), C.cream, .35 + .5 * n); c = mix3(c, C.knob, smooth(.03, .012, Math.abs(Math.abs(d) - .16)) * smooth(.2, .4, q) * .8); c = mix3(c, C.line, smooth(.05, .02, Math.abs(Math.abs(d) - .24)) * smooth(.25, .45, q) * .75); return mix3(c, mulV(C.line, .6), smooth(.17, .1, q)); });
  // 굵은 팔 — 짙은 바탕에 흰 혹 줄(등) · 옆은 옅은 회갈, 배에 흰 테와 검은 줄
  // 자리는 입체 혹(q 셋)과 맞추고 사이사이에 그린 혹을 더 놓는다. x = 길이(0.25) · y = 둘레
  const LA = .28, CA = TAU * A.armR, ka = []; for (let q = 0; q < 3; q++) ka.push([(.2 + .8 * (q + .7) / 3.6) * LA, (q & 1 ? 1 : -1) * .5 / TAU * CA, A.armR * .27]); for (let q = 0; q < 9; q++) { const s = q & 1 ? 1 : -1; ka.push([(.05 + q * .115) * LA, s * (.72 + .3 * H(q, 200)) / TAU * CA, A.armR * (.17 + .07 * H(q, 201))]); if (q % 3 === 1) ka.push([(.09 + q * .115) * LA, -s * .12 / TAU * CA, A.armR * .17]); }
  const kaN = A.knobs >= 1 ? ka : A.knobs >= .6 ? ka.filter((_, i) => i < 3 || i & 1) : ka.filter((_, i) => i > 2 && i % 3 === 0);
  M.paint(rA, (a, b) => { const s = Math.abs(b - .5) * 2, x = a * LA, y = (b - .5) * CA, n = fbm([a * 9, b * 5, 2], 3), g = fbm([a * 40, b * 16, 7], 2); let k = 9; for (const q of kaN) k = Math.min(k, len(x - q[0], y - q[1]) / q[2]); k += .3 * (g - .5);
    let c = mix3(mix3(C.disc[0], C.disc[1], clamp(.35 + .8 * n)), C.cream, .28 + .3 * a); const rib = .5 + .5 * Math.cos(a * TAU * 21); c = mulV(c, .88 + .12 * rib + .08 * g);
    const edge = .56 + .035 * Math.cos(a * TAU * 9) + .05 * (n - .5); c = mix3(c, C.halo, smooth(.1, .05, Math.abs(s - edge)) * .85); c = mix3(c, C.dark, smooth(.045, .02, Math.abs(s - edge - .1)) * .92); // 옆 — 흰 테와 검은 줄
    c = mix3(c, C.halo, smooth(2.6, 2.3, k)); c = mix3(c, mulV(C.dark, .75), smooth(2.15, 1.9, k)); c = mix3(c, C.knob, smooth(1.12, .95, k));
    c = mix3(c, C.skin, smooth(edge + .17, edge + .22, s)); c = mix3(c, C.knob, smooth(.05, .02, Math.abs(s - .9))); return mix3(c, C.line, smooth(.022, .008, Math.abs(s - .82)) * .7); });
  // 가는 팔 — 가로 띠. 끝으로 갈수록 크림빛이 넓어진다
  M.paint(rX, (a, b) => { const s = Math.abs(b - .5) * 2, k = .5 + .5 * Math.cos(a * TAU * 17), wide = L3(.5, .84, a), n = fbm([a * 20, b * 4, 3], 2); let c = mix3(mix3(C.dark, C.line, smooth(.1, .9, a)), C.cream, smooth(1 - wide - .12, 1 - wide + .12, k)); c = mix3(c, C.skin, smooth(.62, .8, s) * .55); c = mix3(c, C.knob, smooth(.86, .95, s) * .7); return mulV(c, .94 + .12 * n); });
  M.paint(rW, (a, b) => { const s = Math.abs(b - .5) * 2, k = .5 + .5 * Math.cos(a * TAU * 11); let c = mix3(C.cream, C.tip, a); c = mix3(c, C.line, smooth(.72, .95, k) * L3(.62, .16, a) * smooth(.7, .4, s)); return mix3(c, C.line, smooth(.62, .78, s) * .28); });
  M.paint(rK, (a, b) => mix3(C.knob, [214, 204, 186], smooth(.7, 1, len(a - .5, b - .5) * 2)));
  let xs = 0, zs = 0, ys = 9; for (let v = 0; v < M.P.length; v += 3) { xs = Math.max(xs, Math.abs(M.P[v])); ys = Math.min(ys, M.P[v + 1]); zs = Math.max(zs, Math.abs(M.P[v + 2])); }
  const r = await writeModel({key, mesh: M, wts: M.W, bones, png: await M.png(), OUT, roughness: .74, textureSize: 512, webpQuality: 86, extras: {aquaGeometry: 'part-built basket star (design/aqua3d-review/cape/basket-star-build.mjs)', source: 'proportions measured by eye from licensed photos; painted procedurally'}});
  console.log(key, M.I.length / 3, 'tris', M.P.length / 3, 'verts', bones.length, 'bones', r.bytes, 'bytes', 'scale', r.scale.toFixed(3), 'half x/z', xs.toFixed(3), zs.toFixed(3), 'low', ys.toFixed(3), JSON.stringify(count), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of args.length ? args : ['basket_star', 'juv_basket_star', 'fry_basket_star']) await star(k);
