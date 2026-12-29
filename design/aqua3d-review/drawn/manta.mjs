// 어린 만타(암초대왕쥐가오리) — 직접 그린 그림(2026-12-29). 카드는 비스듬히 본 그림이라 윤곽은 실제 몸 비율(너비 = 원반 길이의 2.2배, 날개 끝은 원반의 7할 자리)로 다시 잡고,
// 무늬는 카드에서 옮겼다: 눈 뒤에서 등 가운데로 모이는 흰 어깨띠 둘, 등 양옆 가는 선, 날개 끝의 회색 · 검은 점, 흰 앞날 테. 좌표는 x 머리(+1) · v 날개 폭(0 ~ 1)
import {curve} from '../galapagos/sculpt/meshkit.mjs';
import {L3, clamp, smooth, mix3, noise, fbm, hash, mul} from './kit.mjs';
export const HW = 1.13, X1 = 1.02, X0 = -.2;
export const OUT = [[0, .87, -.13], [.05, .872, -.118], [.1, .868, -.09], [.135, .855, -.066], [.165, .825, -.043], [.19, .79, -.024], [.22, .76, .002], [.3, .705, .065], [.42, .632, .143], [.55, .552, .206], [.68, .467, .238], [.8, .378, .235], [.88, .308, .212], [.94, .238, .178], [.98, .165, .138], [1, .1, .092]];
export const LE = curve(OUT, 1), TE = curve(OUT, 2);
const at = (x, z, u, v) => { v ??= clamp(Math.abs(z) / HW); const l = LE(v), t = TE(v); return [v, l, t, u ?? clamp((l - x) / Math.max(1e-3, l - t))]; };
// 점과 꺾은선 사이 거리 — v 는 폭 단위라 실제 길이로 늘려 잰다
const dist = (P, x, v) => { let d = 9, k0 = 0; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], az = P[i][1] * HW, ux = P[i + 1][0] - ax, uz = P[i + 1][1] * HW - az, z = v * HW, k = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)), e = Math.hypot(x - ax - ux * k, z - az - uz * k); if (e < d) { d = e; k0 = (i + k) / (P.length - 1); } } return [d, k0]; };
const SHOULDER = [[.735, .205], [.66, .17], [.575, .115], [.5, .065], [.455, .042]], BACK = [[.5, .06], [.36, .062], [.2, .068], [.04, .06], [-.08, .035]], ARC = [[.02, .11], [.12, .16], [.24, .235], [.33, .3]];
/** 위 — 먹빛 등. 잡음은 부호 있는 z 로 잰다(가운데 금이 생기지 않게) */
export function top(x, z, u0, v0) {
  const [v, l, , u] = at(x, z, u0, v0), s = v * HW, n1 = fbm([x * 5, z * 5, 3], 4) - .5, n2 = fbm([x * 16, z * 16, 9], 4) - .5, n3 = fbm([x * 48, z * 48, 4], 2) - .5, wob = .03 * n1 + .016 * n2;
  let c = mix3([20, 22, 28], [50, 54, 65], clamp(.4 + 1.1 * n1 + .3 * n2)); const th = Math.atan2(s, .95 - x), fib = noise(th * 90, Math.hypot(s, .95 - x) * 7, 2) - .5; c = mul(c, 1 + .2 * fib * smooth(.12, .3, v) + .1 * n3);
  const pale = (w, k, col = [208, 213, 220]) => { c = mix3(c, col, k * smooth(.22, .78, w + .5 * n2 + .3 * n3)); };
  { const [d, t] = dist(SHOULDER, x + wob, v), w = .068 * (1 - .5 * t), back = smooth(.05, -.02, x - L3(.72, .44, t)); pale(1.12 - d / w * .62, .95 * smooth(1.02, .7, t)); pale(.85 - d / (w * 3.2), .42 * back, [150, 156, 168]); } // 어깨의 흰 자리 — 바깥이 넓고 뒤로 옅게 번진다
  { const [d, t] = dist(BACK, x + wob, v); pale(.9 - d / .022 * .5, .3 * Math.sin(Math.PI * clamp(t * .9 + .08)), [150, 156, 168]); }
  { const [d, t] = dist(ARC, x + wob, v); pale(.9 - d / .02 * .5, .2 * Math.sin(Math.PI * t), [150, 156, 168]); }
  { const g = smooth(.62, .86, v) * smooth(.3, .62, u) * smooth(1.0, .86, u) * smooth(1, .94, v); pale(.15 + .8 * g, .75 * g, [158, 164, 178]); const cx = Math.floor(x * 60), cz = Math.floor(z * 60), h = hash(cx, cz, 5), dd = Math.hypot(x * 60 - cx - .2 - .6 * hash(cz, cx, 8), z * 60 - cz - .2 - .6 * h); if (h > .5) c = mix3(c, [30, 32, 40], smooth(.36, .12, dd) * g * .8); } // 날개 끝 회색 · 검은 점
  c = mix3(c, [22, 24, 30], smooth(.9, .985, u) * smooth(.15, .3, v) * .85); const e = l - x; c = mix3(c, [150, 158, 172], smooth(.016, .004, e) * smooth(.24, .34, v) * smooth(.95, .7, v) * .4); // 뒷날 검은 테 · 앞날 옅은 테
  c = mix3(c, [196, 201, 210], smooth(.0048, .0008, e + .003 * n2) * smooth(.155, .12, v) * .9); return c; // 흰 윗입술
}
/** 아래 — 흰 배, 아가미 뒤 점 몇 개, 뒷날 회색 그늘 */
const SPOT = [[.42, .055, .016, .021], [.35, .1, .013, .012], [.3, .045, .017, .012], [.245, .085, .01, .013], [.19, .035, .012, .01], [.4, .15, .009, .009]];
export function under(x, z, u0, v0) {
  const [v, l, , u] = at(x, z, u0, v0), s = v * HW, n1 = fbm([x * 6, s * 6, 13], 4) - .5, n2 = fbm([x * 24, s * 24, 19], 3) - .5, e = l - x; let c = mix3([238, 240, 242], [214, 218, 226], clamp(.3 + 1.4 * n1)); c = mul(c, 1 + .06 * n2);
  c = mix3(c, [112, 118, 134], .8 * smooth(.62, 1, u + .25 * n1) * smooth(.24, .5, v)); c = mix3(c, [58, 62, 74], .85 * smooth(.84, .99, u + .1 * n2) * smooth(.2, .34, v)); c = mix3(c, [70, 74, 88], .8 * smooth(.86, 1, v + .06 * n1)); c = mix3(c, [70, 74, 86], smooth(.022, .004, e) * smooth(.2, .3, v) * .8);
  for (const [px, pv, a, b] of SPOT) { const q = Math.hypot((x - px) / a, (s - pv * HW) / b) + .8 * n2; c = mix3(c, [62, 64, 74], smooth(1.15, .7, q) * .85); }
  // 입 — 머리 앞에 넓게, 거의 다문 채. 어두운 틈 하나와 흰 아랫입술
  const m = smooth(.15, .128, v); c = mix3(c, [30, 28, 34], m * smooth(.0012, .003, e) * smooth(.0155, .0105, e)); c = mix3(c, [196, 201, 210], m * smooth(.0014, .0004, e)); c = mix3(c, mul(c, .82), m * smooth(.045, .018, e) * smooth(.0125, .018, e)); return c;
}
const THK = [[0, .114], [.06, .113], [.12, .108], [.165, .097], [.2, .086], [.26, .071], [.35, .056], [.47, .041], [.6, .03], [.74, .02], [.87, .012], [.95, .0075], [1, .0025]], CAM = [[0, 0], [.2, .002], [.4, .012], [.6, .018], [.8, .012], [1, -.012]], th = curve(THK, 1), cb = curve(CAM, 1);
export const lobe = (a, b) => { const n = fbm([a * 5, b * 4, 4], 3) - .5; let c = mix3([34, 37, 45], [206, 210, 216], smooth(.5, .8, b + .3 * n)); return mix3(c, [32, 35, 43], smooth(.55, .95, a + .2 * n) * .85); };
export const SPEC = {HW, rows: OUT.map(([v, a, b]) => [v, a, b, th(v), cb(v)]), vs: [0, .05, .095, .13, .16, .19, .225, .29, .38, .49, .61, .73, .84, .93, 1], nu: 16, foilB: 1.9, bot: .95, prof: (u) => Math.max(0, 10 * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4)),
  eye: {x: .79, z: .182, r: .0195, up: .02, iris: [[40, 36, 34], [104, 92, 78]], pupil: .3, rim: [12, 12, 14], lid: [30, 32, 38]}, spiracle: [.725, .19], mouth: [3, .01], gills: [.63, .125, .1], tail: {w: .02, start: -.05, end: -.96, dorsal: [-.02, -.12, .062]}, pelvic: [-.09, .07, .09],
  lobes: true, lobe: {x: .79, len: .23, z: .158, dz: .02, r: [.024, .03]}, lobeP: lobe, top, under, tailC: [30, 33, 41], finC: [38, 41, 50], from: 'drawn/manta.mjs (hand-coded painting; reef manta proportions, markings from the game card)'};
