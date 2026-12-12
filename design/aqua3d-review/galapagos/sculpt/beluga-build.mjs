// 벨루가 새 몸(2026-12-13) [사용자: "벨루가 모델링도 업그레이드 해줘"] — 다른 고래와 같은 fishkit(거리 함수로 한 덩어리를 조각).
// 옛 몸(polar/beluga-build)은 주둥이를 따로 붙인 판이라 입 둘레에 톱니 이음매가 보였고, 이마 앞에 계단이 졌고, 눈이 마름모였다.
// 지킨 것(11-26 에 사용자와 맞춘 얼굴): 앞으로 부푼 큰 이마 · 넓고 뭉툭한 한 덩어리 주둥이 · 눈 밑을 지나는 낮은 입선 · 이마는 매끈하게(구멍 · 고리 없음) · 큰 둥근 노 지느러미.
// 더한 것: 이마와 윗입술이 살로 이어진 골 · 둥근 눈과 눈꺼풀 · 접히는 목 · 옆구리 지방 주름 · 낮은 등 능선 · 초승달 숨구멍 · 뒤가 볼록한 꼬리지느러미 · 긁힌 자국.
// node design/aqua3d-review/galapagos/sculpt/beluga-build.mjs [키…] [--out 폴더]
import {fbm, noise, clamp, smooth, mix3, L3, len} from './deps.mjs';
import {smin, ellipsoid} from '../../polar/sculpt-kit.mjs';
import {buildFish} from './fishkit.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
const wob = (q, f, s = 0) => fbm([q[0] * f + s, q[1] * f, q[2] * f], 3) - .5, mul = (c, k) => c.map((v) => v * k);
// 나이별 색 — 새끼 짙은 청회색 → 어린 옅은 회색 → 어른 흰색
const TONE = [{back: [226, 229, 230], side: [240, 241, 239], belly: [246, 246, 243], line: [150, 152, 156]}, {back: [158, 166, 176], side: [184, 191, 199], belly: [208, 213, 218], line: [104, 110, 120]}, {back: [94, 101, 114], side: [116, 123, 136], belly: [146, 152, 163], line: [58, 62, 72]}];
// 목 주름 — 배 쪽에서 앞으로 기운 고랑 셋(고개를 돌리면 접힌다)
const NECK = [[.575, 1], [.53, .75], [.488, .45]], neck = (q) => { let k = 0; for (const [x, a] of NECK) k += a * smooth(.014, .0, Math.abs(q[0] - x + .1 * q[1] - .012 * Math.sin(q[1] * 22 + x * 40))); return k * smooth(.16, .02, q[1]); };
// 옆구리 지방 주름 — 길게 흐르는 얕은 골
const fold = (q) => { const a = Math.atan2(Math.abs(q[2]), -q[1]), u = a * 3.1 + .5 * Math.sin(q[0] * 5 + 1) + wob(q, 3, 2) * 1.2; return smooth(.22, .0, Math.abs(u - Math.round(u))) * smooth(.5, .9, a) * smooth(2.1, 1.7, a) * smooth(-.6, -.35, q[0]) * smooth(.42, .2, q[0]); };
const blow = (q) => { const dx = (q[0] - .618) / .017, dz = q[2] / .03; return {d: Math.hypot(dx, dz), front: dx}; };
const spec = (g) => { const C = TONE[g === 0 ? 0 : g === 1 ? 2 : 1]; return {
  P: [[-.93, .024, -.024, .015], [-.86, .046, -.047, .027], [-.72, .092, -.1, .058], [-.5, .156, -.176, .118], [-.25, .2, -.232, .178], [0, .216, -.252, .212], [.2, .206, -.247, .214], [.37, .178, -.22, .192], [.5, .15, -.188, .16], [.6, .132, -.168, .143], [.7, .118, -.16, .139], [.79, .088, -.153, .13], [.86, .045, -.15, .118], [.915, .012, -.146, .106], [.955, -.006, -.138, .092], [.982, -.022, -.124, .072], [.996, -.044, -.106, .044], [1, -.066, -.086, .014]],
  age: {head: .05, deep: .1, fin: .12, eye: .5, xo: .45, fat: .1}, rough: .36, skin: .24, tris: 5000, zMax: .22, headX: .44, h: .006, aoK: .5,
  eye: {x: .672, y: -.03, r: .0128, sink: .6, bulge: .6, iris: [[40, 32, 30], [62, 50, 46]], pupil: .55, lid: mul(C.side, .7), lidK: .55, lidR: 2.1},
  mouth: [[1, -.073], [.94, -.084], [.86, -.088], [.78, -.087], [.71, -.083], [.665, -.074]], mouthD: .0065, mouthW: .0058, mouthC: mul(C.line, .72),
  // 이마(멜론) — 크고 말랑한 공이 머리 위를 덮고 앞으로 부푼다. 살짝만 섞어 윗입술과의 사이에 골이 남는다
  parts: (d, q) => { const p = [q[0], q[1], Math.abs(q[2])], k = L3(.085, .026, smooth(.74, .9, p[0]) * smooth(.12, .02, p[1])); d = smin(d, ellipsoid(p, [.822, .05, 0], [.162, .122, .124]), k);
    d = smin(d, ellipsoid(p, [.925, -.122, 0], [.06, .026, .078]), .03); return smin(d, ellipsoid(p, [.715, -.085, .09], [.13, .05, .045]), .07); }, // 턱 끝 · 뺨
  bulge: (q) => .009 * smooth(.06, .0, Math.abs(q[2])) * (q[1] > .1 ? 1 : 0) * smooth(-.62, -.4, q[0]) * smooth(.16, -.02, q[0]) + .007 * wob(q, 4, 5) * smooth(.45, .2, q[0]) * smooth(-.8, -.5, q[0]),
  groove: (q) => { let d = .0062 * neck(q) + L3(.0022, .0008, g) * fold(q); if (q[1] > .08) { const b = blow(q); d += .007 * smooth(1.05, .8, b.d) * smooth(.45, .75, b.d) * smooth(.3, -.3, b.front); } return d; },
  fins: [{name: 'pect', pair: true, bone: 'fin', root: [[.45, -.13], [.37, -.16], [.29, -.162]], tip: [[.375, -.255, .315], [.32, -.275, .385], [.25, -.28, .412], [.185, -.27, .39], [.145, -.245, .33], [.18, -.2, .235]], n: 13, m: 9, th: .024, taper: .62, bow: .11, bowDir: [.75, .35, .2]},
    {name: 'fluke', pair: true, bone: 'body', root: [[-.79, 0], [-.85, 0], [-.905, 0]], tip: [[-.945, .012, .335], [-.975, .012, .325], [-1.008, .008, .255], [-1.012, 0, .165], [-.988, 0, .075], [-.945, 0, .006]], n: 13, m: 9, th: .018, sink: .03, keep: true, bow: -.13, bowDir: [-1, 0, 0]}],
  paint: (q, n) => { const [x, y, z] = q, w = wob(q, 4) * .08; let c = mix3(C.belly, C.side, smooth(-.17, -.02, y + w)); c = mix3(c, C.back, smooth(.03, .17, y + w) * .85);
    const cloud = fbm([x * 5 + 3, y * 7, z * 7], 3); c = mul(c, .985 + .05 * (cloud - .5)); c = mix3(c, mul(C.back, .9), smooth(.6, .78, fbm([x * 11, y * 13, z * 13 + 4], 3)) * L3(.12, .3, g)); // 옅은 얼룩
    c = mix3(c, C.line, clamp(neck(q)) * .2 + fold(q) * .05);
    c = mix3(c, mix3(C.side, [214, 196, 190], .4), smooth(.035, .0, Math.abs(y + .098)) * smooth(.74, .9, x) * .35 * (1 - g)); // 입가의 살빛
    if (!g) { const s1 = Math.abs(wob([x * .35, y * 2.6, z * 2.6], 9, 9)), s2 = Math.abs(wob([x * 1.6 + y, y * 1.1 - x * .8, z * 2], 8, 3)), on = smooth(.52, .62, noise(x * 3 + 5, y * 4, z * 4)); c = mix3(c, [196, 199, 203], (smooth(.006, .0015, s1) + smooth(.006, .0015, s2) * .7) * on * .6 * smooth(.6, .45, x)); } // 긁힌 자국 — 얼굴은 비운다
    if (y > .08) { const b = blow(q); c = mix3(c, mul(C.line, .5), smooth(1.05, .88, b.d) * smooth(.55, .78, b.d) * smooth(.2, -.2, b.front)); }
    c = mix3(c, mul(C.line, .6), smooth(.006, .002, len(x - .628, y + .034)) * .8); // 귓구멍
    return c; },
  finPaint: (nm, u, v) => mix3(mix3(C.side, C.back, .35), mul(C.back, .86), smooth(.72, 1, v) * .6 + noise(u * 7, v * 7, 3) * .12)}; };
for (const key of args.length ? args : ['beluga', 'juv_beluga', 'fry_beluga']) { const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .5 : 0; await buildFish({spine: [.82, .5, .2, -.1, -.38, -.63, -.868], ...spec(g), key, family: 'beluga', g}, OUT); }
