/* 폴스만(케이프타운) 섬 — 탁자산 벽 · 두 봉우리 · 케이프포인트 · 볼더스의 화강암 · 뮤젠버그의 줄무늬 탈의실(2026-12-31).
 * 땅 높이는 lib/capeland(그물이 성겨 벼랑이 뭉개진다), 여기서는 그 위를 덮는 바위와 사람이 만든 것만 짓는다. */
import * as T from "three";
import type { Place } from "../voyage.ts";
import { fbm, noise2, placeHeight } from "../voyage.ts";
import { CAPE, capeXZ } from "../capeland.ts";
import { Kit, clad } from "./kit.ts";
import { lumpy, rngOf } from "./foliage.ts";
type Lit = { solid: Kit; glow: Kit; leaf: Kit };
const C = (h: number) => new T.Color(h), cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const SAND = C(0xb3aca0), SHADE = C(0x5b564f), DEEPC = C(0x34322f), OCHRE = C(0xa98a62), MAROON = C(0x7a5547), GREEN = C(0x66703f).multiply(new T.Color(0.78, 0.52, 0.62)), LICHEN = C(0xc98a48);
/** 회색 사암 — 가로 지층 · 세로 물때 · 턱의 풀. hollow 는 그 자리가 얼마나 패였나(+ 튀어나옴) */
function stone(out: T.Color, s: number, y: number, k: number, hollow: number, seed: number) {
  const bed = noise2(y * 0.62, s * 0.012, seed + 5), fine = noise2(y * 2.3, s * 0.05, seed + 6), streak = noise2(s * 0.55, y * 0.035, seed + 7), big = noise2(s * 0.045, y * 0.05, seed + 8);
  out.copy(SHADE).lerp(SAND, cl(0.42 + (bed - 0.5) * 0.85 + (fine - 0.5) * 0.3 + hollow * 0.16)); out.lerp(OCHRE, sm(0.56, 0.86, big) * 0.42); out.lerp(DEEPC, sm(0.62, 0.92, streak) * 0.36);
  if (k < 0.12) out.lerp(MAROON, 0.7 * (1 - k / 0.12)); return out.multiplyScalar(cl(0.98 + hollow * 0.17, 0.34, 1.3));
}
/** 격자 → 도형. 색은 이미 칠했다 */
function sheet(pos: Float32Array, col: Float32Array, W: number, H: number, loop: boolean): T.BufferGeometry {
  const idx: number[] = []; for (let r = 0; r < H - 1; r++) for (let c = 0; c < (loop ? W : W - 1); c++) { const a = r * W + c, b = r * W + (c + 1) % W, d = a + W, e = b + W; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[e * 3 + 1]) < -2.6) continue; idx.push(a, d, b, b, d, e); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  /* 위로 솟은 덩어리라 면이 바깥을 보면 법선의 위쪽 몫이 +다 — 뒤집혔으면 감는 방향을 바꾼다(앞면이 안 그려져 뒤의 땅이 비쳤다) */
  let up = 0; const n = g.attributes.normal; for (let i = 0; i < n.count; i++) up += n.getY(i); if (up < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return clad(g, "rock");
}
/** 탁자산 — 둘레를 한 바퀴 도는 벽. 버팀벽 · 골짜기 · 다섯 층의 턱, 꼭대기는 안으로 접혀 평평한 땅에 물린다 */
function table(p: Place, fine: boolean): T.BufferGeometry {
  const t = CAPE.table, rows = fine ? 24 : 15, step = fine ? 1.9 : 3.2, path: [number, number, number, number][] = [], a = t.hu - t.round, b = t.hv - t.round;
  const line = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / step)); for (let i = 0; i < n; i++) path.push([u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n, nu, nv]); };
  const arc = (cu: number, cv: number, from: number) => { const n = Math.max(3, Math.round(t.round * Math.PI / 2 / step)); for (let i = 0; i < n; i++) { const q = from + i / n * Math.PI / 2; path.push([cu + Math.cos(q) * t.round, cv + Math.sin(q) * t.round, Math.cos(q), Math.sin(q)]); } };
  line(t.u + t.hu, t.v - b, t.u + t.hu, t.v + b, 1, 0); arc(t.u + a, t.v + b, 0); line(t.u + a, t.v + t.hv, t.u - a, t.v + t.hv, 0, 1); arc(t.u - a, t.v + b, Math.PI / 2);
  line(t.u - t.hu, t.v + b, t.u - t.hu, t.v - b, -1, 0); arc(t.u - a, t.v - b, Math.PI); line(t.u - a, t.v - t.hv, t.u + a, t.v - t.hv, 0, -1); arc(t.u + a, t.v - b, Math.PI * 1.5);
  const W = path.length, R = rows + 3, pos = new Float32Array(W * R * 3), col = new Float32Array(W * R * 3), out = new Float32Array(W * R), foot = new Float32Array(W), S = p.seed, c = new T.Color();
  const ring = (i: number) => { const q = i / W * Math.PI * 2; return [Math.cos(q) * W * step / 6.283, Math.sin(q) * W * step / 6.283] as const; };
  for (let i = 0; i < W; i++) {
    const [u, v, nu, nv] = path[i], [x, z] = capeXZ(p.face, u + nu * 7, v + nv * 7); foot[i] = placeHeight(p, p.x + x, p.z + z) - 3;
    const [ra, rb] = ring(i), butt = sm(0.33, 0.67, fbm(ra / 13, rb / 13, S + 41, 2)), rib = noise2(ra / 3.4, rb / 3.4, S + 42), gorge = sm(0.24, 0.02, butt), plat = nu > 0.9 ? Math.exp(-(((v - (t.v - 15)) / 3.1) ** 2)) : 0;
    for (let r = 0; r < R; r++) {
      const k = cl(r / (rows - 1)), y0 = foot[i] + (t.top + 0.9 - foot[i]) * k, lay = k * 5.3 + (noise2(ra / 22, rb / 22, S + 44) - 0.5) * 0.7, bench = Math.floor(lay) + sm(0.72, 1, lay - Math.floor(lay));
      let d = 10.4 - bench * 1.55 + (butt - 0.42) * 19 * (1 - 0.3 * k) + (rib - 0.5) * 4.2 + (noise2(ra / 1.7, y0 / 5 + rb / 1.7, S + 45) - 0.5) * 1.5; d += (fbm(ra / 8 + k * 3.1, rb / 8 + k * 4.7, S + 49, 3) - 0.5) * 9 + (noise2(Math.floor(lay) * 5.3 + ra / 5, rb / 5, S + 50) - 0.5) * 3.4; d -= gorge * 7.5 + plat * 15 * (0.55 + 0.45 * k); d = Math.max(-5.2, d);
      let y = y0 + (noise2(ra / 6, rb / 6 + k * 9, S + 46) - 0.5) * 1.1 * Math.sin(k * Math.PI); if (r >= rows - 1) y = t.top + 0.5 + (noise2(ra / 7, rb / 7, S + 47) - 0.5) * 2.1 - plat * 5;
      if (r === rows) { d = Math.max(-3.6, d - 2.2); y += 0.35; } if (r === rows + 1) { d = -8.5; y = t.top + 0.7 - plat * 3; } if (r === rows + 2) { d = -13; y = t.top - 0.9; }
      out[r * W + i] = d; const [px, pz] = capeXZ(p.face, u + nu * d, v + nv * d); pos.set([px, y, pz], (r * W + i) * 3);
    }
  }
  for (let r = 0; r < R; r++) for (let i = 0; i < W; i++) {
    const j = r * W + i; let sum = 0; for (const e of [-3, -2, 2, 3]) sum += out[r * W + (i + e + W) % W]; const y = pos[j * 3 + 1], k = cl(r / (rows - 1)), hollow = cl(out[j] - sum / 4, -4, 3), [ra] = ring(i);
    stone(c, i * step, y, k, hollow, S); const lay = k * 5.3 + (noise2(ra / 22, ring(i)[1] / 22, S + 44) - 0.5) * 0.7, f = lay - Math.floor(lay); if (f > 0.74 && k < 0.97) c.lerp(GREEN, (0.62 - 0.4 * k) * sm(0.42, 0.66, noise2(i * 0.42, Math.floor(lay) * 3.7, S + 48))); if (r >= rows) c.lerp(GREEN, r === rows ? 0.35 : 0.85); c.toArray(col, j * 3);
  }
  return sheet(pos, col, W, R, true);
}
/** 데블스피크의 옆선 — 아래 완만한 비탈, 가운데 층층이 선 사암 벼랑, 꼭대기는 짧은 능선. 골이 꼭대기 한 점으로 모이면 접은 우산처럼 보인다 */
function devilAt(ca: number, sa: number, k: number, r: number, seed: number): number {
  const lay = k * 6.2 + (noise2(ca * 1.6, sa * 1.6, seed + 9) - 0.5) * 0.9, step = (Math.floor(lay) + sm(0.55, 1, lay - Math.floor(lay)) - lay + 0.5) * 0.075 * sm(0.3, 0.5, k);
  const prof = k < 0.4 ? 1 - 0.46 * (k / 0.4) ** 0.9 : k < 0.86 ? 0.54 - 0.41 * ((k - 0.4) / 0.46) : 0.13 - 0.08 * ((k - 0.86) / 0.14);
  const ridge = 1 - Math.abs(noise2(ca * 1.8 + 5 + k * 1.9, sa * 1.8 + 5 - k * 1.4, seed) * 2 - 1), long = 1 + 0.42 * sa * sa * sm(0.25, 0.85, k);
  return r * (prof - step) * long * (0.76 + 0.4 * ridge) + ((fbm(ca * 2.6 + k * 4.2, sa * 2.6 + k * 3.1, seed + 3, 3) - 0.5) * 12 + (noise2(ca * 6 + k * 9, sa * 6 - k * 7, seed + 4) - 0.5) * 3.2) * Math.min(1, (1.12 - k) * 1.9);
}
/** 봉우리 하나 — 산비탈 위에 층층이 앉은 바위 머리. dome 이면 위가 둥글다(라이언스헤드) */
function peak(p: Place, o: { u: number; v: number; r: number; top: number; foot: number }, fine: boolean, seed: number, dome: number): T.BufferGeometry {
  const W = fine ? 64 : 40, R = fine ? 20 : 13, pos = new Float32Array(W * R * 3), col = new Float32Array(W * R * 3), out = new Float32Array(W * R), c = new T.Color();
  for (let r = 0; r < R; r++) for (let i = 0; i < W; i++) {
    const a = i / W * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = r / (R - 1), ridge = 1 - Math.abs(noise2(ca * 2.1 + 5, sa * 2.1 + 5, seed) * 2 - 1), lay = k * 4.6, bench = Math.floor(lay) + sm(0.6, 1, lay - Math.floor(lay));
    const prof = dome ? Math.sqrt(1 - cl((k - 0.5) / 0.5) ** 2) * (1 - 0.55 * Math.min(k, 0.5) / 0.5) : (1 - k) ** 0.8 * 0.9 + (1 - bench / 4.6) * 0.1; let q = o.r * Math.max(0, prof) * (dome ? 0.62 + 0.62 * ridge : 0.46 + 0.86 * ridge ** 1.4) + ((fbm(ca * 3 + k * 2.6, sa * 3 + k * 1.9, seed + 3, 3) - 0.5) * 11 + (noise2(ca * 7 + k * 5, sa * 7, seed + 4) - 0.5) * 3) * Math.min(1, (1 - k) * 2.4) * (dome ? 0.5 : 1); if (!dome) q = Math.max(1.2, devilAt(ca, sa, k, o.r, seed)); if (r === R - 1) q = 0; if (r === 0) q *= 1.12;
    const [x0, z0] = capeXZ(p.face, o.u + ca * q, o.v + sa * q - (dome ? 0 : 7 * k * k)), foot = r === 0 ? Math.min(o.foot - 3, placeHeight(p, p.x + x0, p.z + z0) - 1.5) : o.foot; out[r * W + i] = q; pos.set([x0, foot + (o.top - foot) * k + (dome || r === 0 ? 0 : (noise2(ca * 2.2 + 3, sa * 2.2 + k * 3, seed + 6) - 0.5) * 3.4 * Math.min(1, k * 3)), z0], (r * W + i) * 3);
  }
  for (let r = 0; r < R; r++) for (let i = 0; i < W; i++) { const j = r * W + i, k = r / (R - 1), hollow = cl((out[j] - (out[r * W + (i + 3) % W] + out[r * W + (i + W - 3) % W]) / 2) * 0.8, -3, 3), lay = k * 4.6, f = lay - Math.floor(lay); stone(c, i * 2.4, pos[j * 3 + 1], 1, hollow, seed); c.lerp(GREEN, k < 0.3 ? 0.85 - k * 1.4 : f > 0.62 ? 0.42 : 0.04); c.toArray(col, j * 3); }
  return sheet(pos, col, W, R, true);
}
/** 케이프포인트 — 바다로 뻗은 등줄기. 양옆이 곧장 물로 떨어지는 사암 벼랑 */
function headland(p: Place, fine: boolean): T.BufferGeometry {
  const L = CAPE.head, W = fine ? 62 : 38, J = fine ? 25 : 17, pos = new Float32Array(W * J * 3), col = new Float32Array(W * J * 3), c = new T.Color(), S = p.seed + 60;
  for (let i = 0; i < W; i++) {
    const s = i / (W - 1) * 1.06 * (L.length - 1), n = Math.min(L.length - 2, Math.floor(s)), t = s - n, a = L[n], b = L[n + 1], mix = (q: number) => a[q] + (b[q] - a[q]) * t, prev = L[Math.max(0, n - (t < 0.5 ? 1 : 0))], next = L[Math.min(L.length - 1, n + (t < 0.5 ? 1 : 2))], du = next[0] - prev[0], dv = next[1] - prev[1], q = Math.hypot(du, dv) || 1, tip = sm(L.length - 0.72, L.length - 1.5, s);
    const top = mix(2) * (0.25 + 0.75 * tip) * (0.94 + 0.16 * noise2(s * 3.1, 2, S)), half = mix(3) * (0.35 + 0.65 * tip);
    for (let j = 0; j < J; j++) {
      const e = j / (J - 1) * 2 - 1, m = Math.abs(e), side = Math.sign(e) || 1, crest = sm(0.4, 0.28, m), wall = sm(0.98, 0.34, m); let y = -3.2 + (top + 3.2) * wall ** 0.8; const lay = y / 3.4, bench = (lay - Math.floor(lay) - 0.5) * 0.9, w = half * (m < 0.34 ? m / 0.34 * 0.5 : 0.5 + (m - 0.34) / 0.66 * 0.62) + (1 - crest) * ((fbm(s * 2.6, y * 0.06 + side * 7, S + 1, 3) - 0.5) * 6.4 + bench * 1.1);
      if (m < 0.34) y += (noise2(s * 4, e * 6, S + 3) - 0.5) * 1.6; const [x, z] = capeXZ(p.face, mix(0) - dv / q * side * w, mix(1) + du / q * side * w), k3 = (i + j * W) * 3; pos.set([x, y, z], k3);
      const hollow = (fbm(s * 2.6, y * 0.06 + side * 7, S + 1, 3) - 0.5) * 5 + bench * 1.3; stone(c, s * 26, y, 1, cl(hollow, -3, 2.4), S); if (y < 1.6) c.lerp(DEEPC, 0.6 * sm(1.6, 0.2, y)); if (m < 0.36) c.lerp(GREEN, 0.72); else if (bench > 0.24) c.lerp(GREEN, 0.3); c.toArray(col, k3);
    }
  }
  return sheet(pos, col, W, J, false);
}
/** 볼더스의 화강암 — 둥글게 닳은 큰 바위. 물이 닿는 띠는 검고 위에는 주황 이끼가 앉는다 */
function boulder(k: Lit, x: number, y: number, z: number, r: number, seed: number, det: number) {
  const g = lumpy(r, seed, det), q = noise2(seed, 3, 9), lo = C(0x8d8172), hi = C(0xc9bba4), wet = C(0x3f3a35);
  k.solid.as("rock").add(g, (v, n) => { const m = noise2(v.x * 1.1 + seed, v.z * 1.1 + v.y * 0.8, 17), c = lo.clone().lerp(hi, cl(0.3 + n.y * 0.42 + (m - 0.5) * 0.7)); if (v.y > 1.4 && n.y > 0.3) c.lerp(LICHEN, sm(0.6, 0.8, noise2(v.x * 0.7, v.z * 0.7, seed)) * 0.55); return c.lerp(wet, sm(1.15, 0.35, v.y) * 0.8); }, { p: [x, y, z], r: [0, seed * 2.4, (q - 0.5) * 0.5], s: [1.12, 0.74 + q * 0.2, 0.9] }).as(null);
}
/** 줄무늬 탈의실 한 채 — 앞이 +u 를 본다 */
function hut(k: Lit, w: number, h: number, wall: number, trim: number, roof: number) {
  const s = k.solid, R = h + w * 0.42; for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(0.16, 0.9, 0.16, 0x7d6c58, { p: [a * (w / 2 - 0.15), -0.1, b * (w / 2 - 0.15)] });
  s.as("paint").box(w, h, w, wall, { p: [0, 0.3 + h / 2, 0] }); const tri = new T.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, R - h); s.add(new T.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }), wall, { p: [0, 0.3 + h, -w / 2] });
  const len = Math.hypot(w / 2 + 0.22, R - h + 0.16), tilt = Math.atan2(R - h, w / 2); for (const a of [-1, 1]) s.box(len, 0.1, w + 0.44, roof, { p: [a * (w / 4 + 0.03), 0.36 + h + (R - h) / 2, 0], r: [0, 0, -a * tilt] });
  s.box(w * 0.46, h * 0.76, 0.08, trim, { p: [0, 0.34 + h * 0.38, w / 2 + 0.03] }).box(w * 0.36, h * 0.68, 0.06, wall, { p: [0, 0.34 + h * 0.36, w / 2 + 0.07] }); for (const a of [-1, 1]) s.box(0.13, h, 0.1, trim, { p: [a * (w / 2 - 0.05), 0.3 + h / 2, w / 2 + 0.02] });
  s.as("wood").box(w * 0.6, 0.12, 0.5, 0xb79b74, { p: [0, 0.14, w / 2 + 0.3] }).box(w * 0.6, 0.12, 0.5, 0xb79b74, { p: [0, -0.16, w / 2 + 0.7] }).as(null);
}
/** 사이먼스타운의 흰 집 — 양철 지붕과 앞 툇마루 */
function villa(k: Lit, w: number, roof: number, i: number) {
  const s = k.solid, h = 2.9, d = 4.6; s.as("plaster").box(w, 3.4, d, 0x9a9184, { p: [0, -1.4, 0] }).box(w, h, d, i % 3 ? 0xf2eee4 : 0xe9dcc0, { p: [0, 0.3 + h / 2, 0] });
  const t = new T.Shape(); t.moveTo(-d / 2 - 0.35, 0); t.lineTo(d / 2 + 0.35, 0); t.lineTo(0, 1.75); s.as("metal").add(new T.ExtrudeGeometry(t, { depth: w + 0.6, bevelEnabled: false }), roof, { p: [-w / 2 - 0.3, 0.3 + h, 0], r: [0, Math.PI / 2, 0] }).box(w, 0.09, 1.7, roof, { p: [0, 2.72, d / 2 + 0.8], r: [0.16, 0, 0] }).as("paint");
  for (let j = 0; j < 4; j++) s.box(0.11, 2.4, 0.11, 0xf7f5ee, { p: [-w / 2 + 0.1 + j * (w - 0.2) / 3, 1.4, d / 2 + 1.55] }); s.as("window"); for (const x of [-0.3, 0.3]) s.box(w * 0.17, 1.15, 0.07, 0x2b3a44, { p: [x * w, 1.75, d / 2 + 0.03] }); s.as("wood").box(0.9, 2.1, 0.08, 0x5a3f2c, { p: [0, 1.35, d / 2 + 0.03] }).as(null); k.glow.box(w * 0.12, 0.8, 0.04, 0xffdf9c, { p: [-0.3 * w, 1.75, d / 2 + 0.08] });
}
/** 등대 — 흰 탑 · 빨간 갓. 불빛 높이를 돌려준다 */
function tower(k: Lit, h: number, r: number): number {
  k.solid.as("plaster").cyl(r * 1.5, r * 1.4, 0.7, 14, 0xd9d3c6, { p: [0, 0.2, 0] }).cyl(r, r * 0.82, h, 14, 0xf6f3ea, { p: [0, 0.5 + h / 2, 0] }).as("metal").cyl(r * 1.22, r * 1.22, 0.16, 14, 0x3b3f42, { p: [0, h + 0.55, 0] }).cyl(r * 0.78, r * 0.2, 0.8, 12, 0xc23a2c, { p: [0, h + 2.35, 0] }).as("window").cyl(r * 0.66, r * 0.66, 1.3, 10, 0x9fc4cc, { p: [0, h + 1.3, 0] }).as(null); k.glow.ball(r * 0.36, 0xfff0b8, { p: [0, h + 1.3, 0] }, 8); return h + 1.3;
}
/** 아프리카펭귄 한 마리(선 키 h) — 가까이 온 배에서만 형태가 보인다 */
function penguin(k: Lit, h: number) { const s = k.solid; s.as("skin").add(new T.SphereGeometry(0.5, 7, 5), (v, n) => (n.z > 0.35 ? 0xf3f1ea : 0x1d1f22), { p: [0, h * 0.42, 0], s: [h * 0.4, h * 0.78, h * 0.4] }).add(new T.SphereGeometry(0.5, 5, 4), 0x1d1f22, { p: [0, h * 0.87, h * 0.03], s: [h * 0.26, h * 0.27, h * 0.3] }).add(new T.ConeGeometry(0.05 * h, 0.2 * h, 4), 0x26262a, { p: [0, h * 0.86, h * 0.24], r: [Math.PI / 2, 0, 0] }).as(null); }
/** 물개 한 마리 — 배를 깔고 고개를 든 덩어리 */
function seal(k: Lit, l: number, up: number) { k.solid.as("skin").add(new T.SphereGeometry(0.5, 7, 4), 0x3a2f27, { p: [0, l * 0.13, 0], s: [l, l * 0.3, l * 0.34] }).add(new T.SphereGeometry(0.5, 5, 4), 0x453729, { p: [l * 0.44, l * (0.2 + up * 0.18), 0], r: [0, 0, 0.5 + up * 0.5], s: [l * 0.36, l * 0.2, l * 0.2] }).as(null); }
/** 섬 한 채를 다 짓는다 — 큰 바위는 따로 돌려준다(벼랑 재질), 나머지는 k 에 담는다 */
export function cape(p: Place, k: Lit, fine: boolean, set: (x: number, y: number, z: number, ry: number, s?: number) => void, boat: (hull: number, i: number) => void): { rocks: T.BufferGeometry[]; lamp: { x: number; y: number; z: number } } {
  const rnd = rngOf(p.seed * 733 + 5), H = (u: number, v: number) => { const [x, z] = capeXZ(p.face, u, v); return placeHeight(p, p.x + x, p.z + z); }, home = () => set(0, 0, 0, 0);
  /** 물가를 앞에서부터 훑어 높이 h 가 처음 나오는 u */
  const shore = (v: number, h: number, from = 134) => { let u = from; while (u > 30 && H(u, v) < h) u -= 0.5; return u; };
  /** (u, v) 에 세우고 앞(+z)이 바다를 보게 한다. turn 만큼 더 돈다 */
  const stand = (u: number, v: number, y: number, turn = 0, s = 1) => { const [x, z] = capeXZ(p.face, u, v); set(x, y, z, -p.face + Math.PI / 2 + turn, s); };
  const rocks = [table(p, fine), peak(p, { ...CAPE.devil, r: CAPE.devil.r * 0.84 }, fine, p.seed + 71, 0), peak(p, { ...CAPE.lion, r: CAPE.lion.r * 0.74 }, fine, p.seed + 83, 1), headland(p, fine)];
  // 볼더스 — 왼쪽 앞 물가에 무더기로 모인 바위, 사이사이가 작은 모래 만
  home(); const put: [number, number, number][] = []; const drop = (u: number, v: number, r: number, sink: number, det: number) => { if (put.some(([a, b, q]) => Math.hypot(a - u, b - v) < (q + r) * 0.62)) return; put.push([u, v, r]); const [x, z] = capeXZ(p.face, u, v); boulder(k, x, H(u, v) + r * sink, z, r, put.length * 1.73 + 2, det); };
  for (const [v, n] of [[-66, 7], [-51, 9], [-35, 9], [-20, 8], [-7, 5]] as const) for (let i = 0; i < n; i++) { const vv = v + (rnd() - 0.5) * 7.5, uu = shore(vv, 0.2) + (rnd() - 0.42) * 15; drop(uu, vv, 1.5 + rnd() ** 2 * 2.7, 0.26, 2); }
  for (let i = 0; i < 18; i++) { const vv = -60 + rnd() * 58, uu = shore(vv, 0.3) + (rnd() - 0.35) * 18; drop(uu, vv, 0.6 + rnd() * 0.9, 0.22, 1); }
  for (let i = 0; i < 12; i++) { const vv = 108 + rnd() * 30, uu = shore(vv, 0.1) + (rnd() - 0.4) * 9; drop(uu, vv, 1 + rnd() * 1.7, 0.2, 1); }
  // 뮤젠버그 — 넷씩 두 줄, 모래 위 여덟 채. 세인트제임스 — 그 옆 바위 웅덩이와 작은 탈의실
  const PAINT = [[0xd6402f, 0xf7f3e8, 0x2f6fb0], [0xf2c22e, 0xf7f3e8, 0xc8372c], [0x2f7fc4, 0xf7f3e8, 0xe9b72c], [0x3f9e5a, 0xf7f3e8, 0xd6402f], [0xe9712c, 0xf7f3e8, 0x2f7fc4], [0x2b4fa0, 0xf3d24a, 0xc8372c], [0xd8473a, 0xf3d24a, 0x3f9e5a], [0x38a3a5, 0xf7f3e8, 0xe9712c]] as const;
  for (let i = 0; i < 8; i++) { const v = 9 + i * 4.05 + (i > 3 ? 4.6 : 0), u = shore(v, 1.15); stand(u, v, H(u, v) + 0.5, (rnd() - 0.5) * 0.06, 1.18); hut(k, 2.6, 2.7, PAINT[i][0], PAINT[i][1], PAINT[i][2]); }
  for (let i = 0; i < 6; i++) { const v = 54 + i * 2.7, u = shore(v, 2.3); stand(u, v, H(u, v) + 0.4, 0.1); hut(k, 1.9, 2.2, PAINT[(i * 3 + 1) % 8][0], 0xf7f3e8, PAINT[(i * 3 + 2) % 8][2]); }
  { const v = 60, u = shore(v, 0.1) + 5; stand(u, v, 0.35, 0.05); k.solid.as("rock"); for (const [x, z, w, d] of [[0, 6, 22, 1.1], [-10.6, 0, 1.1, 12], [10.6, 0, 1.1, 12]] as const) k.solid.box(w, 1.7, d, 0x8f877a, { p: [x, -0.35, z] }).box(w + 0.1, 0.14, d + 0.12, 0xc4baa6, { p: [x, 0.52, z] }); k.solid.as("window").box(20.4, 0.05, 11, 0x4f8f8c, { p: [0, 0.22, 0.2] }).as(null); }
  // 펭귄 길 — 덤불에서 바위 사이로 내려오는 나무 널길과 전망 마루
  { const L: [number, number][] = [[84, -46], [90, -40], [96, -33], [102, -30]]; for (let i = 0; i < L.length - 1; i++) { const [a, b] = [L[i], L[i + 1]], n = 9; for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t, y = Math.max(H(a[0], a[1]), H(b[0], b[1]), 2.4) + 0.9 - i * 0.5, turn = -Math.atan2(b[1] - a[1], b[0] - a[0]); stand(u, v, y, turn); k.solid.as("wood").box(1.7, 0.1, 0.74, j % 2 ? 0xa58a66 : 0x97805f); if (j % 3 === 0) for (const s of [-0.85, 0.85]) k.solid.box(0.1, 3.6, 0.1, 0x7d6a50, { p: [s, -0.7, 0] }); for (const s of [-0.85, 0.85]) k.solid.box(0.07, 0.08, 0.98, 0x8b7558, { p: [s, 1.02, 0] }); } }
    const [u, v] = L[L.length - 1], y = Math.max(H(u, v), 2.4) + 0.4; stand(u + 1.6, v, y); k.solid.box(5.4, 0.14, 4.2, 0xa58a66); for (const s of [-2.6, -0.9, 0.9, 2.6]) k.solid.box(0.12, 3.4, 0.12, 0x7d6a50, { p: [s, -0.6, 2] }); k.solid.box(5.4, 0.1, 0.1, 0x8b7558, { p: [0, 1.05, 2] }).box(5.4, 0.08, 0.08, 0x8b7558, { p: [0, 0.6, 2] }).as(null); }
  for (let i = 0; i < 28; i++) { const v = [-43, -27.5, -13.5][i % 3] + (rnd() - 0.5) * 8, u = shore(v, 0.25) - rnd() * 7; stand(u, v, H(u, v) - 0.02, (rnd() - 0.5) * 4.4, 1); penguin(k, 1.02 + rnd() * 0.18); }
  // 사이먼스타운 · 칼크베이 — 비탈의 흰 집과 작은 포구
  for (let i = 0, t = 0; i < 16 && t < 260; t++) { const v = 34 + rnd() ** 1.3 * 78, u = shore(v, 4.6 + rnd() * 8), y = H(u, v); if (y > 17 || Math.abs(H(u - 4, v) - y) > 3.4 || put.some(([a, b]) => Math.hypot(a - u, b - v) < 8)) continue; put.push([u, v, 0]); stand(u, v, y + 0.3, (rnd() - 0.5) * 0.3, 1.06); villa(k, 6.4 + rnd() * 2.4, [0x7f8a8c, 0xa5463a, 0x5f7a6a, 0x8d9698][i % 4], i); i++; }
  { const v0 = 98, u0 = shore(v0, 0.4); home(); for (let i = 0; i < 22; i++) { const t = i / 21, u = u0 + t * 20, v = v0 + Math.sin(t * 1.5) * -7, [x, z] = capeXZ(p.face, u, v); k.solid.as("rock").slab(4.2, 3.4, 2.6, 0.24, i % 2 ? 0x9b9284 : 0xa8a092, { p: [x, 0.1, z], r: [0, -p.face + (rnd() - 0.5) * 0.3, 0] }); } const [x, z] = capeXZ(p.face, u0 + 20, v0 - 7); set(x, 1.7, z, 0, 0.8); tower(k, 5.2, 0.85);
    for (let i = 0; i < 4; i++) { stand(u0 + 5 + i * 3.6, v0 - 8 - (i % 2) * 3.4, 0.1, Math.PI / 2 + 0.15); boat([0xc8372c, 0x3f9a62, 0xe6b531, 0x2f6fb0][i], i); } }
  // 케이프포인트 등대 — 봉우리 위의 옛 등대와 끝자락의 새 등대
  const [ou, ov, oh] = CAPE.head[2], [ox, oz] = capeXZ(p.face, ou, ov); set(ox, oh - 0.9, oz, 0, 1.25); const top = tower(k, 6.4, 1.25) * 1.25 + oh - 0.9; const [nu, nv, nh] = CAPE.head[4], [nx, nz] = capeXZ(p.face, nu, nv); set(nx, nh - 1, nz, 0, 0.9); tower(k, 3.4, 1.1);
  // 물개섬 — 민둥 화강암 등판에 빼곡한 물개
  home(); const sl = CAPE.seal; for (let i = 0; i < 9; i++) { const v = sl.v + (i / 8 - 0.5) * sl.hv * 1.7, u = sl.u + (rnd() - 0.5) * 3.4, [x, z] = capeXZ(p.face, u, v), r = 4.6 + Math.sin(i / 8 * Math.PI) * 2.6; boulder(k, x, -r * 0.24 + 0.5, z, r, 60 + i, 2); }
  for (let i = 0; i < 26; i++) { const v = sl.v + (rnd() - 0.5) * sl.hv * 1.5, u = sl.u + (rnd() - 0.5) * 7, [x, z] = capeXZ(p.face, u, v), q = 1 - ((v - sl.v) / (sl.hv * 0.95)) ** 2; if (q < 0.2) continue; set(x, 2.1 + q * 1.5 - ((u - sl.u) / 5) ** 2 * 1.2, z, rnd() * 6.28, 0.9 + rnd() * 0.35); seal(k, 1.9, rnd()); }
  home(); return { rocks, lamp: { x: ox, y: top, z: oz } };
}
