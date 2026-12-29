// 매너티 살갗 — 기준 그림(reference/reference.png, 오른쪽을 보는 옆모습 한 장)을 자리에 맞춰 입힌다(2026-12-29). manatee-build.mjs 가 쓴다.
// 모양은 사용자가 만든 원본 그대로다. 원본의 꼭짓점 색은 흐려서 흉터 · 이끼 · 주름이 뭉개졌고, 콧구멍은 긁힌 낙서처럼 · 눈은 검은 얼룩으로만 보였다.
// 몸: 그림의 세로줄(위 끝 ~ 아래 끝) ↔ 모델의 같은 x 단면 · 꼬리와 가슴지느러미: 그림과 자세가 달라 띠로 펴서(sheet-strip.mjs) · 등과 배: 그림에 없으니 등선 · 배선의 흐린 빛깔에 옆구리의 결만.
import {loadSheet, strip} from '../galapagos/sculpt/sheet-strip.mjs';
import {mix3, clamp, smooth, paintEye} from '../galapagos/sculpt/creature.mjs';
const X0 = 96, X1 = 1769, Y0 = 340, YT = .18, K = X1 - X0; // 그림의 몸 끝 픽셀 ↔ 모델 x −.5 ~ .5 · 등 꼭대기 y .18
const lum = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2], mid = (a, b, t) => a + (b - a) * t;
export const toModel = (X, Y) => [(X - X0) / K - .5, YT - (Y - Y0) / K];
export const EYE = toModel(1578, 540), NOSTRIL = [.0175, toModel(0, 596)[1]];
const ARM = [[1180, 830], [1180, 700], [1215, 650], [1290, 632], [1370, 670], [1400, 730], [1470, 760], [1470, 830]];
const inPoly = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; };
const depth = (P, x, y) => { if (!inPoly(P, x, y)) return 0; let d = 1e9; for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], vx = bx - ax, vy = by - ay, u = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)); d = Math.min(d, Math.hypot(x - ax - vx * u, y - ay - vy * u)); } return d; };
export async function manateeSkin() {
  const sh = await loadSheet(new URL('./reference/reference.png', import.meta.url), {thr: 26, blur: 24});
  let top = [], bot = []; for (let X = X0; X <= X1; X++) { let a = -1, b = -1; for (let Y = 300; Y < 1000; Y++) if (sh.on(X, Y)) { if (a < 0) a = Y; b = Y; } top.push(a); bot.push(b); }
  for (let X = 1080; X <= 1480; X++) bot[X - X0] = mid(bot[1080 - X0], bot[1480 - X0], (X - 1080) / 400); // 앞지느러미 두 개가 가린 배선
  const sm = (A) => A.map((_, i) => { let s = 0, n = 0; for (let k = -8; k <= 8; k++) if (A[i + k] >= 0) { s += A[i + k]; n++; } return s / n; }); top = sm(top); bot = sm(bot);
  const at = (x, v) => { const X = clamp((x + .5) * K, 6, K - 6), i = X | 0, a = top[i], b = bot[i], c = (a + b) / 2, h = (b - a) / 2; return [X0 + X, c - clamp(v, -.93, .93) * h]; };
  const px = (x, v) => { const w = at(x, v); return sh.inner(...w) ? sh.px(...w) : sh.low(...w); }, low = (x, v) => sh.low(...at(x, v)), det = (x, v) => { const w = at(x, v); if (!sh.inner(...w)) return 1; return (lum(sh.px(...w)) + 6) / (lum(sh.low(...w)) + 6); };
  let M = 0, n = 0; for (let x = -.2; x < .4; x += .02) for (const v of [-.4, 0, .4]) { M += lum(low(x, v)); n++; } M /= n;
  // 그림의 물빛(등은 밝고 배는 푸르게 어둡다)이 살갗에 굳지 않게 흐린 밝기를 고른다
  const H = [0, 0, 0]; for (let x = -.1; x < .4; x += .02) low(x, .3).forEach((q, i) => H[i] += q); const Hn = H.map((q) => q / lum(H));
  const dry = (c) => { const l = lum(c), k = .9 * smooth(-.06, .1, ((c[1] + c[2]) / 2 - c[0]) / Math.max(12, l)); return c.map((q, i) => mid(q, Hn[i] * l, k)); }; // 푸른 물빛이 밴 곳만 살빛으로(이끼의 노란 풀빛은 그대로)
  const even = (c, l) => { const g = clamp((M / Math.max(14, lum(l))) ** .62, .72, 1.7); return dry(c).map((q) => q * g); };
  // 옆 — 앞지느러미가 몸을 가린 아래쪽은 앞뒤 살갗을 접어 메운다(지느러미를 저으면 그 뒤 옆구리가 보인다)
  const cover = (x, v) => { const w = at(x, v); return smooth(0, 26, depth(ARM, ...w)) * smooth(.05, -.25, v); }, gx0 = (1180 - X0) / K - .5, gx1 = (1470 - X0) / K - .5, fold = (f, x, v) => { const t = (x - gx0) / (gx1 - gx0); return mix3(f(gx0 - (x - gx0) * .7, v), f(gx1 + (gx1 - x) * .35, v), smooth(.2, .8, t)); };
  const side = (x, v) => { const f = (a, b) => even(px(a, b), low(a, b)), k = cover(x, v); return k > 0 ? mix3(f(x, v), fold(f, x, v), k) : f(x, v); }, sideD = (x, v) => { const k = cover(x, v); return k > 0 ? mid(det(x, v), det(gx0 - (x - gx0) * .7, v), k) : det(x, v); };
  const tail = strip(sh, [[490, 668], [410, 742], [310, 800], [200, 830], [104, 838]], {inset: .9}), arm = strip(sh, [[1322, 662], [1290, 735], [1228, 830], [1160, 932]], {up: -1, skipUp: [[0, .34]], skipDn: [[0, .72]] /* 여기까지는 팔이 몸 위에 겹쳐 앞날을 못 잰다 */, inset: .84});
  const flatS = (s, t, v) => even(s.color(t, v), s.low(t, v));
  return {
    /** 몸 — v 단면에서의 높이(−1 배 ~ 1 등), z 폭에서의 자리(−1 ~ 1), n 법선. 돌려주는 값 {c 다 큰 것의 색, d 결만(어린 것 · 새끼)} */
    body(x, v, z, n) {
      const W = [Math.abs(n[2]) ** 3 + 2e-3, Math.max(0, n[1]) ** 3, Math.max(0, -n[1]) ** 3], s = W[0] + W[1] + W[2], hd = smooth(.24, .32, x), vt = .22 + .5 * z, vb = -.3 + .35 * z, dT = mid(det(x, vt), det(x - .3, vt), hd) /* 머리 위엔 눈 그늘 대신 등의 결 */, dB = sideD(x, vb);
      const A = side(x, v), B = even(low(x, .74), low(x, .74)).map((q) => q * dT), C = even(low(Math.min(x, .1), -.6), low(Math.min(x, .1), -.6)).map((q) => q * dB * .97);
      return {c: A.map((a, i) => (a * W[0] + B[i] * W[1] + C[i] * W[2]) / s), d: (sideD(x, v) * W[0] + dT * W[1] + dB * W[2]) / s};
    },
    tail(t, v) { t = clamp(t, .02, .97); return {c: flatS(tail, t, v), d: tail.detail(t, v)}; },
    arm(t, v) { t = clamp(.12 + t * .86, .05, .97); return {c: flatS(arm, t, v), d: arm.detail(t, v)}; },
    /** 눈 · 콧구멍 — p 모델 자리, e 눈알 가운데 [x, y, z] */
    face(c, p, n, e, r) {
      const q = [p[0], p[1], Math.abs(p[2])];
      c = mix3(c, c.map((v) => v * .6), .7 * smooth(3.2, 1.2, Math.hypot(q[0] - e[0], (q[1] - e[1]) * 1.15, q[2] - e[2]) / r));
      c = paintEye(c, q, e, r, {lid: [52, 45, 41], lidR: 1.65, lidK: .85, rim: [12, 11, 11], iris: [[30, 22, 18], [58, 42, 31]], pupil: .6, ax: 1.08, ay: .95});
      if (p[0] > .44 && n[0] + n[1] > .2) { const a = (q[2] - NOSTRIL[0]) / .0068, b = (p[1] - NOSTRIL[1] + .2 * Math.abs(q[2] - NOSTRIL[0])) / .0055, d = Math.hypot(a, b); c = mix3(c, c.map((v) => Math.min(255, v * 1.12)), .6 * smooth(1.9, 1.3, d) * smooth(.9, 1.1, d)); c = mix3(c, [26, 22, 21], .94 * smooth(1.1, .72, d)); }
      return c;
    },
  };
}
