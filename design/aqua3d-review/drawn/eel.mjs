// 어린 뱀장어(Anguilla japonica) — 직접 그린 그림 + 몸 짓기(2026-12-29). 카드는 옆모습 한 장뿐이라 몸이 등이 뾰족한 세모꼴로 부풀었고, 등 · 뒷지느러미가 몸 두께에 묻혀 있었다.
//   색은 게임 카드에서 재고, 몸 비율(길이 : 높이 = 15 : 1, 등지느러미는 앞에서 3분의 1, 뒷지느러미는 절반 앞에서 시작해 꼬리 끝에서 한 줄로 이어진다)은 실제 뱀장어대로 다시 잡았다.
//   그림:  node design/aqua3d-review/drawn/eel.mjs sheet <나올.png>
//   모델:  node design/aqua3d-review/drawn/eel.mjs juv_eel --out design/aqua3d-review/out/juv_eel     (--out 이 없으면 짓지 않는다)
import {Mesh, curve, eyePaint} from '../galapagos/sculpt/meshkit.mjs';
import {writeModel, nrm} from '../galapagos/sculpt/deps.mjs';
import {N_BODY, boneName, byBody} from '../longbody/kit.mjs';
import {L3, clamp, smooth, mix3, noise, fbm, hash, mul, toPng} from './kit.mjs';
export const LEN = 2;
// s(코끝에서 뒤로) · 위 반높이 · 아래 반높이 · 옆 반폭 · 가운데 높이
const ROWS = [[0, .009, .0095, .012, -.003], [.012, .019, .018, .0232, -.003], [.035, .0258, .0236, .03, -.002], [.075, .034, .0305, .0365, 0], [.13, .044, .0405, .044, .001], [.2, .052, .05, .051, .001], [.28, .0565, .0575, .0565, 0], [.38, .058, .06, .058, 0], [.6, .06, .062, .0575, 0], [.9, .059, .06, .053, 0], [1.2, .054, .054, .045, 0], [1.45, .047, .0465, .0345, 0], [1.65, .0375, .037, .024, 0], [1.8, .0275, .027, .0145, 0], [1.91, .0165, .016, .0075, 0], [1.965, .008, .008, .0035, 0], [1.985, .002, .002, .001, 0]];
const [UP, DN, WD, CY] = [1, 2, 3, 4].map((c) => curve(ROWS, c));
/** 몸 겉 — th 0 등 · π 배. 아래턱이 위턱보다 조금 앞으로 나온다 */
export const skinAt = (s, th) => { const c = Math.cos(th), q = Math.sin(th), low = smooth(.15, .8, -c) * smooth(.06, 0, s); return [1 - s + .008 * low - .004 * (1 - low) * smooth(.03, 0, s), CY(s) + (c > 0 ? UP(s) : DN(s)) * Math.sign(c) * Math.abs(c) ** (c > 0 ? 1 : .94), WD(s) * Math.sign(q) * Math.abs(q) ** .96]; };
const EYE = {s: .088, y: .0135, r: .014};
// 입 금 — 코끝에서 눈 뒤까지, 뒤로 갈수록 조금 처진다. th 로 적는다
const mouthTh = (s) => Math.PI * (.52 + .07 * smooth(0, .11, s)), MOUTH = .112, GILL = [.262, .62];
/** 살갗 — s 뒤로 · th 등에서 배로(0 ~ π) */
export function skin(s, th) {
  const t = th / Math.PI, A = 2.6, u = s * A, w = t * .19 * A, n1 = fbm([u * 5, w * 8, 1], 4) - .5, n2 = fbm([u * 22, w * 30, 4], 3) - .5, n3 = noise(u * 95, w * 95, 6) - .5, q = t + .05 * n1 + .025 * n2;
  let c = mix3([60, 57, 42], [88, 81, 56], smooth(.1, .3, q)); c = mix3(c, [122, 104, 58], smooth(.26, .46, q)); c = mix3(c, [156, 139, 94], smooth(.44, .55, q)); c = mix3(c, [212, 202, 178], smooth(.52, .65, q)); c = mix3(c, [226, 218, 200], smooth(.66, .85, q));
  c = mul(c, 1 + (.4 * n2 + .12 * n3 + .14 * n1) * (1 - .65 * smooth(.55, .7, q))); // 자잘한 얼룩결 — 점무늬는 없다
  { const sx = s * 150, ty = t * 26, h = hash(Math.floor(sx), Math.floor(ty), 9), d = Math.hypot(sx % 1 - .5, ty % 1 - .5); c = mix3(c, [46, 42, 26], smooth(.42, .1, d) * (h > .72 ? .3 : 0) * smooth(.62, .5, q)); } // 등 · 옆의 아주 작은 어두운 비늘 자국
  { const m = s * 34, d = Math.hypot((m % 1 - .5) / 34 * 1.1, (t - .47 + .012 * Math.sin(s * 5)) * .18); c = mix3(c, [188, 170, 112], smooth(.0021, .0009, d) * smooth(.24, .34, s) * smooth(1.8, 1.5, s) * .55); } // 옆줄 구멍
  c = mix3(c, mul(c, .82), smooth(1.3, 1.9, s) * .6 * smooth(.75, .55, q)); // 꼬리로 갈수록 짙다
  // 머리 — 입술, 입 금, 볼, 감각 구멍
  const mt = mouthTh(s) / Math.PI, d = (t - mt) * .5 * Math.PI * (WD(s) + UP(s)) , in_ = smooth(MOUTH + .004, MOUTH - .01, s); c = mix3(c, [150, 128, 82], in_ * smooth(.0085, .003, Math.abs(d - .004)) * .7); c = mix3(c, [206, 190, 158], in_ * smooth(.001, .0045, d) * smooth(.016, .007, d) * .6); c = mix3(c, [34, 26, 18], in_ * smooth(.0021, .0008, Math.abs(d)) * .95);
  c = mix3(c, mul(c, .72), smooth(.03, .012, Math.hypot(s - EYE.s, (t - .3) * .1)) * .5);
  for (const [ps, pt] of [[.03, .36], [.05, .34], [.05, .6], [.072, .64], [.098, .67], [.13, .66], [.125, .25], [.155, .3]]) c = mix3(c, [46, 38, 24], smooth(.0022, .001, Math.hypot(s - ps, (t - pt) * .12)) * .6);
  { const [gs, gt] = GILL, y = (t - gt) * .18, e = Math.abs(s - gs - 9 * y * y); c = mix3(c, mul(c, .6), smooth(.012, .002, e) * smooth(.021, .015, Math.abs(y)) * .6); c = mix3(c, [42, 32, 24], smooth(.0034, .001, e) * smooth(.0185, .0125, Math.abs(y)) * .8); } // 아가미 틈
  return c;
}
// 등 → 꼬리 끝 → 배 뒤로 이어지는 한 줄 지느러미. k 0 ~ 1: 등 앞에서 꼬리 끝(KT)을 돌아 뒷지느러미 앞으로
const D0 = .64, A0 = .84, TIP = 1.972, LD = TIP - D0, LA = TIP - A0, KT = LD / (LD + LA), TT = TIP - .055;
export const ribbon = (k) => { const up = k <= KT, r = up ? k / KT : (1 - k) / (1 - KT), s = L3(up ? D0 : A0, TIP, r), y = (up ? UP(s) : -DN(s)) * .86 + CY(s), H = (up ? .031 : .027) * smooth(0, .2, r) ** .8 * (1 + .1 * smooth(.5, .85, r)), h = H; if (s > TT) { /* 꼬리 끝 — 등 · 배 지느러미가 둥근 부채 하나로 만난다 */ const f = (s - TT) / (TIP - TT) * Math.PI / 2, y0 = (up ? UP(TT) : DN(TT)) * .86 + H, X = L3(TT + .34 * H, TIP + .026, Math.sin(f)), Y = (up ? 1 : -1) * y0 * Math.cos(f), dx = s - X, dy = Y - y, L = Math.hypot(dx, dy); return {s, y, h: L, dir: [dx / L, dy / L], up, r}; } return {s, y, h, dir: [-.34, up ? 1 : -1], up, r}; };
export const fin = (k, v) => { const {s, up} = ribbon(k), ray = .5 + .5 * Math.sin((s + v * .012) * 560 + .8 * noise(s * 40, v * 3, 2)), n = fbm([s * 14, v * 2, up ? 3 : 8], 3) - .5; let c = mix3(up ? [92, 80, 48] : [150, 132, 98], up ? [146, 134, 102] : [196, 180, 148], smooth(.05, .7, v)); c = mul(c, .9 + .16 * ray + .3 * n); c = mix3(c, [188, 164, 132], smooth(.8, 1, v) * .55); return mix3(c, [84, 72, 46], smooth(1.62, 1.95, s) * .55); };
export const pect = (a, b) => { const ray = .5 + .5 * Math.sin(a * 50 + 1.5 * noise(a * 5, b * 5, 1)); let c = mix3([150, 128, 86], [190, 176, 144], smooth(.1, .8, b)); return mul(c, .86 + .18 * ray + .14 * (noise(a * 14, b * 14, 3) - .5)); };
const PECT = {s: .292, y: -.008, L: .092};
const pectAt = (u, v, sg) => { const an = L3(-.62, .62, u), R = PECT.L * v * (.66 + .34 * Math.cos(an * 2)), x = 1 - PECT.s - R * Math.cos(an) * .94, out = WD(PECT.s) * .93 + R * .5; return [x, PECT.y - .004 + R * Math.sin(an) * .92 - .012 * v + (u - .5) * .024 * (1 - v), sg * out]; };

