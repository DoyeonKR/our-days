// 남방긴수염고래(Eubalaena australis) · 긴부리참돌고래(Delphinus delphis, 긴부리형) — 2026-12-31. 몸통 · 지느러미 · 뼈는 galapagos/sculpt/fishkit.mjs(고래 열한 마디 — cetaceanmotion.ts 를 그대로 탄다).
// 비율 · 무늬는 사진을 눈으로 본 것(출처 cape/southern_right_whale.json · cape/common_dolphin.json), 색은 계산으로 칠한다. 모든 자리는 어른 좌표(꼬리 끝 −1 ~ 주둥이 1, 왼쪽 z +).
// node design/aqua3d-review/cape/cape-whales-build.mjs [키…] [--out 폴더]
import {noise, fbm, clamp, smooth, mix3, L3, len, cell, tube} from '../galapagos/sculpt/deps.mjs';
import {smin, smax} from '../polar/sculpt-kit.mjs';
import {buildFish} from '../galapagos/sculpt/fishkit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : null, mul = (c, k) => c.map((v) => v * k), wob = (q, f, s = 0) => fbm([q[0] * f + s, q[1] * f, q[2] * f], 3) - .5;
/** 꺾은선 y(x) — 마디 사이를 매끄럽게 */
const pl = (pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), a = pts[i - 1], b = pts[i], s = (k) => k <= 0 || k >= pts.length - 1 ? 0 : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0]), h = b[0] - a[0], tt = t * t, ttt = tt * t; return (2 * ttt - 3 * tt + 1) * a[1] + (ttt - 2 * tt + t) * h * s(i - 1) + (3 * tt - 2 * ttt) * b[1] + (ttt - tt) * h * s(i); } return pts[pts.length - 1][1]; };
/** 옆에서 본 꺾은선까지의 [거리, 선을 따라 간 몫 0 ~ 1, 어느 쪽(+왼쪽)] */
const seg = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + len(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return (x, y) => { let b = [9, 0, 1]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], bx = c[0] - a[0], by = c[1] - a[1], t = clamp(((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by)), d = len(x - a[0] - bx * t, y - a[1] - by * t); if (d < b[0]) b = [d, (L[i] + t * (L[i + 1] - L[i])) / L[L.length - 1], Math.sign(bx * (y - a[1]) - by * (x - a[0])) || 1]; } return b; }; };

