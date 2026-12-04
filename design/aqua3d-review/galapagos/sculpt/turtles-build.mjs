// 갈라파고스 바다거북 3종 새 몸(2026-12-04) — 대모거북 · 붉은바다거북 · 장수거북. 예전 몸(네 방향 그림 깎기)은 옆에서 보면 상자였고 배가 자로 자른 듯 평평했으며 새끼도 어른과 같은 파일이었다.
// 등딱지(돔 · 테두리) · 배딱지 · 머리(부리) · 긴 앞지느러미발 · 노 모양 뒷발을 거리 함수로 한 몸에 조각하고, 등딱지 판 · 비늘은 자리로 칠한다. 관절 19. 움직임은 src/lib/aqua3d/seaturtlemotion.ts
// node design/aqua3d-review/galapagos/sculpt/turtles-build.mjs [키…] [--out 폴더]
import {T as _T, smin, smax, L3, len, sub, dot, nrm, roundCone, ellipsoid, surface, simplify, unwrap, paintTexture, writeModel, mix3, addV, hash, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, hitOf, aoOf, cell, paintEye, noise, fbm, clamp, smooth, profiler} from './deps.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish', mul = (c, k) => c.map((v) => v * k);
const FAM = ['hawksbill_turtle', 'loggerhead_turtle', 'leatherback_turtle'];
// 등딱지 [x, 등, 배, 반폭, 테두리 날카로움] · 머리 [x, 위, 아래, 반폭, 초타원]
const SHELL = {
  loggerhead_turtle: [[-.78, -.01, -.03, .015], [-.74, .035, -.05, .085], [-.64, .098, -.078, .19], [-.46, .165, -.1, .31], [-.22, .215, -.116, .405], [.02, .24, -.124, .452], [.22, .236, -.122, .455], [.38, .205, -.112, .405], [.5, .155, -.095, .315], [.58, .1, -.075, .21], [.63, .04, -.05, .09], [.65, -.01, -.03, .015]],
  hawksbill_turtle: [[-.82, -.01, -.025, .01], [-.77, .028, -.042, .07], [-.66, .085, -.068, .17], [-.48, .148, -.09, .285], [-.24, .198, -.106, .378], [0, .222, -.114, .42], [.2, .22, -.112, .42], [.37, .192, -.102, .372], [.49, .146, -.088, .292], [.57, .096, -.07, .2], [.62, .04, -.048, .09], [.64, -.01, -.03, .015]],
  leatherback_turtle: [[-.9, -.015, -.025, .008], [-.83, .022, -.046, .05], [-.7, .076, -.08, .135], [-.5, .142, -.112, .25], [-.26, .2, -.136, .35], [0, .236, -.15, .41], [.2, .24, -.15, .415], [.38, .214, -.138, .37], [.5, .172, -.12, .3], [.59, .12, -.095, .21], [.65, .055, -.06, .1], [.67, -.01, -.03, .015]],
};
const HEAD = {
  loggerhead_turtle: [[.5, .05, -.07, .085, 2], [.6, .066, -.076, .096, 2], [.69, .096, -.08, .112, 2.1], [.78, .12, -.084, .12, 2.2], [.86, .116, -.088, .112, 2.2], [.925, .084, -.088, .088, 2.2], [.968, .04, -.082, .058, 2.1], [.99, .002, -.072, .032, 2], [1, -.028, -.052, .01, 2]],
  hawksbill_turtle: [[.5, .045, -.062, .068, 2], [.6, .055, -.066, .074, 2], [.69, .078, -.07, .084, 2.1], [.77, .094, -.072, .088, 2.2], [.84, .09, -.076, .08, 2.2], [.9, .066, -.078, .06, 2.2], [.95, .034, -.078, .038, 2.1], [.985, .002, -.078, .021, 2], [1, -.03, -.066, .008, 2]],
  leatherback_turtle: [[.5, .06, -.08, .105, 2], [.6, .074, -.086, .112, 2], [.7, .092, -.088, .118, 2.1], [.79, .102, -.09, .116, 2.15], [.87, .09, -.09, .1, 2.15], [.93, .06, -.088, .078, 2.1], [.97, .026, -.08, .052, 2.1], [.99, .0, -.07, .03, 2], [1, -.026, -.05, .01, 2]],
};
function spec(key) {
  const fam = key.replace(/^(fry|juv)_/, ''), g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .5 : 0, lb = fam === 'leatherback_turtle', hb = fam === 'hawksbill_turtle', m = (a, b) => L3(a, b, g);
  // 새끼 — 머리 · 눈 · 지느러미발이 몸에 비해 크고 등딱지가 둥글다
  const hk = m(1, 1.36), sx = m(1, .9), SH = SHELL[fam].map((r) => [.02 + (r[0] - .02) * sx, r[1] * m(1, 1.12), r[2] * m(1, 1.1), r[3] * m(1, .98), 1.75]), HD = HEAD[fam].map((r) => [1 - (1 - r[0]) * m(1, 1.16), r[1] * hk, r[2] * hk, r[3] * hk, r[4]]);
  const S = [.4, -.03, .24], fl = (lb ? .9 : hb ? .7 : .66) * m(1, 1.14), E = [.47, -.035, .4], blade = frame(E, [-.42, -.07, .9], [.95, .05, .42]), W = toWorld(blade, [fl * .22, 0, 0]), T1 = toWorld(blade, [fl * .56, -.03, 0]), T2 = toWorld(blade, [fl, -.11, 0]), bw = (lb ? 1.18 : hb ? .95 : 1) * m(1, 1.05);
  const H = [-.5 * sx, -.045, .17], hbF = frame([-.6 * sx, -.05, .25], [-.78, -.06, .6], [.6, .04, .78]), hl = (lb ? .3 : .3) * m(1, 1.1), HT = toWorld(hbF, [hl * .5, 0, 0]), HE = toWorld(hbF, [hl, 0, 0]);
  return {key, fam, g, lb, hb, SH, HD, S, E, W, T1, T2, blade, fl, bw, H, hbF, hl, HT, HE, hk,
    bladeRows: [[-.07, .062, -.06, .04], [0, .07, -.075, .036], [.12, .076, -.092, .029], [.28, .074, -.1, .022], [.45, .06, -.1, .0165], [.62, .036, -.092, .0125], [.78, .0, -.082, .0095], [.9, -.036, -.076, .0075], [.97, -.062, -.076, .006], [1, -.082, -.088, .003]].map((r) => [r[0] * fl, r[1] * bw, r[2] * bw, r[3] * bw, 2]),
    hindRows: [[-.2, .042, -.042, .034], [0, .052, -.054, .028], [.25, .066, -.07, .021], [.55, .075, -.08, .015], [.8, .068, -.076, .011], [.95, .044, -.054, .008], [1, .012, -.022, .003]].map((r) => [r[0] * hl, r[1] * m(1, 1.05), r[2] * m(1, 1.05), r[3], 2.1]),
    eye: {x: 1 - (hb ? .165 : lb ? .16 : .155) * m(1, 1.16), y: (hb ? .038 : .046) * hk, r: (lb ? .0215 : hb ? .0235 : .0215) * m(1, 1.75)},
    col: lb ? {shell: [40, 46, 58], skin: [38, 43, 54], belly: [186, 176, 176], edge: [70, 78, 92]} : hb ? {shell: [124, 74, 34], skin: [84, 60, 42], belly: [226, 204, 150], edge: [218, 190, 138]} : {shell: mix3([132, 78, 46], [86, 62, 50], g), skin: mix3([148, 100, 62], [96, 76, 64], g), belly: mix3([226, 198, 142], [150, 128, 104], g), edge: [224, 190, 134]}};
}
/** 등판 씨앗 — 가운데 다섯 · 옆 네다섯 · 테두리 열두 쌍 */
function scutes(S) { const x0 = S.SH[0][0], x1 = S.SH[S.SH.length - 1][0], at = (t) => L3(x1, x0, t), s = []; [.11, .29, .48, .66, .83].forEach((t, i) => s.push([at(t), 0, .8, i])); (S.hb ? [.2, .39, .58, .77] : [.13, .28, .45, .63, .79]).forEach((t, i) => s.push([at(t), .6, 1, 10 + i])); const pf = profiler(S.SH.map((r) => [r[0], r[1], r[2], r[3], 2])), o = [0, 0, 0, 0]; for (let i = 0; i < 12; i++) { const t = (i + .5) / 12; s.push([at(.02 + .96 * t), 1, 1.35, 20 + i]); } return s; }
function makeSdf(S) {
  const sh = profiler(S.SH), o = [0, 0, 0, 0], x0 = S.SH[0][0], x1 = S.SH[S.SH.length - 1][0], headT = tube(S.HD), bladeT = tube(S.bladeRows), hindT = tube(S.hindRows), y0 = -.028;
  const shell = (p) => { sh(p[0], o); const up = p[1] > y0, h = Math.max(.004, up ? o[0] - y0 : y0 - o[1]), w = Math.max(.004, o[2]), e = up ? 1.95 : 2.5, dy = Math.abs(p[1] - y0) / h, dz = Math.abs(p[2]) / w, r = (dy ** e + dz ** e) ** (1 / e), gr = len(dy / h, dz / w) || 1; let d = r < 1e-6 ? -Math.min(h, w) : (r - 1) * r / gr * (r > .05 ? 1 : .05); const ex = Math.max(x0 - p[0], p[0] - x1, 0); if (ex > 0) d = len(Math.max(d, 0), ex); return d; };
  const fore = (p) => { let d = roundCone(p, S.S, S.E, .085, .058); const q = toLocal(S.blade, p); if (q[0] > -.12) { const u = clamp(q[0] / S.fl); q[1] += .11 * S.fl * u * u - .01; if (q[1] < -.04) q[1] += .004 * Math.cos(q[0] * 40); d = smin(d, bladeT(q), .04); } return d; };
  const hind = (p) => { let d = roundCone(p, S.H, S.hbF.o, .06, .04); const q = toLocal(S.hbF, p); if (q[0] > -.1) d = smin(d, hindT(q), .03); return d; };
  const head = (p) => headT(p), tail = (p) => roundCone(p, [x0 + .14, -.045, 0], [x0 - .035, -.06, 0], .034, .012);
  const ridge = (p) => { if (!S.lb || p[1] < y0) return 0; sh(p[0], o); const w = o[2]; let r = 0; for (const k of [0, .27, .55, .82]) r = Math.max(r, smooth(.034, .004, Math.abs(Math.abs(p[2]) - k * w))); return .017 * r * smooth(.05, .16, w); };
  const body = (p) => { let d = shell(p) - ridge(p); if (!S.lb) { sh(p[0], o); const z = Math.abs(p[2]); if (p[1] > y0) d -= .006 * smooth(o[2] * .82, o[2] * .96, z); if (S.hb && z > o[2] * .7 && p[0] < .1) d += .012 * smooth(.72, 1, z / o[2]) * smooth(.4, 1, (p[0] * 9.2 + 100) % 1) ; } return d; };
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = body(p); let l = head(p); l = smin(l, roundCone(p, [.42, -.02, 0], [.64, -.005, 0], .075, .085), .03);
    if (p[0] > .7) { const e = S.eye; l = smin(l, ellipsoid(p, [e.x, e.y, S.ez], [e.r, e.r, e.r * .8]), .008); l = smin(l, ellipsoid(p, [e.x - .006, e.y + e.r * 1.05, S.ez - .004], [e.r * 1.5, e.r * .42, e.r * .8]), .012); }
    if (p[2] > .1) { l = Math.min(l, fore(p)); if (p[0] < 0) l = Math.min(l, hind(p)); } l = Math.min(l, tail(p)); return smin(d, l, .018);
  };
  return Object.assign(f, {shell, body, fore, hind, head, tail, sh, y0});
}
const SPINE = ['spine_0', 'neck_1', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5'];
function skeleton(S) {
  const at = [[1 - .3 * L3(1, 1.16, S.g), 0], [.6, -.01], [.44, -.02], [.2, -.01], [-.1, -.01], [-.4, -.02], [S.SH[0][0] + .1, -.045]], B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, ps] of [['spine_1', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`], [S.S, S.E, S.W, S.T1]], ['spine_4', [`leg_${s}`, `toe_${s}`], [S.H, S.HT]]]) ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  return ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'paw_L', 'paw_R', 'blade_L', 'blade_R', 'leg_L', 'leg_R', 'toe_L', 'toe_R'].map((n) => B.find((b) => b.name === n));
}
function painter(S, f) {
  const ao = aoOf(f), hit = hitOf(f), C = S.col, eye = hit([S.eye.x, S.eye.y, .4], [0, 0, -1]), sc = scutes(S), o = [0, 0, 0, 0], g = S.g;
  const skinScales = (p, n, size, base, edge) => { const q = cell(p[0] / size + 5, p[1] / size, p[2] / size, .6); let c = mix3(edge, mul(base, .75 + .55 * q[1]), smooth(.1, .42, q[0])); return mul(c, 1 + .12 * (noise(p[0] * 90, p[1] * 90, p[2] * 90) - .5)); };
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], ds = f.shell(p), df = p[2] > .1 ? Math.min(f.fore(p), p[0] < 0 ? f.hind(p) : 9) : 9, dh = Math.min(f.head(p), roundCone(p, [.42, -.02, 0], [.64, -.005, 0], .075, .085)), dt = f.tail(p), limb = Math.min(df, dh, dt), shellK = smooth(-.004, .012, limb - ds), up = n[1], big = fbm([p[0] * 5, p[1] * 5, p[2] * 5], 3) - .5; let c;
    f.sh(p[0], o); const zr = p[2] / Math.max(.02, o[2]), top = P[1] > f.y0;
    // ── 등딱지 · 배딱지
    let a;
    if (S.lb) { let r = 0; for (const k of [0, .27, .55, .82]) r = Math.max(r, smooth(.03, .004, Math.abs(zr - k) * o[2])); const s = cell(P[0] / .05, P[1] / .05, P[2] / .05), s2 = cell(P[0] / .024 + 9, P[1] / .024, P[2] / .024); a = mul(C.shell, .85 + .5 * r + big * .5); a = mix3(a, [196, 204, 214], smooth(.22, .08, s[2]) * (s[1] > .45 ? .75 : 0)); a = mix3(a, [150, 160, 174], smooth(.24, .1, s2[2]) * (s2[1] > .6 ? .55 : 0)); if (!top) a = mix3(a, [206, 198, 196], (.35 + .5 * smooth(.45, .6, fbm([P[0] * 7, 3, P[2] * 7], 3))) * smooth(-.2, -.7, up)); }
    else if (top) {
      let b1 = 9, b2 = 9, bi = null; for (const s of sc) { const d = len((P[0] - s[0]) * 1.12, (zr - s[1]) * o[2] * s[2]); if (d < b1) { b2 = b1; b1 = d; bi = s; } else if (d < b2) b2 = d; }
      const ed = b2 - b1, ang = Math.atan2(zr - bi[1] + .001, P[0] - bi[0] + .14), rad = b1, id = hash(bi[3], P[2] > 0 ? 1 : 2, 3);
      /* 2026-12-04 [사용자: 개선점 "모두 진행해"] — 판마다 한 점으로 모이는 각도 줄무늬가 삼각형 모자이크처럼 보였다. 무늬를 앞뒤로 길게 흐르는 불꽃 결(늘인 잡음)로, 판 경계는 그대로 */
      if (S.hb) { const zz = zr * o[2], wv = .6 * fbm([P[0] * 4, zz * 4, id * 3], 2), st = fbm([P[0] * 6.5 + id * 20, zz * 21 + wv, id * 9], 3), st2 = fbm([P[0] * 13 + 4, zz * 38 + wv * 1.5, id * 3], 2); void ang; a = mix3([54, 28, 16], [176, 104, 40], smooth(.4, .6, st)); a = mix3(a, [232, 178, 84], smooth(.56, .7, st2 * .6 + st * .45) * .85); a = mix3(a, [30, 18, 12], smooth(.54, .7, 1 - st) * .5); a = mix3(a, [40, 24, 16], smooth(.011, .003, ed) * .85); a = mix3(a, [236, 190, 104], smooth(.03, .012, ed) * smooth(.008, .014, ed) * .35); }
      else { const ring = (.5 + .5 * Math.sin(ed * 300 + id * 6)) * smooth(.05, .008, ed) + .5 * smooth(.008, .05, ed), st = fbm([P[0] * 8 + id * 30, zr * o[2] * 8, id * 5], 3); a = mix3(mul(C.shell, .78), mix3(C.shell, [190, 124, 70], .5), smooth(.38, .66, st + .12 * (ring - .5))); a = mul(a, 1 + .1 * (id - .5)); a = mix3(a, [70, 44, 30], smooth(.0095, .003, ed) * .8); a = mix3(a, C.edge, smooth(.9, .99, zr) * .55); const al = fbm([P[0] * 9 + 4, P[1] * 9, P[2] * 9], 4); a = mix3(a, [96, 96, 66], smooth(.56, .72, al) * .3 * (1 - g)); }
    } else { const ln = Math.min(Math.abs(P[2]), ...[-.45, -.22, 0, .2, .38].map((x) => Math.abs(P[0] - x))); a = mix3(C.belly, mul(C.belly, .78), smooth(.4, .7, fbm([P[0] * 6, 1, P[2] * 6], 3))); a = mix3(a, mul(C.belly, .55), smooth(.007, .002, ln) * .6); a = mix3(a, C.shell, smooth(.8, .97, zr) * .5); }
    // ── 살갗
    let b; if (S.lb) { const s = cell(P[0] / .034 + 2, P[1] / .034, P[2] / .034); b = mul(C.skin, .95 + big * .5); b = mix3(b, [190, 198, 208], smooth(.22, .08, s[2]) * (s[1] > .55 ? .7 : 0) * smooth(-.5, .1, up)); if (P[1] < -.02 && dh < df) b = mix3(b, [206, 170, 172], .5 * smooth(.45, .62, fbm([P[0] * 11, P[1] * 11, P[2] * 11], 3))); b = mix3(b, [222, 150, 158], smooth(.03, .012, len(P[0] - .86, P[2], (P[1] - .1) * .5)) * .75); }
    else { const onHead = dh < df, dark = S.hb ? [52, 34, 26] : mul(C.skin, .82), sz = onHead ? (P[0] > .76 ? .044 : .03) : .034; b = skinScales(P, n, sz, dark, C.edge); if (!onHead) { b = skinScales(P, n, L3(.036, .05, clamp((p[2] - .35) * 2)), dark, C.edge); } b = mix3(b, C.belly, smooth(-.2, -.75, up) * .72); if (onHead) b = mix3(b, C.belly, smooth(.0, -.06, P[1]) * .7); }
    c = mix3(b, a, shellK); c = mul(c, ao(P, n));
    if (dh < .02 && P[0] > .72) { // 부리 · 입 · 콧구멍 · 눈
      const bk = L3(.9, .87, g), beak = smooth(bk, bk + .03, P[0]); if (!S.lb) c = mix3(c, S.hb ? [186, 154, 96] : [176, 142, 92], beak * .55); const my = (S.hb ? -.03 : -.024) * S.hk - (1 - P[0]) * .1 - .016 * smooth(.95, 1, P[0]), ml = Math.abs(P[1] - my); c = mix3(c, [40, 28, 22], smooth(.0055, .002, ml) * smooth(.76, .79, P[0]) * .92); if (S.lb) c = mix3(c, [214, 206, 206], smooth(.02, .006, Math.abs(P[1] - my - .02)) * smooth(.9, .95, P[0]) * .4);
      c = mix3(c, [20, 16, 14], smooth(.0055, .003, len(P[1] - .03 * S.hk, p[2] - .012)) * smooth(.94, .96, P[0])); c = paintEye(c, p, eye, S.eye.r, {lid: S.lb ? [26, 30, 38] : mul(C.skin, .5), lidR: 1.9, lidK: .75, rim: [16, 14, 13], iris: [[44, 34, 26], [86, 66, 46]], pupil: .5, ax: 1.12, ay: .86});
    }
    return c;
  };
}
async function build(key) {
  const S = spec(key), t0 = Date.now(), hT = tube(S.HD); { let z = .3; while (z > 0 && hT([S.eye.x, S.eye.y, z]) > 0) z -= .0005; S.ez = z - S.eye.r * .3; }
  const f = makeSdf(S), zz = Math.ceil((Math.max(S.T2[2], .5) + .1) / .0072) * .0072, raw = surface(f, .0072, [-1.02, -.26, -zz], [1.03, .34, zz]), {pos, idx, nor, err} = await simplify(raw, f, 6300, .02, .004), bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE), side = (a) => [a, a.map((n) => n.replace('_L', '_R'))];
  // 등딱지는 단단하다 — 몸통 네 마디(spine_1 ~ 4)를 하나처럼 쓰고 목 · 꼬리만 휜다
  const bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), spine = (x, p) => { const onShell = smooth(.02, -.004, f.shell(p) - Math.min(f.head(p), .5)) > .5 || x < .5; if (onShell && x < .68 && f.shell(p) < f.head(p) + .012) return [[bi.spine_2, 1]]; const w = sw(x); return x < -.5 && f.tail(p) < f.shell(p) ? [[bi.spine_5, 1]] : w; };
  const W = skinWeights({pos, idx, bones, torso: (p) => Math.min(f.shell(p), f.head(p)), spine, iters: 7, keepOf: (p) => p[0] > .8 ? .92 : .55, limbs: [{names: side(['fin_L', 'fin_L_tip', 'paw_L', 'blade_L']), d: f.fore, pts: [S.S, S.E, S.W, S.T1, S.T2], soft: [.05, .06, .09], gate: (p) => p[0] > -.6 && p[2] > .2 ? smooth(.22, .33, p[2]) : 0, w: .03}, {names: side(['leg_L', 'toe_L']), d: f.hind, pts: [S.H, S.HT, S.HE], soft: [.07], gate: (p) => p[0] < -.35 ? smooth(.12, .2, p[2]) : 0, w: .03}]});
  const mesh = unwrap(pos, nor, idx, 1024, {HX: L3(.7, .62, S.g), headK: 1.7}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), 1024);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: S.lb ? .5 : .46, textureSize: 1024, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/turtles-build.mjs)', source: 'proportions by eye; painted procedurally'}});
  console.log(key, mesh.I.length / 3, 'tris', mesh.P.length / 3, 'verts charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), r.bytes, 'bytes', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of args.length ? args : FAM.flatMap((k) => [k, 'juv_' + k, 'fry_' + k])) await build(k);