/** 그림 한 장 — 옆 · 위 · 아래(실제 살갗 함수를 그대로 옆에서 · 위에서 · 아래에서 본 것) */
async function sheet(out, U = 900) {
  const M = 40, W = Math.round(2.06 * U) + M * 2, rowH = Math.round(.26 * U), H = rowH * 3 + M, BG = [184, 191, 201], F = new Float32Array(W * H * 3); for (let i = 0; i < F.length; i++) F[i] = BG[i % 3];
  const put = (x, y, c, a) => { const o = (y * W + x) * 3; for (let k = 0; k < 3; k++) F[o + k] += (c[k] - F[o + k]) * a; };
  for (let i = 0; i <= 5200; i++) { const k = i / 5200, R = ribbon(k); for (let j = 0; j <= 64; j++) { const v = j / 64, x = 1 - R.s + R.dir[0] * R.h * v, y = R.y + R.dir[1] * R.h * v, px = Math.round(W - M - (1.02 - x) * U), wy = Math.round(M / 2 + rowH / 2 - y * U), o = (wy * W + px) * 3, c = mix3(BG, fin(k, v), .93); if (px >= 0 && px < W && wy >= 0) for (let q = 0; q < 3; q++) F[o + q] = c[q]; } }
  for (let r = 0; r < 3; r++) for (let py = 0; py < rowH; py++) for (let px = 0; px < W; px++) {
    const Y = -(py - rowH / 2) / U, sx = 1 - (1.02 - (W - M - px) / U) ; const S = clamp(sx, 0, 1.985); const wy = M / 2 + r * rowH + py; if (sx < 0 || sx > 1.998) continue;
    if (r === 0) {
      const h = Y > 0 ? UP(S) : DN(S), c = (Y - CY(S)) / h; if (Math.abs(c) <= 1 && sx <= 1.985) put(px, wy, mul(skin(S, Math.acos(clamp(c, -1, 1))), .8 + .24 * Math.sqrt(1 - c * c) + .06 * c), clamp((1 - Math.abs(c)) * h * U + .3));
      const e = Math.hypot(sx - EYE.s, Y - EYE.y) / EYE.r; if (e < 1) put(px, wy, eyePaint({iris: IRIS, pupil: .27, rim: [40, 32, 20], lid: [80, 70, 42]})(.5 + .36 * (EYE.s - sx) / EYE.r, .5 + .36 * (Y - EYE.y) / EYE.r), clamp((1 - e) * 8));
      const dx = sx - PECT.s, dy = Y - PECT.y + .012 * dx / PECT.L, R = Math.hypot(dx, dy), an = Math.atan2(dy, dx); if (Math.abs(an) < .64 && R < PECT.L * .95 * (.66 + .34 * Math.cos(an * 2))) put(px, wy, pect((an + .62) / 1.24, R / PECT.L), .95);
    } else { const c = Y / WD(S); for (const sg of [1, -1]) { const v = (sg * Y - WD(PECT.s) * .93) / (PECT.L * .5); if (v > 0 && v < 1 && Math.abs(sx - PECT.s - PECT.L * v * .9) < .006) put(px, wy, pect(.5, v), .9); } if (Math.abs(c) <= 1 && sx <= 1.985) { const a = Math.asin(clamp(Math.abs(c))), th = r === 1 ? a : Math.PI - a; put(px, wy, mul(skin(S, th), .84 + .2 * Math.sqrt(1 - c * c)), clamp((1 - Math.abs(c)) * WD(S) * U + .3)); { const f0 = r === 1 ? D0 : A0, wd = .0032 * smooth(f0, f0 + .25, sx); if (Math.abs(Y) < wd) put(px, wy, fin(r === 1 ? .3 : .9, .8), .75); } } else if (sx > 1.94 && Math.abs(Y) < .003) put(px, wy, fin(KT, .7), .9); if (r === 1) for (const sg of [1, -1]) { const e = Math.hypot((sx - EYE.s) / EYE.r, (sg * Y - WD(EYE.s) * .93) / (EYE.r * .6)); if (e < 1) put(px, wy, [30, 26, 20], clamp((1 - e) * 4)); } }
  }
  await toPng(F, W, H).toFile(out); console.log(out, W, H);
}
const IRIS = [[150, 116, 44], [226, 190, 92]];