/* ── 남방긴수염고래 ── */
/** 입 금 — 주둥이 끝에서 높이 휘어 올랐다가 눈 앞에서 가파르게 떨어진다 */
const LIP = seg([[1.02, .02], [.975, .052], [.92, .079], [.85, .096], [.78, .098], [.715, .083], [.66, .048], [.618, -.005], [.585, -.066], [.562, -.128]]);
/** 굳은살 무리 [x, y, 앞뒤 반지름, 위아래 반지름, 높이] — 옆면. 아랫입술 앞의 큰 덩이 · 턱을 따라 한 줄 · 눈 위 */
const CSIDE = [[.94, -.026, .044, .056, .019], [.895, -.086, .032, .03, .016], [.838, -.118, .0185, .0175, .012], [.8, -.158, .0165, .015, .0115], [.742, -.171, .0135, .0135, .01], [.69, -.198, .0115, .0105, .0085], [.655, -.192, .0085, .0085, .007], [.545, -.028, .042, .03, .017], [.592, .012, .013, .012, .008], [.492, -.146, .015, .011, .007]];
/** 등 쪽 [x, z, 앞뒤, 좌우, 높이] — 주둥이 끝의 bonnet · 콧등을 따라 잔 덩이 · 숨구멍 둘레 */
const CTOP = [[.9, 0, .08, .054, .027], [.808, .012, .024, .018, .011], [.765, -.01, .015, .013, .009], [.722, .008, .013, .012, .008], [.645, .034, .026, .017, .011], [.645, -.034, .026, .017, .011], [.572, 0, .015, .019, .007]];
/** 이 자리의 굳은살 [덮은 몫, 높이] — 조각과 색이 같은 값을 쓴다 */
function callo(q) {
  let on = 0, h = 0; const e = .62 * (fbm([q[0] * 26, q[1] * 26, q[2] * 26 + 3], 3) - .5) * 2, [x, y] = q, z = Math.abs(q[2]);
  if (x < .47) return [0, 0];
  for (const [cx, cy, rx, ry, H] of CSIDE) { if (z < .03) continue; const m = smooth(1.12, .8, len((x - cx) / rx, (y - cy) / ry) + e); on = Math.max(on, m); h = Math.max(h, m * H); }
  if (y > .07) for (const [cx, cz, rx, rz, H] of CTOP) { const m = smooth(1.12, .8, len((x - cx) / rx, (z - Math.abs(cz)) / rz) + e * (cz ? 1 : .55)); on = Math.max(on, m); h = Math.max(h, m * H); }
  const mid = smooth(.05, .02, z) * (y > .07 ? 1 : 0); return [on, h * L3(.45 + 1.05 * noise(q[0] * 58, q[1] * 58, z * 58), .72 + .5 * noise(q[0] * 64, 3.3, z * 26 + 7), mid)];
}
const ROST = tube([[.4, .198, -.2, .224], [.5, .19, -.2, .213], [.57, .184, -.19, .192], [.63, .18, -.14, .154], [.69, .177, -.05, .115], [.76, .171, .01, .086], [.83, .16, .03, .069], [.9, .142, .035, .057], [.95, .12, .03, .045], [.98, .097, .022, .031], [1, .062, .03, .008]].map((r) => [...r, 2.1]));
const rightWhale = (g) => { const pup = g > .9, K = L3(1, .45, g); return {
  P: [[-.93, .024, -.024, .016], [-.86, .045, -.047, .028], [-.76, .08, -.09, .05], [-.62, .137, -.165, .104], [-.42, .19, -.236, .176], [-.18, .216, -.277, .222], [.06, .222, -.296, .243], [.26, .212, -.296, .245], [.42, .198, -.284, .235], [.54, .187, -.268, .222], [.66, .18, -.248, .203], [.76, .172, -.22, .177], [.85, .158, -.186, .148], [.92, .136, -.146, .114], [.965, .108, -.104, .078], [.988, .083, -.066, .045], [1, .05, -.02, .012]],
  age: {head: -.02, deep: -.15, tail: -.12, fin: -.06, eye: .5, xo: .45, fat: -.07}, rough: .47, skin: .8, tris: pup ? 2080 : 5880, headX: .47, headK: 2.3, h: .006, finDens: 330, aoK: .5, tex: 768,
  eye: {x: .522, y: -.092, r: .0145, sink: .46, bulge: .66, iris: g > .4 ? [[46, 34, 28], [84, 62, 48]] : [[62, 45, 35], [112, 84, 62]], pupil: g > .4 ? .6 : .52, lid: g > .4 ? [146, 143, 146] : [118, 113, 114], lidK: .8, lidR: 1.9},
  parts: (d, q) => { if (q[0] < .46) return d; const [dl, , s] = LIP(q[0], q[1]), sd = dl * s * -1, z = Math.abs(q[2]); // sd + : 금 위 · 뒤
    let low = d - .013 * smooth(.57, .69, q[0]) * smooth(.075, .02, dl) * smooth(0, -.012, sd) * smooth(.04, .09, z); low = smax(low, sd + .003, .016); // 아랫입술 — 두툼하게 부푼 벽
    const up = smin(ROST(q), smax(d, -sd + .003, .012), .02); // 콧등은 좁고 눈 쪽으로 가며 뺨으로 넓어진다
    const m = Math.min(low, up); return L3(d, m, smooth(.47, .56, q[0])) - .0; },
  bulge: (q) => { const c = callo(q); let b = c[1] * K; b += .016 * smooth(.07, .02, len((q[0] - .612) / 1.25, q[2])) * (q[1] > .1 ? 1 : 0); b += .006 * smooth(.055, .02, len(q[0] - .52, q[1] + .092)) * (Math.abs(q[2]) > .08 ? 1 : 0); return b; },
  groove: (q) => { const z = Math.abs(q[2]); let c = .016 * smooth(.0052, .0018, Math.abs(z - .013 - .2 * (.632 - q[0]))) * smooth(.03, .02, Math.abs(q[0] - .612)) * (q[1] > .1 ? 1 : 0); c += .0045 * smooth(.02, .0, Math.abs(q[0] - .455 + .3 * (q[1] - .1))) * (q[1] > .02 ? 1 : 0); return c; }, // 두 숨구멍 · 머리 뒤 낮은 목
  fins: [{name: 'pect', pair: true, bone: 'fin', root: [[.44, -.165], [.37, -.195], [.295, -.2]], tip: [[.315, -.335, .47], [.25, -.372, .525], [.165, -.378, .515], [.075, -.352, .455], [.03, -.31, .365], [.075, -.265, .285]], n: pup ? 9 : 12, m: pup ? 6 : 10, th: .026, taper: .95, bow: .1, bowDir: [.9, 0, .3], under: true}, {name: 'fluke', pair: true, bone: 'body', root: [[-.775, 0], [-.845, 0], [-.9, 0]], tip: [[-1, .004, .39], [-.966, .002, .31], [-.972, 0, .2], [-.972, 0, .1], [-.912, 0, .008]], n: pup ? 8 : 13, m: pup ? 6 : 11, th: .017, taper: .95, sink: .03, keep: true, bow: -.1, bowDir: [-1, 0, 0]}],
  paint: (q, n, ctx, P) => { const [x, y] = q, S = [x, y, P[2]], z = Math.abs(P[2]), w = wob(S, 4), w2 = wob(S, 13, 3); let c = mix3([58, 56, 61], [94, 91, 96], clamp(.42 + w * 1.5 + w2 * .5)); c = mix3(c, [118, 114, 116], smooth(.08, .3, w + .15 * w2) * .5); if (x > .5) c = mix3(c, [116, 110, 108], smooth(.02, .2, wob(S, 5, 14) + .4 * w2) * .5 * (1 - g));
    c = mix3(c, [132, 133, 142], g * L3(.5, .78, smooth(-.3, .5, wob(S, 6, 9) * 2))); // 새끼는 잿빛
    { const s = cell(x / .085 + w, y / .06, P[2] / .06 + w2, .9); c = mix3(c, mix3([146, 143, 143], [172, 168, 165], s[1]), smooth(.3, .14, s[2] + .3 * w2) * (s[1] > .7 ? .42 : 0) * (1 - .6 * g)); } // 벗겨지는 살갗의 옅은 얼룩
    { const k = noise(x * 9 + 3, (y + .35 * x) * 120, P[2] * 40), on = smooth(.56, .7, noise(x * 5 + 8, y * 7, P[2] * 7)); c = mix3(c, [142, 138, 138], smooth(.72, .88, k) * on * .38 * (1 - g)); } // 긁힌 자국 — 짧고 곧은 결
    { const b = fbm([x * 4.2 + 3.1, y * 3 + 1, P[2] * 5.2 + 4.4], 4) + .05 * w2, on = smooth(-.13, -.2, y) * smooth(-.5, -.34, x) * smooth(.4, .28, x), e = smooth(.505, .52, b); c = mix3(c, [226, 224, 218], on * e * L3(1, .8, g)); c = mix3(c, mul(c, .7), on * smooth(.49, .505, b) * (1 - e) * .5); } // 배의 들쭉날쭉한 흰 얼룩(좌우가 다르다)
    if (x > .46) { const [dl, , s] = LIP(x, y), sd = -dl * s, tooth = .5 + .5 * Math.sin(x * 900); if (z > .02) { c = mix3(c, mul(c, .5), smooth(.02, .005, dl) * .7); c = mix3(c, mix3([20, 17, 17], [112, 104, 88], tooth * smooth(.62, .68, x) * smooth(.97, .92, x)), smooth(.0062, .003, dl)); c = mix3(c, mul(c, 1.35), smooth(.004, .02, -sd) * smooth(.05, .025, -sd) * .35); } } // 입 금 안쪽으로 비치는 수염판
    const [on, h] = callo(q); if (on > 0) { const v = cell(x / .011, y / .011, P[2] / .011, .95), nn = noise(x * 60, y * 60, P[2] * 60), base = mix3([206, 178, 148], [240, 228, 204], nn), lice = smooth(.56, .74, fbm([x * 22, y * 22, P[2] * 22 + 5], 2)); let k = mix3(base, [206, 152, 112], lice * .55 * (1 - g)); k = mix3(k, [96, 86, 78], smooth(.26, .1, v[2]) * (v[1] > .35 ? .85 : .2)); k = mix3(k, mul(k, .72), smooth(.3, .05, v[0]) * .5); k = mix3(k, [150, 148, 149], g * .74); c = mix3(c, [96, 94, 97], smooth(0, .3, on) * .8); c = mix3(c, mul(k, .8 + 14 * h), smooth(.35, .75, on)); }
    if (y > .1) { const d = Math.abs(z - .013 - .2 * (.632 - x)); c = mix3(c, [10, 9, 11], smooth(.0062, .003, d) * smooth(.03, .022, Math.abs(x - .612))); }
    return c; },
  finPaint: (nm, u, v) => { const k = fbm([u * 5, v * 6, nm.length], 3); let c = mix3([48, 47, 52], [84, 82, 88], clamp(k * 1.5 - .25)); c = mix3(c, [132, 133, 142], g * .6); c = mix3(c, [138, 135, 136], smooth(.45, .85, noise(u * 13, v * 15, 3 + nm.length)) * .34); if (nm.startsWith('pect')) { const r = .5 + .5 * Math.cos((u - .5) * 26); c = mul(c, 1 - .16 * r * smooth(.25, .7, v)); } const e = smooth(.94, 1, v); return mix3(c, mul(c, .7), e); },
}; };

