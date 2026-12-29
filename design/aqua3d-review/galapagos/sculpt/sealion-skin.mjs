// 기준 시트에서 읽은 바다사자의 몸(치수)과 살갗(색 · 털결) — 2026-12-29. sealion-build.mjs 가 쓴다. 시트에서 짚은 자리는 sealion-sheets.mjs, 펴는 도구는 sheet-strip.mjs.
// 다 큰 것은 시트의 옆 · 위 · 아래 칸 색을 그대로 입히고, 어린 것 · 새끼(기준 그림이 카드뿐)는 카드에서 잰 빛깔에 시트의 털결만 얹는다.
import {loadSheet, strip} from './sheet-strip.mjs';
import {SEAL_SHEETS} from './sealion-sheets.mjs';
import {mix3, clamp, smooth} from './creature.mjs';
const LEN = 1.745, mix = (a, b, t) => a + (b - a) * t, lum = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2];
const inPoly = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; };
/** 가운데 선 — 몸통 0, 머리 쪽으로 살짝 든다(옛 몸과 같은 선이라 관절 · 움직임이 그대로 맞는다) */
const CL = [[.32, .003], [.45, .014], [.56, .029], [.65, .042], [.73, .056], [.79, .066], [.835, .067], [.875, .059], [.915, .048], [.955, .04], [1, .036]];
const lineOf = (CL) => (x) => { if (x <= CL[0][0]) return CL[0][1] * smooth(0, CL[0][0], x); let i = 0; while (i < CL.length - 2 && x > CL[i + 1][0]) i++; const t = clamp((x - CL[i][0]) / (CL[i + 1][0] - CL[i][0])); return CL[i][1] + (CL[i + 1][1] - CL[i][1]) * t; };
export const midLine = lineOf(CL);
export async function sealSkin(base) {
  const o = SEAL_SHEETS[base]; if (!o) return null; const mid = o.mid ? lineOf(o.mid) : midLine;
  const sh = await loadSheet(o.file), side = strip(sh, o.side.pts, o.side), top = strip(sh, o.top.pts, o.top), under = strip(sh, o.under.pts, {...o.under, like: top}), fore = strip(sh, o.fore.pts, {...o.fore, inset: .82}), foreU = strip(sh, o.foreU.pts, {...o.foreU, inset: .82}), hind = strip(sh, o.hind.pts, {...o.hind, inset: .84});
  const k = side.len / LEN, kt = top.len / LEN, tOf = (x) => clamp((1 - x) / LEN), at = ([px, py]) => { const [t, up] = side.find(px, py), x = 1 - t * LEN; return [x, mid(x) + up / k]; };
  const w = (x) => { const [a, b] = top.ext(tOf(x)); return (a + b) / 2 / kt; }, mouth = o.mouth.map(at).sort((a, b) => a[0] - b[0]);
  // 넓게 흐린 밝기를 칸마다 고르게 — 시트의 조명(등의 흰 빛 · 배의 그늘)이 살갗에 굳지 않게
  const mean = (s, vs) => { let q = 0, n = 0; for (let t = .1; t < .85; t += .025) for (const v of vs) { q += lum(s.low(t, v)); n++; } return q / n; }, mT = mean(top, [-.6, 0, .6]), mS = mean(side, [-.5, 0, .5]), mU = mean(under, [-.5, 0, .5]);
  const flat = (s, t, v, m, e) => { const raw = s.color(t, v), c = s === side && o.patch ? o.patch.reduce((c, [x, y, r]) => { const w = s.where(t, v); return mix3(c, s.low(t, v), smooth(r * 1.5, r * .8, Math.hypot(w[0] - x, w[1] - y))); }, raw) : raw, g = clamp((m / Math.max(12, lum(s.low(t, v)))) ** e, .7, 1.5); return c.map((q) => q * g); };
  // 옆 칸에서 앞지느러미가 몸을 가린 자리 — 높이(v)마다 가린 구간 [t0, t1] 을 재 두고, 그 안은 앞뒤 가장자리를 거울처럼 접어 메운다
  const NV = 40, gap = Array.from({length: NV + 1}, (_, i) => { const v = i / NV * 2 - 1; let a = 9, b = -9; for (let t = .2; t < .75; t += .002) if (inPoly(o.arm, ...side.where(t, v))) { a = Math.min(a, t); b = Math.max(b, t); } return b > a ? [a - .012, b + .012] : null; });
  // 가린 자리의 깊이(픽셀) — 팔 윤곽 변까지의 거리. armSoft 가 있으면 가장자리에서 서서히 메운 색으로 바꾼다(계단 자국이 안 남게)
  const inDeep = ([x, y]) => { let d = 1e9; for (let i = 0; i < o.arm.length; i++) { const [ax, ay] = o.arm[i], [bx, by] = o.arm[(i + 1) % o.arm.length], vx = bx - ax, vy = by - ay, u = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)); d = Math.min(d, Math.hypot(x - ax - vx * u, y - ay - vy * u)); } return inPoly(o.arm, x, y) ? d : 0; };
  const gapAt = (v) => { const f = clamp((v + 1) / 2) * NV, i = Math.min(NV - 1, Math.floor(f)), a = gap[i], b = gap[i + 1]; return a && b ? [mix(a[0], b[0], f - i), mix(a[1], b[1], f - i)] : a ?? b; };
  const sideC = (t, v) => { const g = o.armSoft ? gapAt(v) : gap[Math.round((v + 1) / 2 * NV)], c = (t) => flat(side, t, v, mS, .3); if (!g || t <= g[0] || t >= g[1]) return c(t); const w = (t - g[0]) / (g[1] - g[0]), f = mix3(c(g[0] - (t - g[0]) * .6), c(g[1] + (g[1] - t) * .6), smooth(.15, .85, w)); return o.armSoft ? mix3(c(t), f, smooth(0, o.armSoft, inDeep(side.where(t, v)))) : f; };
  // 아래 칸 — 엄니가 살갗을 가린 구간은 두 엄니 사이의 살갗을 접어 메운다
  const underC = (t, z) => { const c = (z) => flat(under, t, z, mU, .3); if (!o.tusk || t < o.tusk[0] || t > o.tusk[1]) return c(z); const a = Math.abs(z), f = a < .27 ? a : Math.abs(((a - .27) % .54) - .27); return mix3(c(f * Math.sign(z || 1)), c(z), smooth(.8, .92, a)); };
  const inGap = (t, v) => { const g = gap[Math.round((v + 1) / 2 * NV)]; return g && t > g[0] && t < g[1]; };
  return {
    ...o, mouth, tOf, eyeAt: at(o.eye), earAt: at(o.ear), noseAt: at(o.nose), wAt: w,
    /** 몸통 줄 — 옛 줄(gen)의 x 자리마다 시트에서 잰 [x, 윗선, 아랫선, 반폭, 초타원]. 꼬리 · 코끝은 옛 줄로 잇는다 */
    rows: (gen) => gen.map((r) => { const x = r[0], [U, D] = side.ext(tOf(x)), c = mid(x), q = smooth(-.72, -.5, x) * smooth(...(o.noseQ ?? [1, .985]), x), dn = D / k, m = [c + U / k, c - (o.maxD ? dn - o.maxD > -.03 ? o.maxD - .03 * Math.exp(-(dn - o.maxD + .03) / .03) : dn : dn), w(x)]; return [x, ...[1, 2, 3].map((i) => r[i] + (m[i - 1] - r[i]) * q), r[4]]; }),
    /** 살갗 — p(왼 · 오른쪽 그대로), n 법선, R = [윗선, 아랫선, 반폭](지금 몸), g 나이(0 다 큼 ~ 1 새끼), base 짚어 둔 빛깔 */
    body(p, n, R, g, base, limb = 0) { // limb 1 = 앞지느러미 팔뚝 — 배 쪽 면이라도 옆구리 털색을 잇는다(배 색을 쓰면 팔 가운데에 옅은 띠가 생긴다)
      if (o.headExt) { const h = smooth(.8, .88, p[0]); if (h > 0) { const [U, D] = side.ext(tOf(p[0])), c = mid(p[0]); R = [mix(R[0], c + U / k, h), mix(R[1], c - D / k, h), mix(R[2], w(p[0]), h)]; } } // 수염 볼이 몸통 줄 밖으로 부푼 머리 — 시트의 윤곽으로 자리를 잰다
      const c0 = mid(p[0]), t0 = tOf(p[0]), t = g > 0 ? .22 + t0 * .72 : t0 /* 어린 것 — 얼굴 무늬가 엉뚱한 자리에 찍히지 않게 목 뒤의 결만 */, v = clamp(p[1] >= c0 ? (p[1] - c0) / Math.max(.02, R[0] - c0) : (p[1] - c0) / Math.max(.02, c0 - R[1]), -1, 1), z = clamp(p[2] / Math.max(.02, R[2]), -1, 1);
      const inArm = smooth(.3, .38, t) * smooth(.6, .52, t), edge = 1 - inArm * smooth(.62, .86, Math.abs(z));
      const W = [Math.abs(n[2]) ** 3 + 1e-4 + limb * .2, (Math.max(0, n[1]) ** 3) * edge, (Math.max(0, -n[1]) ** 3) * edge * (1 - limb)], s = W[0] + W[1] + W[2] + .02;
      if (g > 0) { const d = (W[0] * (o.armSoft ? mix(side.detail(t, v), side.detail(t + .24, v), smooth(0, o.armSoft, inDeep(side.where(t, v)))) : inGap(t, v) ? side.detail(t + .24, v) : side.detail(t, v)) + W[1] * top.detail(t, z) + W[2] * under.detail(t, z) + .02) / s, q = 1 + (d - 1) * (1 - .25 * g); return base.map((c) => c * q); }
      const A = limb > 0 ? mix3(sideC(t, v), side.low(clamp(t, .28, .62), Math.max(v, -.25)).map((c) => o.limbDetail ? c * (1 + (side.detail(clamp(t + .2, .5, .8), v) - 1) * o.limbDetail) : c), smooth(0, .45, limb)) /* 팔뚝은 흐린 옆구리 색 */ : sideC(t, v), B = flat(top, t, z, mT, .55), C = underC(t, z); return base.map((c, i) => (A[i] * W[0] + B[i] * W[1] + C[i] * W[2]) / (s - .02) * (o.gain ?? 1));
    },
    /** 지느러미 — u 뿌리 0 → 끝 1, v 뒷날 −1 → 앞날 1 */
    fin(u, v, up, g, base) { // up −1 아래 면 ~ 1 위 면
      const t = clamp(.1 + u * .9, .1, .95), q = v * (.3 + .7 * smooth(0, .3, u)) /* 뿌리에선 가운데만 — 겨드랑이의 몸 빛이 묻지 않게 */, w = smooth(-.55, .35, up);
      if (g > 0) { const d = fore.detail(t, q) * w + foreU.detail(t, q) * (1 - w); return base.map((c) => c * d); } const k = smooth(.08, .36, u) /* 뿌리는 흐린 색만 — 시트의 겨드랑이 주름이 선으로 찍히지 않게 */, C = (s) => mix3(s.low(t, q), s.color(t, q), k); return mix3(C(foreU), C(fore), w).map((c) => c * 1.12);
    },
    foot(u, v, g, base) { const t = clamp(u, .04, .84); if (g > 0) { const d = hind.detail(t, v); return base.map((c) => c * d); } return hind.color(t, v).map((c) => c * 1.12); },
  };
}