async function build(key, OUT) {
  const M = new Mesh(512), NECK = .15, xn = 1 - LEN * NECK, x0 = -1, bones = Array.from({length: N_BODY}, (_, k) => ({name: boneName(k), parent: k ? boneName(k - 1) : null, at: [xn - (xn - x0) * k / (N_BODY - .4), 0, 0]})), bu = (x) => (xn - x) / (xn - x0) * (N_BODY - .4), W = (x) => byBody(bu(x)), near = (x) => clamp(Math.round(bu(x)), 0, N_BODY - 1), bi = {};
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const t of ['', '_tip']) { bi[`fin_${s}${t}`] = bones.length; bones.push({name: `fin_${s}${t}`, parent: t ? `fin_${s}` : boneName(near(1 - PECT.s)), at: t ? pectAt(.5, .55, sg) : pectAt(.5, 0, sg)}); }
  // 몸 — 머리 · 몸통 · 꼬리 세 칸. 그림 칸은 좌우 한 벌(등 ~ 배)
  const m = 18, SEG = [[[0, .004, .012, .024, .038, .055, .072, .088, .104, .122, .145, .175, .21, .25, .29, .335, .385, .44, .5, .56, .62], 146], [[.62, .69, .76, .83, .9, .97, 1.04, 1.11, 1.18, 1.25, 1.32], 88], [[1.32, 1.39, 1.46, 1.53, 1.6, 1.66, 1.72, 1.78, 1.83, 1.875, 1.91, 1.94, 1.965, 1.985], 66]], g0 = [];
  for (const [S, h] of SEG) { const a = S[0], b = S.at(-1), r = M.rect(506, h); M.paint(r, (p, q) => skin(L3(a, b, p), q * Math.PI)); const at = (i, j) => skinAt(S[j], (i % m) / m * Math.PI * 2); g0.push([M.grid(m + 1, S.length, at, r, (i, j) => { const t = i / m; return [(S[j] - a) / (b - a), t <= .5 ? t * 2 : 2 - t * 2]; }, (i, j, p) => W(p[0]), {out: (i, j) => [1 - S[j], CY(S[j]), 0], closeU: true}), S.length]); }
  // 코끝 · 꼬리 끝 닫기, 칸 사이 법선 잇기
  const end = (g, n, j, x, dir) => { const c = M.P.length / 3; M.P.push(x, CY(j ? 1.985 : 0), 0); M.N.push(dir, 0, 0); const o = (g + j) * 2; M.UV.push(M.UV[o], M.UV[o + 1]); M.W.push(W(x)); for (let i = 0; i < m; i++) { const p = g + i * n + j, q = g + (i + 1) * n + j; j ? M.I.push(c, q, p) : M.I.push(c, p, q); } };
  const flipCheck = (from) => { for (let t = from; t < M.I.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => M.I[t + k] * 3), u = [0, 1, 2].map((k) => M.P[b + k] - M.P[a + k]), v = [0, 1, 2].map((k) => M.P[c + k] - M.P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * M.N[a] + n[1] * M.N[a + 1] + n[2] * M.N[a + 2] < 0) [M.I[t + 1], M.I[t + 2]] = [M.I[t + 2], M.I[t + 1]]; } };
  let f = M.I.length; end(g0[0][0], g0[0][1], 0, 1.006, 1); end(g0[2][0], g0[2][1], g0[2][1] - 1, 1 - 1.988, -1); flipCheck(f);
  for (let k = 0; k < 2; k++) { const [a, na] = g0[k], [b, nb] = g0[k + 1]; for (let i = 0; i <= m; i++) { const p = (a + i * na + na - 1) * 3, q = (b + i * nb) * 3, n = nrm([0, 1, 2].map((c) => M.N[p + c] + M.N[q + c])); for (let c = 0; c < 3; c++) M.N[p + c] = M.N[q + c] = n[c]; } }
  // 한 줄 지느러미 — 등 쪽 · 배 쪽 두 칸
  for (const [a, b, n] of [[0, KT, 40], [KT, 1, 34]]) { const r = M.rect(506, 30); const wp = (p) => L3(a, b, a ? p ** 1.9 : 1 - (1 - p) ** 1.9); M.paint(r, (p, q) => fin(wp(p), q)); M.plate(n, 4, (p, v) => { const R = ribbon(wp(p)), wave = .0035 * v * Math.sin(R.s * 31); return [1 - R.s + R.dir[0] * R.h * v, R.y + R.dir[1] * R.h * v, wave * smooth(0, .3, R.r)]; }, (p, v) => .0026 * (1 - v) + .0006, r, (p, v, q) => W(q[0])); }
  // 가슴지느러미 · 눈 · 관 콧구멍
  const rp = M.rect(66, 66); M.paint(rp, pect); for (const [s, sg] of [['L', 1], ['R', -1]]) M.plate(9, 6, (u, v) => pectAt(u, v, sg), (u, v) => .0042 * (1 - v) ** 1.2 + .0007, rp, (u, v) => { const t = smooth(.25, .85, v), k = smooth(0, .12, v); return [[near(1 - PECT.s), 1 - k], [bi[`fin_${s}`], k * (1 - t)], [bi[`fin_${s}_tip`], k * t]].filter((q) => q[1] > .002); });
  const re = M.rect(66, 66); M.paint(re, eyePaint({iris: IRIS, pupil: .27, rim: [36, 28, 18], lid: [92, 80, 46]})); for (const sg of [1, -1]) M.ball([1 - EYE.s, EYE.y, sg * (WD(EYE.s) * .925 - EYE.r * .42)], [EYE.r * .82, EYE.r, EYE.r], re, W(1 - EYE.s), {ax: nrm([.12, .2, sg]), m: 14, n: 9});
  const rn = M.rect(14, 14); M.paint(rn, (a, b) => mix3([132, 108, 66], [46, 34, 22], smooth(.7, .95, b))); for (const sg of [1, -1]) M.tube([0, 1, 2].map((k) => [.974 + k * .0024, .0142 + k * .0021, sg * (.0132 + k * .0018)]), (k) => [.0023, .002, .0016][k], 6, rn, () => W(.974));
  const r = await writeModel({key, mesh: {P: M.P, N: M.N, UV: M.UV, I: M.I}, wts: M.W, bones, png: await M.png(), OUT, roughness: .42, textureSize: 512, webpQuality: 94, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/drawn/eel.mjs)', source: 'drawn/eel.mjs (hand-coded painting; colours measured from the game card, Japanese eel proportions)', joints: `longbody ${N_BODY}`}});
  console.log(key, M.I.length / 3, 'tris', M.P.length / 3, 'verts', bones.length, 'bones', r.bytes, 'bytes');
}
const [cmd, ...rest] = process.argv.slice(2); if (cmd === 'sheet') await sheet(rest[0]); else if (cmd) { const o = rest.indexOf('--out'); if (o < 0) throw Error('--out 폴더를 적어 준다'); await build(cmd, rest[o + 1]); }
