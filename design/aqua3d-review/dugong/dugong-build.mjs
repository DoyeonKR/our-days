// 듀공(Dugong dugon, 2026-12-28) — 고래와 같은 fishkit(거리 함수로 한 덩어리를 조각). 매너티와 같은 바다소지만 몸이 다르다:
//   꼬리가 주걱이 아니라 돌고래처럼 갈라진 꼬리지느러미 · 주둥이 끝이 아래로 꺾인 넓은 판(바다풀을 뜯는다) · 콧구멍이 주둥이 위 앞 · 발톱 없는 짧은 앞지느러미발 · 매끈하고 날씬한 몸.
// 비율은 위키미디어 공용의 사진을 눈으로 보고 쟀다(픽셀은 하나도 쓰지 않았다 — SOURCES.md).
// node design/aqua3d-review/dugong/dugong-build.mjs [키…] [--out 폴더]
import {fbm, clamp, smooth, mix3, L3, len, hash} from '../galapagos/sculpt/deps.mjs';
import {smin, smax, ellipsoid, roundCone, sub, dot, nrm} from '../polar/sculpt-kit.mjs';
import {buildFish} from '../galapagos/sculpt/fishkit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
const wob = (q, f, s = 0) => fbm([q[0] * f + s, q[1] * f, q[2] * f], 3) - .5, mul = (c, k) => c.map((v) => v * k);
// 나이별 색 — 새끼 옅은 크림빛 회갈색 → 어른 짙은 회갈색
const TONE = [{back: [126, 110, 97], side: [163, 146, 129], belly: [194, 180, 163], line: [68, 55, 47]}, {back: [142, 130, 118], side: [168, 156, 143], belly: [196, 185, 172], line: [84, 74, 67]}, {back: [168, 154, 138], side: [190, 177, 161], belly: [212, 201, 187], line: [104, 92, 82]}];
const DISC = {c: [.935, -.104], n: [.36, -.933]}, plane = (q) => (q[0] - DISC.c[0]) * DISC.n[0] + (q[1] - DISC.c[1]) * DISC.n[1];
/** 목 · 겨드랑이 주름 — 옆 · 아래에서만. 앞지느러미발 뿌리를 둘러 휜다 */
const FOLD = [[.712, .8], [.682, .6], [.652, .8], [.628, .45]], folds = (q) => { let k = 0; for (const [x, a] of FOLD) k += a * smooth(.011, .0, Math.abs(q[0] - x - .16 * (q[1] + .02) - .008 * Math.sin(q[1] * 34 + x * 50) - .02 * wob(q, 6, 3))); return k * smooth(.14, .0, q[1]) * smooth(.03, .07, Math.abs(q[2])); };
/** 앞지느러미발 뿌리 위의 잔주름 — 뿌리에서 위로 부챗살처럼 짧게 */
const pit = (q) => { const dx = q[0] - .535, dy = q[1] + .05, r = len(dx, dy), a = Math.atan2(dx, dy) * 5.2 + 1.1 * wob(q, 7, 8), s = Math.abs(((a % 1) + 1) % 1 - .5); return smooth(.13, .0, s) * smooth(.06, .1, r) * smooth(.21, .11, r) * smooth(-.02, .05, dy) * smooth(.08, .12, Math.abs(q[2])); };
/** 앞지느러미발 — 몸과 한 덩어리로 조각한다. 뿌리 R 에서 끝 T 로 가는 축 · 넓은 쪽(앞뒤) · 두께 */
const R = [.538, -.07, .135], T = [.418, -.3, .285], AX = nrm(sub(T, R)), LEN = len(...sub(T, R)), CH = (() => { const c = [1, .12, .3], k = dot(c, AX); return nrm(c.map((v, i) => v - k * AX[i])); })(), TH = [AX[1] * CH[2] - AX[2] * CH[1], AX[2] * CH[0] - AX[0] * CH[2], AX[0] * CH[1] - AX[1] * CH[0]];
const local = (q) => { const p = [q[0] - R[0], q[1] - R[1], Math.abs(q[2]) - R[2]], s = dot(p, AX) / LEN, v = dot(p, CH) + .035 * (s - .3) * (s - .3), w = dot(p, TH); return [s, v, w - .02 * (s - .5) * (s - .5) + 1.4 * v * v]; };
const flipper = (q) => { const [s, v, w] = local(q), cs = (s - .56) * LEN, a = .47 * LEN, b = .077 - .014 * smooth(.5, .0, s), c = L3(.026, .0125, smooth(.15, .85, s)) * (1 + .25 * smooth(-.05, .05, v)), k = (Math.abs(cs / a) ** 2.7 + Math.abs(v / b) ** 2.7) ** (1 / 2.7), f = len(k, w / c); const blade = f < 1e-6 ? -c : (f - 1) * f / len(k / b, w / (c * c));
  return smin(blade, roundCone([q[0], q[1], Math.abs(q[2])], [.55, -.045, .12], [R[0] + AX[0] * LEN * .42, R[1] + AX[1] * LEN * .42, R[2] + AX[2] * LEN * .42], .058, .021), .05); };
