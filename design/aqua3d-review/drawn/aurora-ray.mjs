// 오로라 가오리 — 직접 그린 그림(2026-12-29). 카드(512px, 비스듬히 내려다본 한 장)에서 윤곽 · 색 자리만 재고, 두 빛띠 · 별점 · 날개 결 · 가장자리는 새로 그린다.
// 좌표: x 머리 앞(+1) → 원반 뒤끝(약 -.03), z 가운데(0) → 날개 끝(±HW). 그림(sheet)과 3D 살갗(rays-build.mjs)이 같은 함수를 쓴다.
import {curve} from '../galapagos/sculpt/meshkit.mjs';
import {readCard, tps, through, clamp, smooth, mix3, L3, noise, fbm, hash, mul, add} from './kit.mjs';
export const HW = .88;
// [폭 v, 앞날 x, 뒷날 x] — 카드 두 날개를 줄마다 재서(위 · 아래 평균) 좌우가 같게
export const OUT = [[0, .93, -.03], [.03, .934, -.03], [.052, .948, -.03], [.07, .972, -.03], [.086, .991, -.03], [.102, 1, -.03], [.118, .998, -.03], [.134, .981, -.03], [.15, .945, -.031], [.166, .902, -.032], [.184, .858, -.034], [.205, .82, -.036], [.25, .768, -.035], [.3, .728, -.022], [.35, .702, 0], [.4, .675, .022], [.45, .645, .035], [.5, .61, .04], [.55, .571, .039], [.6, .528, .035], [.65, .48, .028], [.7, .431, .02], [.75, .378, .007], [.8, .32, -.012], [.85, .26, -.036], [.9, .183, -.068], [.94, .094, -.104], [.97, -.002, -.142], [.988, -.092, -.176], [1, -.206, -.214]];
export const LE = curve(OUT, 1), TE = curve(OUT, 2);
// ── 카드 아래쪽 날개를 펴서 색 밑그림으로(흐린 것 하나) ──
const K = 409 / 1400, card = await readCard(new URL('../../../public/aqua/fish/aurora_ray.webp', import.meta.url).pathname.replaceAll('%20', ' '), 1.2);
const low = [[.2, .785, -.046], [.25, .764, -.04], [.3, .741, -.022], [.35, .716, .001], [.4, .686, .02], [.45, .65, .024], [.5, .608, .02], [.55, .558, .01], [.6, .504, 0], [.65, .445, -.012], [.7, .386, -.023], [.75, .324, -.039], [.8, .259, -.058], [.85, .193, -.084], [.9, .12, -.117], [.95, .032, -.167], [1, -.101, -.245]];
const A = [], C = [], pt = (x, v, X, Y) => { A.push([x, v * HW]); C.push([X, Y]); };
for (const [v, a, b] of low) { const y = 605 + v * 624; pt(LE(v), v, 706 + a * 694, y); pt(TE(v), v, 706 + b * 694, y); pt((LE(v) + TE(v)) / 2, v, 706 + (a + b) / 2 * 694, y); }
for (const [x, X, Y] of [[.905, 1332, 622], [.72, 1210, 575], [.5, 1055, 556], [.28, 905, 578], [.1, 785, 592], [-.03, 700, 594]]) pt(x, 0, X, Y);
pt(1, .108, 1390, 688); pt(.86, .12, 1303, 655);
const warp = tps(A, C, 1e-4);
const under0 = (x, z) => { const [X, Y] = warp(x, Math.abs(z)); return card.at(52 + X * K, 75 + Y * K); };
/** 바탕색 — 윤곽 안쪽으로 조금 당겨 읽는다(가장자리 바탕이 안 섞이게) */
const base = (x, z) => { const a = Math.min(Math.abs(z), HW * .985), v = a / HW, l = LE(v), t = TE(v), m = Math.min(.018, (l - t) * .3), c = under0(clamp(x, t + m, l - m), a); return [c[0], c[1], c[2]]; };
// ── 빛띠 — 두 날개의 띠 자리를 평균 낸 길 ──
const G = through([[.58, .13], [.47, .175], [.385, .265], [.325, .37], [.285, .475], [.215, .575], [.11, .665], [.0, .745]].map(([x, v]) => [x, v * HW]));
const G2 = through([[.385, .265], [.27, .315], [.17, .39], [.09, .47]].map(([x, v]) => [x, v * HW]), 14);
const P = through([[.63, .165], [.525, .215], [.46, .315], [.42, .42], [.345, .52], [.287, .605], [.268, .69], [.235, .78], [.165, .87], [.03, .945], [-.13, .985]].map(([x, v]) => [x, v * HW]));
const P2 = through([[.345, .52], [.24, .47], [.14, .43]].map(([x, v]) => [x, v * HW]), 14);
const near = (L, x, z) => { let d = 9, t = 0; for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], ux = bx - ax, uz = bz - az, k = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz + 1e-9)), e = Math.hypot(x - ax - ux * k, z - az - uz * k); if (e < d) { d = e; t = (i + k) / (L.length - 1); } } return [d, t]; };
const box = (L, m) => { const b = [9, -9, 9, -9]; for (const [x, z] of L) { b[0] = Math.min(b[0], x - m); b[1] = Math.max(b[1], x + m); b[2] = Math.min(b[2], z - m); b[3] = Math.max(b[3], z + m); } return b; };
const BANDS = [[G, [72, 236, 158], [206, 255, 226], 1], [P, [226, 92, 236], [255, 214, 250], 1], [G2, [70, 214, 190], [190, 250, 236], .42], [P2, [240, 120, 190], [255, 214, 230], .38]].map((b) => [...b, box(b[0], .16)]);
const screen = (c, d, k) => c.map((v, i) => 255 - (255 - v) * (1 - d[i] / 255 * clamp(k)));
function glow(c, x, z, seed, k = 1) {
  for (const [L, col, core, w, b] of BANDS) { if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue; const wob = .007 * (fbm([x * 13, z * 13, seed], 3) - .5) * 2, [d0, t] = near(L, x + wob, z - wob), ends = smooth(0, .13, t) * smooth(1, .72, t), wid = (.75 + .6 * noise(t * 14, seed, 3)) * w, hue = L === P ? mix3(col, [255, 138, 176], smooth(.5, .62, t) * smooth(.86, .68, t)) : col;
    c = screen(c, hue, .3 * k * w * ends * Math.exp(-((d0 / .062) ** 2))); c = screen(c, hue, .62 * k * ends * Math.min(1, w * 1.3) * Math.exp(-((d0 / (.017 * wid)) ** 2))); c = screen(c, core, .92 * k * ends * w * Math.exp(-((d0 / (.0056 * wid)) ** 2))); }
  return c;
}
// ── 별점 — 칸마다 하나, 크기 셋 ──
const STAR = [[196, 255, 232], [255, 255, 255], [214, 190, 255], [255, 214, 196], [150, 230, 255]];
function stars(c, x, z, dens) {
  for (const [s, r0, keep, amp] of [[.0095, .00125, .55, .6], [.017, .0019, .34, .8], [.05, .0031, .2, .95]]) { const gx = Math.floor(x / s), gz = Math.floor(z / s); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = gx + i, b = gz + j, h = hash(a, b, s * 1e4 | 0), h2 = hash(b, a, 7 + s * 1e4 | 0), h3 = hash(a + 31, b - 17, 3); if (h > keep * dens) continue; const cx = (a + .15 + .7 * h2) * s, cz = (b + .15 + .7 * h3) * s, r = r0 * (.6 + .8 * hash(a, b, 91)), d = Math.hypot(x - cx, z - cz); if (d > r * 3) continue; c = screen(c, STAR[(h2 * 97 | 0) % 5], amp * (Math.exp(-((d / r) ** 2)) + .22 * Math.exp(-((d / (r * 2.1)) ** 2)))); } }
  return c;
}
/** 몸통 반폭 — 목에서 좁고 어깨에서 넓고 꼬리로 가늘다 */
const LIP = [84, 100, 122]; // 위 · 아래 살갗이 주둥이 앞에서 만나는 색
export const bodyW = (x) => .05 + .12 * smooth(-.12, .42, x) - .035 * smooth(.5, .82, x);
const wingOf = (x, a) => smooth(bodyW(x) * .72, bodyW(x) * 1.35, a);
/** 위 */
export function top(x, z) {
  const a = Math.abs(z), v = a / HW, l = LE(v), t = TE(v), u = clamp((l - x) / Math.max(1e-3, l - t)); let c = base(x, a);
  // 카드의 흐린 띠 자국은 눌러 두고(새 띠를 얹는다) 몸은 남청으로 깊게
  c = mix3(c, [38, 56, 78], .6 * smooth(.76, .86, x)); const wing = wingOf(x, a), th = Math.atan2(a + .25, 1.1 - x), R = Math.hypot(a + .25, 1.1 - x), hi = Math.max(...c), k = hi > 150 ? L3(1, 150 / hi, .6 * smooth(.95, .6, u)) : 1; c = mul(c, k);
  c = c.map((q, i) => L3(q, [30, 46, 66][i], .38 * (1 - smooth(.55, .95, u) * wing)));
  const fib = fbm([th * 95, R * 3.2, 5], 4) - .5, fib2 = noise(th * 260, R * 9, 11) - .5, mot = fbm([x * 16, z * 16, 21], 4) - .5; c = mul(c, 1 + wing * (.62 * fib + .22 * fib2) + (1 - wing) * .5 * mot + .14 * mot);
  c = add(c, [[-14, 10, 18], [16, -8, 20]][fbm([th * 9, R * 2.4, 8], 3) > .5 ? 0 : 1], wing * .8 * Math.abs(fbm([th * 9, R * 2.4, 8], 3) - .5) * 4); // 보는 자리마다 다른 진줏빛
  // 뒷날 — 비치는 얇은 막: 연보라 회색, 분홍 테
  const thin = smooth(.74, 1, u) * smooth(.12, .26, v); c = mix3(c, mul([176, 176, 202], 1 + .5 * fib), thin * .62); c = mix3(c, [222, 158, 196], smooth(.965, .99, u) * smooth(.12, .2, v) * .7);
  // 몸 — 등줄기 밝은 선, 어깨 테두리 선
  const bw = bodyW(x); c = mix3(c, [150, 176, 186], (1 - wing) * .5 * smooth(.016, .003, a + .004 * fib) * smooth(-.02, .1, x) * smooth(.86, .66, x)); const eb = Math.abs(a - bw + .006 * (fbm([x * 9, 3, 3], 2) - .5)); c = mix3(c, [168, 186, 200], .42 * smooth(.011, .002, eb) * smooth(.02, .16, x) * smooth(.74, .56, x)); c = mul(c, 1 - .3 * smooth(.045, .0, Math.max(0, a - bw)) * (a > bw ? 1 : 0) * smooth(0, .2, x) * smooth(.78, .6, x));
  c = glow(c, x, a, 3); c = stars(c, x, a + (z < 0 ? 7.3 : 0), smooth(.006, .035, l - x + (1 - smooth(.8, .88, x))) * L3(.95, L3(.5, .12, smooth(.55, .9, u)), wing) + .35 * smooth(.3, .05, u) * wing);
  // 주둥이 두 갈래 — 뿔빛 끝
  const lip = smooth(.05, .008, l - x) * smooth(.86, .93, x) + .2 * smooth(.9, .98, x); c = mix3(c, mul(LIP, 1 + .16 * mot), clamp(lip) * .8);
  // 앞날 — 금빛 가는 테와 짙은 안쪽 선
  const e = (l - x); c = mix3(c, [22, 26, 40], smooth(.02, .009, e) * smooth(.003, .006, e) * .22 * wing); c = mix3(c, [196, 164, 150], smooth(.006, .002, e) * .75 * wing); return c;
}
/** 아래 — 진주빛 연보라, 날개 끝은 옅은 분홍 테. 빛띠가 살 너머로 희미하게 비친다 */
export function under(x, z) {
  const a = Math.abs(z), v = a / HW, l = LE(v), t = TE(v), u = clamp((l - x) / Math.max(1e-3, l - t)), wing = wingOf(x, a) * .999, th = Math.atan2(a + .25, 1.1 - x), R = Math.hypot(a + .25, 1.1 - x), fib = fbm([th * 80, R * 3, 15], 4) - .5, mot = fbm([x * 7, z * 7, 31], 4) - .5;
  let c = mix3([238, 236, 242], [206, 198, 226], wing * .7); c = add(c, [-18, 14, 6], wing * clamp(2.2 * (fbm([th * 6, R * 3, 2], 3) - .5), 0, 1)); c = add(c, [16, -8, 4], wing * clamp(2.2 * (.5 - fbm([th * 6, R * 3, 2], 3)), 0, 1)); c = mul(c, 1 + .2 * wing * fib + .1 * mot);
  c = mix3(c, [128, 116, 164], .75 * smooth(.86, 1, Math.max(v, .1 + u * .9)) * wing); c = mix3(c, [150, 138, 178], .7 * smooth(.09, .0, u) * wing); c = mix3(c, [228, 168, 200], .7 * smooth(.95, .985, u) * smooth(.12, .22, v));
  for (const [L, col, , w, b] of BANDS) { if (w < .5 || x < b[0] || x > b[1] || a < b[2] || a > b[3]) continue; const [d, s] = near(L, x, a); c = mix3(c, col, .2 * smooth(0, .12, s) * smooth(1, .7, s) * Math.exp(-((d / .045) ** 2))); }
  // 턱 — 앞테는 위쪽 살갗과 같은 색에서 시작해 배 쪽으로 밝아진다. 입은 거의 곧은 가로줄(끝이 조금 앞으로), 앞에 콧구멍 둘
  const head = smooth(.78, .86, x), e = l - x; c = mix3(c, mul(LIP, 1 + .2 * mot), head * smooth(.1, .006, e + .05 * mot) * .97);
  const mw = .082, mx = .838 + .9 * a * a, m = Math.abs(x - mx); c = mix3(c, mul(c, .8), smooth(.022, .004, m) * smooth(mw * 1.25, mw * .8, a) * .7); c = mix3(c, [104, 78, 98], smooth(.0065, .0025, m) * smooth(mw * 1.05, mw * .88, a) * .9);
  c = mix3(c, [112, 92, 110], smooth(.012, .006, Math.hypot(x - .884, (a - .058) * .8)) * .8); return c;
}
/** 꼬리 — 길이 a(밑동 0 → 끝 1), 둘레 b(위 0 · 아래 .5) */
export const tail = (a, b) => { const n = noise(a * 60, b * 8, 3), s = fbm([a * 22, b * 5, 4], 3) - .5; let c = mix3([44, 62, 74], [96, 92, 150], smooth(.15, .75, a)); c = mix3(c, [186, 120, 196], smooth(.66, .95, a) * .75); c = mix3(c, [120, 214, 214], .35 * smooth(.1, .32, s) * smooth(.3, .8, a)); c = mix3(c, [208, 202, 220], smooth(.25, 0, Math.abs(b - .5)) * smooth(.45, .08, a) * .7); c = stars(c, a * 1.0, b * .12, .6 * smooth(.12, 0, Math.min(b, 1 - b) - .22)); return mul(c, .86 + .28 * n); };
export const fin = (a, b) => { const r = .5 + .5 * Math.sin(a * 30 + 3 * noise(a * 4, b * 4, 2)); return mul(mix3(mix3([40, 60, 80], [92, 146, 172], smooth(.1, .8, b)), [156, 132, 190], smooth(.7, 1, b) * .7), .9 + .16 * r); };
// ── 몸 값(rays-build.mjs 가 읽는다) — 두께는 얼룩매가오리에서 잰 비율(원반 길이의 12%)을 이 원반 길이에 맞춘 것 ──
const THK = [[0, .128], [.05, .127], [.1, .119], [.15, .1], [.2, .081], [.25, .068], [.32, .056], [.4, .046], [.5, .036], [.6, .028], [.7, .021], [.8, .015], [.9, .0095], [.97, .005], [1, .0025]], CAM = [[0, 0], [.2, .001], [.35, .007], [.55, .014], [.75, .012], [.9, .003], [1, -.012]], th = curve(THK, 1), cb = curve(CAM, 1);
export const SPEC = {HW, rows: OUT.map(([v, a, b]) => [v, a, b, th(v), cb(v)]), vs: [0, .028, .052, .07, .086, .102, .118, .134, .15, .166, .184, .205, .23, .265, .31, .36, .42, .48, .545, .61, .675, .74, .8, .86, .91, .945, .97, .988, 1], foil: 1.75, foilB: 1.95, bot: .92,
  eye: {x: .868, z: .152, r: .03, up: .18, iris: [[86, 48, 26], [214, 138, 70]], pupil: .3, rim: [26, 22, 30]}, spiracle: [.79, .132], mouth: [3, .01], gills: [.66, .135], prof: (u) => Math.max(0, 10 * (1 - .24 * Math.exp(-u / .07)) * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4)), tail: {w: .036, start: .07, end: -1, taper: 1.05, leaf: [-.72, -1, .03]}, pelvics: [[-.03, .1, .165], [-.19, .06, .13]],
  top, under, tailC: [70, 84, 104], tailP: tail, finP: fin, from: 'drawn/aurora-ray.mjs (hand-coded painting measured from the game card)'};