/* ── 긴부리참돌고래 ── 부리 뿌리(이마 밑 골) .785. 새끼는 부리가 짧다 — 이마가 앞으로 온다 */
const CR = .785, bk = (g) => { const c = CR + .078 * g; return {f: (x) => x < .4 ? x : x < CR ? L3(.4, c, (x - .4) / (CR - .4)) : L3(c, 1, (x - CR) / (1 - CR)), i: (x) => x < .4 ? x : x < c ? L3(.4, CR, (x - .4) / (c - .4)) : L3(CR, 1, (x - c) / (1 - c))}; };
/** 등판(어두운 안장)의 아랫선 — 등지느러미 밑에서 V 로 깊게 내려온다 */
const CAPE = pl([[-1, .3], [-.72, .078], [-.6, .07], [-.46, .042], [-.33, .002], [-.22, -.042], [-.12, -.068], [-.055, -.083], [.005, -.066], [.08, -.022], [.17, .017], [.28, .038], [.4, .042], [.51, .034], [.6, .018], [.68, .012]]);
/** 앞 판(황토)과 흰 배의 경계 */
const BELLY = pl([[-.7, -.05], [-.4, -.092], [-.1, -.098], [.1, -.09], [.3, -.076], [.45, -.062], [.6, -.05], [.7, -.046]]);
const FLIP = seg([[.9, -.036], [.78, -.046], [.68, -.062], [.56, -.082], [.44, -.104]]), EYEB = seg([[.678, -.008], [.72, .004], [.762, .012], [.79, .012]]), EYEU = seg([[.672, -.004], [.7, .02], [.735, .042], [.765, .05]]);
const commonDolphin = (g) => { const pup = g > .9, B = bk(g), rows = [[-.93, .02, -.02, .013], [-.86, .034, -.036, .02], [-.74, .058, -.067, .034], [-.58, .09, -.105, .06], [-.38, .124, -.142, .098], [-.16, .15, -.168, .132], [.06, .16, -.175, .149], [.26, .155, -.168, .149], [.42, .14, -.15, .137], [.55, .121, -.127, .118], [.64, .103, -.103, .098], [.7, .086, -.084, .08], [.742, .067, -.069, .063], [.768, .046, -.059, .05], [.785, .024, -.053, .042], [.805, .009, -.049, .037], [.86, .0, -.044, .031], [.92, -.006, -.04, .026], [.965, -.01, -.037, .021], [.988, -.014, -.035, .015], [1, -.021, -.03, .006]]; return {
  P: rows.map(([x, t, b, w]) => [B.f(x), x > .6 ? t * L3(1, x > .78 ? 1.12 : 1.06, g) : t, x > .78 ? b * L3(1, 1.1, g) : b, x > .78 ? w * L3(1, 1.18, g) : w, 2]),
  age: {head: .07, deep: .06, fin: .1, eye: .45, xo: .4, fat: .06}, rough: .3, skin: .75, tris: pup ? 1950 : 5900, headX: .52, headK: 2.7, h: .0056, finDens: 340, tex: 768,
  eye: {x: B.f(.672), y: -.012, r: .0148, sink: .5, bulge: .62, iris: [[44, 32, 26], [88, 64, 48]], pupil: .52, lid: [30, 29, 33], lidK: .92, lidR: 1.7},
  mouth: [[1, -.0245], [.93, -.0225], [.86, -.0225], [.8, -.026], [.75, -.033], [.718, -.0335], [.704, -.028]].map(([x, y]) => [B.f(x), y]), mouthW: .0048, mouthD: .006, mouthC: [24, 21, 24],
  groove: (q) => { const x = B.i(q[0]); return .0055 * smooth(.009, .001, Math.abs(x - .789 + .35 * q[1])) * (q[1] > -.012 ? 1 : 0) + .009 * smooth(.011, .004, len((x - .6) / 1.1, q[2])) * (q[1] > .05 ? 1 : 0) + (pup ? .0022 * folds(q) : 0); },
  fins: [{name: 'dorsal', root: [[.105], [-.02], [-.165]], tip: g > .9 ? [[-.14, .315], [-.165, .3], [-.15, .245], [-.17, .19]] : [[-.15, .35], [-.178, .338], [-.158, .27], [-.17, .2]], n: pup ? 7 : 11, m: pup ? 6 : 10, th: .017, taper: .95, bow: .1, bowDir: [.75, .4]}, {name: 'pect', pair: true, bone: 'fin', root: [[.462, -.098], [.41, -.116], [.355, -.118]], tip: [[.2, -.205, .3], [.182, -.202, .3], [.2, -.182, .245], [.268, -.156, .19]], n: pup ? 7 : 11, m: pup ? 6 : 9, th: .014, taper: .95, bow: .14, bowDir: [.9, 0, .3]}, {name: 'fluke', pair: true, bone: 'body', root: [[-.8, 0], [-.85, 0], [-.898, 0]], tip: [[-1, 0, .255], [-.976, 0, .19], [-.966, 0, .12], [-.952, 0, .05], [-.93, 0, .008]], n: pup ? 7 : 11, m: pup ? 6 : 9, th: .013, taper: .95, sink: .03, keep: true, bow: -.1, bowDir: [-1, 0, 0]}],
  paint: (q, n, ctx, P) => { const x = B.i(q[0]), y = q[1], z = Math.abs(P[2]), S = [x, y, P[2]], w = wob(S, 5) * .012, w2 = wob(S, 26, 3), E = .0042;
    const cape = mix3([58, 55, 62], [88, 83, 88], clamp(.45 + wob(S, 6, 2) * 1.6)), ochre = mix3([214, 176, 108], [234, 212, 162], clamp(.35 + 5 * (-.02 - y) + wob(S, 7, 6))), rear = mix3([156, 154, 158], [188, 186, 188], clamp(.5 + wob([x * .5, y * 2, P[2] * 2], 9, 5) * 1.8)), white = [240, 238, 233];
    const cl = CAPE(x) + w * smooth(.5, .1, x), top = smooth(-E, E, y - cl), rr = smooth(-.03, -.115, x + .55 * (y + .083)); // 뒤 판은 교차점 뒤
    let c = mix3(ochre, rear, rr); c = mix3(white, c, smooth(-.007, .012, y - BELLY(x) + w)); { const s = Math.abs(y - BELLY(x) - .004); c = mix3(c, [150, 146, 146], smooth(.012, .002, s) * smooth(.45, .3, x) * smooth(-.6, -.3, x) * .55); } // 가슴지느러미에서 항문으로 가는 흐린 띠
    c = mix3(c, rear, smooth(-.45, -.7, x) * smooth(-.16, -.06, y + .04)); c = mix3(c, cape, top);
    if (x < -.12) { const st = fbm([x * 5 + y * 9, y * 26, z * 26], 2); c = mix3(c, cape, smooth(-.045, .0, y - cl) * smooth(.5, .6, st) * .55); c = mix3(c, cape, smooth(-.62, -.86, x) * .82); } // 안장 뒤 가장자리의 빗살 · 꼬리자루는 다시 어둡다
    // 머리 — 이마는 잿빛, 눈 둘레 · 눈에서 부리 · 눈에서 이마로 가는 검은 줄
    if (x > .5) { c = mix3(c, [128, 124, 128], top * smooth(.64, .73, x) * smooth(.1, .06, y) * .8); const [de, te] = EYEB(x, y), [du] = EYEU(x, y), blow = Math.abs(z - .012 - .02 * smooth(.76, .62, x));
      if (z > .012) { c = mix3(c, cape, smooth(.0078, .0036, du) * .0); c = mix3(c, [30, 28, 32], smooth(L3(.0125, .0065, te), L3(.0085, .0035, te), de)); }
      c = mix3(c, [40, 38, 42], smooth(.0052, .002, blow) * smooth(.6, .63, x) * smooth(.79, .77, x) * (y > .02 ? .75 : 0)); c = mix3(c, [30, 28, 32], smooth(.0105, .005, Math.abs(x - .79 + .35 * y)) * (y > -.014 ? .92 : 0)); // 숨구멍에서 부리 뿌리로 · 부리 뿌리의 골
      c = mix3(c, [14, 13, 15], smooth(.0115, .006, len((x - .6) / 1.1, z)) * (y > .05 ? 1 : 0)); }
    if (x > .7) { const b = smooth(.79, .8, x + .35 * Math.max(0, y)), lip = smooth(-.0235 - .005, -.0235 + .004, y); c = mix3(c, mix3([224, 220, 214], [120, 116, 120], lip), b); c = mix3(c, [58, 54, 60], b * lip * smooth(.004, .016, z) * .7); c = mix3(c, [40, 37, 41], b * smooth(.94, .985, x)); c = mix3(c, [44, 41, 45], b * smooth(.0085, .003, Math.abs(y + .0235))); }
    { const [d, t] = FLIP(x, y), wd = L3(.0038, .0102, smooth(.15, 1, t)); if (z > .014 && x > .4) c = mix3(c, [42, 40, 45], smooth(wd + .003, wd - .003, d + w2 * .006)); } // 턱에서 가슴지느러미로
    if (g > 0) { c = mix3(c, mix3([134, 134, 142], [232, 226, 214], smooth(.012, -.012, y - cl)), g * .5); if (g > .9) c = mix3(c, [214, 210, 206], folds(q) * smooth(-.13, -.06, y) * (y > cl ? .3 : .38)); } // 새끼 — 옅은 빛깔과 태어날 때 접혔던 자리
    { const k = Math.abs(fbm([x * 2 + 5, y * 20 + w * 90, P[2] * 20], 2) - .5); c = mix3(c, [170, 166, 168], smooth(.007, .002, k) * smooth(.6, .7, noise(x * 4, y * 8 + 3, P[2] * 8)) * .35 * (1 - g)); } // 이빨 자국
    return c; },
  finPaint: (nm, u, v) => { const k = noise(u * 8, v * 8, 3); let c = mix3([52, 49, 56], [82, 77, 82], k * .8); if (nm === 'dorsal') c = mix3(c, [186, 182, 180], smooth(1.1, .1, len((u - .54) / .34, (v - .34) / .46) + .3 * (fbm([u * 6, v * 6, 1], 2) - .5)) * .85); if (nm === 'pect') c = mix3(c, [128, 124, 126], smooth(1, .4, len((u - .5) / .36, (v - .42) / .5)) * .45); return mix3(c, [134, 134, 142], g * .42); },
}; };
/** 갓 태어난 새끼의 접힌 자국 — 옆구리의 세로줄 여섯 */
function folds(q) { let m = 0; for (let i = 0; i < 6; i++) { const x = .3 - i * .098 + .03 * Math.sin(q[1] * 9 + i); m = Math.max(m, (.6 + .4 * Math.sin(i * 2.3)) * smooth(.017, .001, Math.abs(q[0] - x))); } return m * smooth(-.15, -.08, q[1]) * smooth(.125, .07, q[1]); }

const SPEC = {southern_right_whale: rightWhale, common_dolphin: commonDolphin}, SPINE = [.82, .52, .22, -.08, -.36, -.62, -.868];
const keys = args.length ? args : Object.keys(SPEC).flatMap((k) => [k, `juv_${k}`, `fry_${k}`]);
for (const key of keys) { const m = /^(juv|fry)_(.+)$/.exec(key), base = m ? m[2] : key, g = m ? (m[1] === 'fry' ? 1 : .5) : 0; if (!SPEC[base]) { console.log('모르는 종', key); continue; } await buildFish({key, family: base, g, spine: SPINE, ...SPEC[base](g)}, OUT ?? `design/aqua3d-review/out/${base}`); }