/** 꼬리지느러미 — 위에서 본 반쪽 윤곽(x, z). 앞 가장자리는 꼬리자루에서 매끈하게 벌어지고, 끝은 뒤로 젖혀 뾰족하고, 뒤 가장자리는 오목하고, 가운데가 팬다 */
const FL = [[-.58, -.02], [-.62, .02], [-.68, .058], [-.74, .108], [-.8, .172], [-.86, .244], [-.92, .308], [-.975, .35], [-1.0, .356], [-1.004, .33], [-.993, .28], [-.98, .22], [-.972, .16], [-.967, .1], [-.956, .048], [-.93, .01], [-.92, -.02]];
const flukeEdge = (x, z) => { let b = 9, s = 1; for (let i = 0, j = FL.length - 1; i < FL.length; j = i++) { const [ax, az] = FL[i], [bx, bz] = FL[j], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az, t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)); b = Math.min(b, len(wx - ex * t, wz - ez * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) s = -s; } return b * s; };
const fluke = (q) => { if (q[0] > -.52) return 9; const z = Math.abs(q[2]), e = flukeEdge(q[0], z), t = .0062 + .0165 * smooth(0, .075, -e) + .011 * smooth(.12, .0, z); return smax(e, Math.abs(q[1] + .006 - .09 * z * z) - t, .01); };
/** 엄니에 긁힌 흰 줄 — 두 줄씩 나란한 짧은 줄 */
const SCARS = Array.from({length: 22}, (_, i) => { const h = (k) => hash(i, k, 5); return {x: L3(-.62, .5, h(1)), a: L3(.15, 1.9, h(2)), t: L3(-.7, .7, h(3)), l: L3(.03, .1, h(4)), g: L3(.007, .013, h(6))}; }), scar = (q) => { const A = Math.atan2(q[2], q[1] - .02); let k = 0; for (const S of SCARS) { const dx = q[0] - S.x, da = (Math.abs(A) - S.a) * .2, u = dx * Math.cos(S.t) + da * Math.sin(S.t), v = -dx * Math.sin(S.t) + da * Math.cos(S.t) + 1.2 * u * u; if (Math.abs(u) > S.l) continue; k = Math.max(k, smooth(S.l, S.l * .5, Math.abs(u)) * Math.max(smooth(.0026, .0008, Math.abs(v)), .7 * smooth(.0022, .0007, Math.abs(v - S.g)))); } return k; };
/** 콧구멍 — 주둥이 위 앞쪽에 나란한 반달 뚜껑 둘 */
const nose = (q) => { const dx = ((q[0] - .952) * .62 - (q[1] - .096) * .785) / .014, dz = (Math.abs(q[2]) - .0215) / .0125; return {d: Math.hypot(dx, dz), front: dx}; };
const spec = (g) => { const C = TONE[g === 0 ? 0 : g === 1 ? 2 : 1]; return {
  P: [[-.9, .01, -.02, .012], [-.84, .028, -.04, .022], [-.75, .058, -.074, .04], [-.64, .088, -.104, .072], [-.49, .126, -.14, .112], [-.35, .162, -.17, .15], [-.21, .194, -.19, .181], [-.08, .219, -.203, .203], [.05, .235, -.208, .216], [.2, .244, -.206, .221], [.34, .247, -.194, .215], [.48, .243, -.174, .198], [.6, .235, -.142, .174], [.68, .226, -.112, .154], [.74, .215, -.092, .14], [.8, .198, -.088, .129], [.855, .174, -.094, .12], [.9, .139, -.1, .11], [.93, .117, -.09, .09], [.95, .092, -.06, .062], [.958, .074, -.03, .03]],
  age: {head: .06, deep: .08, fin: .1, eye: .3, xo: .55, fat: .06}, rough: .62, skin: .5, tris: 7700, zMax: .37, yMin: -.38, xMin: -1.01, headX: .6, headK: 2.2, h: g === .5 ? .0062 : g ? .0059 : .006 /* 이 간격이라야 줄일 때 접힌 삼각형이 안 생긴다(면 방향으로 잰다) */, aoK: .55,
  eye: {x: .806, y: .112, r: .0112, sink: .9, bulge: .36, ax: 1.12, ay: .56, iris: [[34, 26, 22], [54, 42, 35]], pupil: .62, lid: mul(C.side, .74), lidK: .62, lidR: 2.2},
  mouth: [[.876, -.13], [.862, -.104], [.838, -.08], [.806, -.066], [.776, -.062]], mouthD: .006, mouthW: .0052, mouthC: mul(C.line, .7),
  parts: (d, q) => { const p = [q[0], q[1], Math.abs(q[2])];
    d = smin(d, ellipsoid(p, [.914, -.012, .012], [.083, .108, .092]), .04); // 주둥이 판 — 아래 가장자리가 옆으로 벌어진다
    d = smin(d, ellipsoid(p, [.812, -.098, 0], [.056, .034, .062]), .024); // 작은 아래턱 — 판 뒤에 따로 매달린다
    d = smin(d, ellipsoid(p, [.752, .005, .092], [.09, .07, .042]), .07); // 뺨
    d = smax(d, plane(q) - .008 * smooth(.09, .0, Math.abs(q[2])), .05); // 바닥을 보는 면 — 가장자리는 둥글다
    if (q[0] < -.5) d = smin(d, fluke(q), .05); // 꼬리지느러미 — 꼬리자루에서 살로 이어진다
    return smin(d, flipper(q), .055); }, // 앞지느러미발 — 겨드랑이까지 살로 이어진다
  limb: {root: R, tip: R.map((v, i) => v + AX[i] * LEN * .5), w: (q) => { const [t] = local(q), m = smooth(.03, .004, flipper(q)); return [smooth(.1, .4, t) * m, smooth(.42, .85, t)]; }},
  bulge: (q) => .012 * smooth(.035, .0, Math.abs(q[2])) * smooth(-.92, -.7, q[0]) * smooth(-.18, -.45, q[0]) + .006 * wob(q, 4, 5) * smooth(.6, .3, q[0]) * smooth(-.85, -.5, q[0]) + .004 * smooth(.2, .7, 1 - nose(q).d / 1.4) * (q[1] > 0 ? 1 : 0),
  groove: (q) => { let d = .0036 * clamp(folds(q)) + .0011 * pit(q); if (q[1] > -.02 && q[0] > .9) { const b = nose(q); d += .0062 * smooth(1.12, .86, b.d) * smooth(.52, .8, b.d) * smooth(.75, -.1, b.front); }  return d; },
  fins: [],
  paint: (q) => { const [x, y, z] = q, w = wob(q, 4) * .1; let c = mix3(C.belly, C.side, smooth(-.17, -.02, y + w)); c = mix3(c, C.back, smooth(.05, .2, y + w) * .85);
    const cloud = fbm([x * 6 + 3, y * 8, z * 8], 3), fine = fbm([x * 21, y * 25, z * 25 + 4], 3); c = mul(c, (.92 + .17 * cloud)); c = mix3(c, mul(C.back, .84), smooth(.38, .86, fine) * L3(.42, .2, g) * smooth(-.06, .12, y)); // 등의 갈색 얼룩
    c = mix3(c, C.belly, smooth(.42, .8, fbm([x * 9 + 7, y * 6, z * 6], 3)) * .3);
    c = mix3(c, C.line, clamp(folds(q)) * .3 + pit(q) * .14);
    { const A = Math.atan2(z, y - .02), u = x * 60 + 2.2 * wob(q, 9, 1), v = A * 14 + 2.2 * wob(q, 9, 6), cx = Math.floor(u), cy = Math.floor(v), h1 = hash(cx, cy, 2), h2 = hash(cx, cy, 7), h3 = hash(cx, cy, 11); c = mix3(c, C.line, smooth(.13, .04, len(u - cx - .2 - .6 * h1, v - cy - .2 - .6 * h2)) * (h3 > .5 ? .34 * h3 : 0)); } // 털구멍 — 흩어진 작은 점
    const fl = flipper(q), ft = smooth(.03, .004, fl) * smooth(.15, .45, local(q)[0]); if (ft > 0) { const m = fbm([x * 13, y * 13, z * 13 + 8], 3); c = mix3(c, mul(mix3(C.side, C.back, .42), .92 + .18 * m), ft * .85); c = mix3(c, mul(C.belly, 1.0), ft * smooth(.88, 1.02, local(q)[0]) * .35); }
    if (g < 1) c = mix3(c, mul(C.belly, 1.14), scar(q) * (g ? .3 : .62)); // 긁힌 줄 — 새끼는 없다
    if (x < -.58) { const e = flukeEdge(x, Math.abs(z)), on = smooth(.0, .05, Math.abs(z) - .02) * smooth(-.6, -.72, x), m = fbm([x * 9, z * 9, 5], 3); c = mix3(c, mul(mix3(C.side, C.back, .6), .9 + .22 * m), on * .85); c = mix3(c, C.belly, on * smooth(-.012, -.001, e) * .4); } // 꼬리지느러미 — 조금 짙고 가장자리는 옅다
    const pl = plane(q); if (x > .85 && y < .02) { c = mix3(c, mix3(C.belly, [198, 172, 156], .4), smooth(-.045, -.004, pl) * .55); const u = q[2] * 150, v = (x + y) * 110, a = Math.floor(u), b = Math.floor(v); c = mix3(c, C.line, smooth(-.06, -.01, pl) * smooth(.24, .08, len(u - a - .2 - .6 * hash(a, b, 3), v - b - .2 - .6 * hash(a, b, 4))) * .5); } // 주둥이 판 — 살빛 · 짧은 수염 자리
    if (y > -.02 && x > .9) { const b = nose(q); c = mix3(c, mul(C.line, .75), smooth(1.16, .94, b.d) * smooth(.58, .86, b.d) * smooth(.75, -.2, b.front) * .85); c = mix3(c, mul(C.side, 1.08), smooth(.75, .4, b.d) * .5); }
    c = mix3(c, mul(C.line, .55), smooth(.0065, .002, len(x - .69, y - .122)) * .85); // 귓구멍
    { const e = len((x - .806) / 1.7, y - .1105), up = smooth(-.003, .008, y - .112), k = .011 + .002 * wob(q, 24, 4); c = mix3(c, C.line, smooth(.003, .0006, Math.abs(e - k)) * (up * .5 + (1 - up) * .16)); } // 눈꺼풀 주름
    return c; },}; };
for (const key of args.length ? args : ['dugong', 'juv_dugong', 'fry_dugong']) { const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .5 : 0; await buildFish({spine: [.8, .5, .2, -.1, -.38, -.62, -.84], ...spec(g), key, family: 'dugong', g}, OUT); }
