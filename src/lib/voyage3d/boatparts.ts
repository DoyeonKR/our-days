/* 배의 부품 — 선체 겉판 · 뱃전 · 창을 뚫은 벽 · 지붕 · 난간 · 갑판 장비. 배 열세 척(boats.ts · fleet.ts)이 같이 쓴다. 앞 +X · 위 +Y · 오른쪽 +Z.
   장난감처럼 보이던 까닭 넷을 여기서 푼다: 칠 경계가 번짐(띠마다 따로 짠다) · 뱃전에 두께가 없음(안벽과 덮개) · 창이 벽 위의 네모(구멍을 뚫고 유리를 안으로 물린다) · 모서리가 칼날(둥글린 덩어리). */
import * as T from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, deckPlanks, hullDeck, hullHalf, type HullSpec, type Tint } from "./kit.ts";

export type P3 = readonly [number, number, number];
/** rail — 뱃전 난간만 따로 모으는 통 [-z 쪽, +z 쪽]. 내가 탄 배만 쓴다(잡은 장면에서 낚시하는 쪽 난간을 내린다). 멀리 다니는 배는 null — 뱃몸에 붙여 짓는다 */
export type B = { solid: Kit; glow: Kit; glass: Kit; rail?: readonly [Kit, Kit] | null };
export const PANE = 0x9fd4ea, STEEL = 0xdfe4e7, RUBBER = 0x24262a, ROPE = 0xd8c69a;
const geo = (pos: number[], idx: number[]) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
const smooth = (g: T.BufferGeometry) => { g.computeVertexNormals(); return g; };
const crisp = (g: T.BufferGeometry, a = 0.62) => { const q = toCreasedNormals(g, a); if (q !== g) g.dispose(); return q; };
/** 격자를 잇는 삼각형 — 줄마다 m 점 */
const weave = (n: number, m: number, loop = false) => { const idx: number[] = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < (loop ? m : m - 1); j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; idx.push(a, b, c, b, d, c); } return idx; };

/* ── 선체 ── */
const rake = (o: HullSpec, t: number) => Math.max(0, (t - 0.8) / 0.2) * o.sheer * 0.9;
/** 겉판 위의 한 점 — t 앞뒤(0 꽁무니 ~ 1 뱃머리) · a 물밑 0 ~ 뱃전 1 · s 좌우. 뱃머리로 갈수록 물금이 가늘고 위가 벌어진다 */
export function hullAt(o: HullSpec, t: number, a: number, s: number): [number, number, number] {
  const top = hullDeck(o, t), rise = Math.max(0, (t - 0.62) / 0.38) ** 2, bot = -o.keel * (1 - rise * 0.9), y = bot + (top - bot) * a ** 1.7, bow = Math.max(0, (t - 0.5) / 0.5), f = (o.flare ?? 0.22) * (1 + bow);
  return [(t - 0.5) * o.len + rake(o, t) * (y - bot) / Math.max(0.1, top - bot), y, s * hullHalf(o, t) * Math.min(1, a ** (0.5 + 0.5 * bow * bow)) * (1 - f * (1 - a))];
}
const level = (o: HullSpec, t: number, y: number) => { const top = hullDeck(o, t), rise = Math.max(0, (t - 0.62) / 0.38) ** 2, bot = -o.keel * (1 - rise * 0.9); return Math.max(0, Math.min(1, (y - bot) / (top - bot))) ** (1 / 1.7); };
/** 높이 y 의 겉판 자리(좌우 s) — 현창 · 방현대를 붙일 때 */
export const hullSide = (o: HullSpec, x: number, y: number, s: number) => { const t = x / o.len + 0.5; return hullAt(o, t, level(o, t, y), s); };
/** 칠 띠 하나 — to 위 끝(물높이 기준 숫자 · 뱃전에서 잰 깊이는 함수로). lap 은 겹쳐 댄 널판의 턱 */
export type Band = { to: number | ((t: number) => number); tint: Tint; rows?: number; lap?: number };
export const below = (o: HullSpec, d: number) => (t: number) => hullDeck(o, t) - d;
/* 감긴 방향(2026-12-31): s > 0 쪽을 뒤집어야 앞면이 밖을 본다. 거꾸로면 법선이 배 안쪽으로 읽혀 칠 광택(matter.ts 의 coat)이 하늘빛을 통째로 비추고, 남색 · 빨강 뱃몸이 전부 허옇게 보인다(voyageboats.test 가 잰다) */
/** 겉판 — 띠마다 따로 짜서 칠 경계가 칼같이 떨어지고, 꽁무니 판도 같은 띠로 막는다 */
export function skin(k: Kit, o: HullSpec, bands: readonly Band[]) {
  const n = o.stations ?? 30, e = 0.004, at = new T.Vector3(), du = new T.Vector3(), da = new T.Vector3(), q = new T.Vector3(), put = (v: T.Vector3, p: readonly number[]) => v.set(p[0], p[1], p[2]); let lo: (t: number) => number = () => 0;
  for (const b of bands) {
    const to = b.to, from = lo, hi = typeof to === "number" ? (t: number) => level(o, t, to) : (t: number) => level(o, t, to(t)), m = b.rows ?? 3;
    for (const s of [-1, 1]) { const pos: number[] = [], nor: number[] = [];
      for (let i = 0; i <= n; i++) { const t = i / n, a0 = Math.min(from(t), hi(t)), a1 = Math.max(a0, hi(t)); for (let j = 0; j <= m; j++) { const v = j / m, a = a0 + (a1 - a0) * v; put(at, hullAt(o, t, a, s)); put(du, hullAt(o, Math.min(1, t + e), a, s)).sub(put(q, hullAt(o, Math.max(0, t - e), a, s))); put(da, hullAt(o, t, Math.min(1, a + e), s)).sub(put(q, hullAt(o, t, Math.max(0.0001, a - e), s))); du.cross(da).normalize(); if (du.z * s < 0) du.negate(); at.addScaledVector(du, (b.lap ?? 0) * (1 - v)); pos.push(at.x, at.y, at.z); nor.push(du.x, du.y, du.z); } }
      const g = geo(pos, weave(n + 1, m + 1)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); if (s > 0) flip(g); k.add(g, b.tint, { along: 0 }); }
    { const pos: number[] = []; const a0 = Math.min(from(0), hi(0)), a1 = hi(0); for (let j = 0; j <= m * 2; j++) { const p = hullAt(o, 0, a0 + (a1 - a0) * j / m / 2, 1); pos.push(p[0], p[1], -p[2], p[0], p[1], p[2]); } k.add(smooth(geo(pos, weave(m * 2 + 1, 2))), b.tint, { along: 2 }); }
    lo = hi;
  }
}
function flip(g: T.BufferGeometry) { const i = g.index!.array; for (let j = 0; j < i.length; j += 3) { const t = i[j]; i[j] = i[j + 1]; i[j + 1] = t; } }
/** 뱃전선 — out 만큼 밖으로, dy 만큼 위로 */
export function sheerLine(o: HullSpec, s: number, t0 = 0, t1 = 1, n = 26, out = 0, dy = 0): P3[] { return Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / n, y = hullDeck(o, t); return [(t - 0.5) * o.len + rake(o, t), y + dy, s * Math.max(0.01, hullHalf(o, t) + out)] as const; }); }
/** 길을 따라 단면을 민다 — 단면은 [옆, 위]. 뱃전 덮개 · 방현대 · 처마 */
export function sweep(k: Kit, path: readonly P3[], cut: readonly (readonly [number, number])[], tint: Tint, soft = false) {
  const pos: number[] = [], A = new T.Vector3(), Z = new T.Vector3(), S = new T.Vector3(), U = new T.Vector3(), Y = new T.Vector3(0, 1, 0), n = path.length, m = cut.length;
  for (let i = 0; i < n; i++) { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]; A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(A, Math.abs(A.y) > 0.97 ? Z.set(1, 0, 0) : Y).normalize(); U.crossVectors(S, A); for (const [x, y] of cut) pos.push(path[i][0] + S.x * x + U.x * y, path[i][1] + S.y * x + U.y * y, path[i][2] + S.z * x + U.z * y); }
  const idx = weave(n, m, true); for (let j = 1; j < m - 1; j++) idx.push(0, j + 1, j, (n - 1) * m, (n - 1) * m + j, (n - 1) * m + j + 1); for (let j = 0; j < idx.length; j += 3) { const t = idx[j]; idx[j] = idx[j + 1]; idx[j + 1] = t; }
  const g = geo(pos, idx); return k.add(soft ? smooth(g) : crisp(g), tint);
}
const circle = (r: number, n: number) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r] as const);
export const tube = (k: Kit, path: readonly P3[], r: number, tint: Tint, seg = 6) => sweep(k, path, circle(r, seg), tint, true);
const bar = (w: number, h: number, up = 0): [number, number][] => { const c = Math.min(w, h) * 0.22, x = w / 2, y = h / 2; return [[-x, up - y + c], [-x + c, up - y], [x - c, up - y], [x, up - y + c], [x, up + y - c], [x - c, up + y], [-x + c, up + y], [-x, up + y - c]]; };
/** 뱃전 — 안벽과 덮개. 뱃몸에 두께가 생긴다 */
export function bulwark(k: Kit, o: HullSpec, inner: Tint, cap: Tint, w = 0.12, h = 0.05, th = 0.06) {
  const n = o.stations ?? 30, deep = (o.inset ?? 0.1) + 0.01;
  for (const s of [-1, 1]) { const pos: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, y = hullDeck(o, t), hw = Math.max(0.004, hullHalf(o, t) - th), q = hullAt(o, t, level(o, t, y - deep), 1), x = (t - 0.5) * o.len; pos.push(q[0], y - deep, s * Math.max(0.004, q[2] - th), x + rake(o, t), y, s * hw); } const g = geo(pos, weave(n + 1, 2)); if (s > 0) flip(g); k.add(smooth(g), inner, { along: 0 }); sweep(k, sheerLine(o, s, 0, 1, n, -th / 2 + 0.012), bar(w, h, 0.006), cap); }
  const a = hullHalf(o, 0), y = hullDeck(o, 0), x = -o.len / 2; const lo = hullAt(o, 0, level(o, 0, y - deep), 1)[2] - 0.012, hi = a - 0.012; k.add(smooth(geo([x + th, y - deep, -lo, x + th, y - deep, lo, x + th, y, -hi, x + th, y, hi], [0, 1, 2, 1, 3, 2])), inner); sweep(k, [[x + th / 2 - 0.012, y, -a], [x + th / 2 - 0.012, y, a]], bar(w, h, 0.008), cap);
}
/** 갑판 — 겉판 안쪽에 딱 맞는다(예전엔 뱃전 너비 그대로라 벌어진 뱃전 밖으로 12cm 삐져나왔다). wood 면 널판을 깐다 */
export function floor(k: Kit, o: HullSpec, under: Tint, wood?: Tint, wide = 0.16) {
  const n = o.stations ?? 30, ins = o.inset ?? 0.1, half = (t: number) => Math.max(0.004, hullAt(o, t, level(o, t, hullDeck(o, t) - ins), 1)[2] - 0.02), pos: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, q = hullAt(o, t, level(o, t, hullDeck(o, t) - ins), 1); pos.push(q[0], hullDeck(o, t) - ins, -half(t), q[0], hullDeck(o, t) - ins, half(t)); }
  const idx: number[] = []; for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } k.add(smooth(geo(pos, idx)), under, { along: 0 }); if (wood !== undefined) k.as("wood").add(deckPlanks({ ...o, stations: n }, wide, half), wood, { along: 0 }).as(null);
}
/** 갑판 높이(널판 윗면) */
export const deckY = (o: HullSpec, x: number) => hullDeck(o, x / o.len + 0.5) - (o.inset ?? 0.1) + 0.016;
/** 바닥에 칠한 띠 — 안쪽 점과 바깥 점을 이어 간다(늘 위를 본다) */
export function decal(k: Kit, n: number, f: (u: number) => [P3, P3], tint: Tint) { const pos: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const [a, b] = f(i / n); pos.push(...a, ...b); if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } const g = geo(pos, idx); g.computeVertexNormals(); const N = g.attributes.normal as T.BufferAttribute; if (N.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); } k.add(g, tint); }
/** 겉판에 바로 앉는 자리 — 벌어진 뱃전의 기울기까지 맞춘다(수직으로 박으면 반이 파묻힌다). z 축이 바깥 */
const onHull = (o: HullSpec, x: number, y: number, s: number) => { const at = (dx: number, dy: number) => new T.Vector3(...hullSide(o, x + dx, y + dy, s)), U = at(0.05, 0).sub(at(-0.05, 0)).normalize(), W = at(0, 0.05).sub(at(0, -0.05)).normalize(), n = U.clone().cross(W).normalize(); if (n.z * s < 0) { n.negate(); U.negate(); } W.crossVectors(n, U); return new T.Matrix4().makeBasis(U, W, n).setPosition(at(0, 0)); };
/** 현창 — 쇠테와 유리 */
export function port(b: B, o: HullSpec, x: number, y: number, s: number, r = 0.14) { const m = onHull(o, x, y, s), q = new T.Matrix4().makeRotationX(Math.PI / 2); b.solid.as("metal").add(new T.LatheGeometry([[r * 0.96, 0.004], [r * 1.02, 0.024], [r * 1.2, 0.02], [r * 1.26, -0.01]].map(([u, v]) => new T.Vector2(u, v)), 14), 0xa9afb4, m.clone().multiply(q)).as(null); b.glow.add(new T.CircleGeometry(r, 14).translate(0, 0, 0.006), PANE, m); }
/** 배 이름 — 겉판에 용접한 돋을새김 글자. face 0 이면 옆(s), 1 이면 꽁무니 판 */
const GLYPH: Record<string, readonly (readonly (readonly [number, number])[])[]> = { H: [[[0, 0], [0, 1]], [[0.6, 0], [0.6, 1]], [[0, 0.52], [0.6, 0.52]]], A: [[[0, 0], [0.32, 1], [0.64, 0]], [[0.12, 0.34], [0.52, 0.34]]], R: [[[0, 0], [0, 1], [0.4, 1], [0.58, 0.86], [0.58, 0.66], [0.4, 0.52], [0, 0.52]], [[0.3, 0.52], [0.6, 0]]], U: [[[0, 1], [0, 0.22], [0.14, 0.03], [0.46, 0.03], [0.6, 0.22], [0.6, 1]]] };
export function mark(k: Kit, o: HullSpec, x: number, y: number, h: number, tint: Tint, stern = false) { const text = "HARU", gap = 0.92 * h, W = gap * text.length - 0.3 * h; const was = k.coarse; k.coarse = 0; k.as("paint"); for (const s of stern ? [1] : [-1, 1]) [...text].forEach((c, i) => { for (const line of GLYPH[c]) { const pts: P3[] = []; for (let j = 0; j < line.length; j++) { const [u, v] = line[j], d = i * gap + u * h - W / 2; if (stern) pts.push([-o.len / 2 - 0.004, y + v * h, d]); else { const p = hullSide(o, x + s * d, y + v * h, s); pts.push([p[0], p[1], p[2] + s * 0.004]); } } tube(k, pts, h * 0.062, tint, 4); } }); k.as(null); k.coarse = was; }
/** 물때 — 물금 위가 어둡고 누렇게 물들며 군데군데 흘러내린다 */
export const weather = (tint: number, y0 = 0.1, h = 0.55, deep = 0.2) => { const a = new T.Color(tint), b = new T.Color(0x6d6a52), q = new T.Color(); return (p: T.Vector3) => { const n = Math.sin(p.x * 5.3 + p.z) * Math.sin(p.x * 2.1 + 1.3), f = Math.max(0, 1 - (p.y - y0) / (h * (1 + 0.5 * n))); return q.copy(a).lerp(b, Math.min(0.5, deep * 1.6 * f * f + 0.025 * (1 + n))); }; };
/** 방현대 — 뱃전 d 아래를 도는 굵은 띠 */
export const rubRail = (k: Kit, o: HullSpec, d: number, w: number, h: number, tint: Tint, t0 = 0.004, t1 = 0.99) => { for (const s of [-1, 1]) { const n = 26; sweep(k, Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / n, p = hullAt(o, t, level(o, t, hullDeck(o, t) - d), s); return [p[0], p[1], p[2] + s * w * 0.3] as const; }), bar(w, h), tint); } };

/* ── 덩어리 ── */
/** 모서리를 굴린 덩어리 — 바닥 w(x) × d(z) · 모서리 r, 높이마다 [y, 안으로, 앞으로]. 지붕 · 방석 · 엔진 덮개 · 함 */
export function loft(k: Kit, w: number, d: number, r: number, rows: readonly (readonly [number, number, number?])[], tint: Tint, o: Parameters<Kit["add"]>[2] = {}, seg = 3, crease = 0.62) {
  const pos: number[] = [], m = 4 * (seg + 1), n = rows.length;
  for (const [y, inn, dx = 0] of rows) { const hw = Math.max(0.004, w / 2 - inn), hd = Math.max(0.004, d / 2 - inn), q = Math.min(Math.max(0.003, r - inn * 0.6), hw, hd); for (let c = 0; c < 4; c++) for (let j = 0; j <= seg; j++) { const a = (c + j / seg) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1; pos.push(sx * (hw - q) + Math.cos(a) * q + dx, y, sz * (hd - q) + Math.sin(a) * q); } }
  const idx = weave(n, m, true), c0 = pos.length / 3; pos.push(rows[0][2] ?? 0, rows[0][0], 0, rows[n - 1][2] ?? 0, rows[n - 1][0], 0); for (let j = 0; j < idx.length; j += 3) { const t = idx[j]; idx[j] = idx[j + 1]; idx[j + 1] = t; }
  for (let j = 0; j < m; j++) { const b = (j + 1) % m; idx.push(c0, j, b, c0 + 1, (n - 1) * m + b, (n - 1) * m + j); } for (let j = 0; j < idx.length; j += 3) { const t = idx[j]; idx[j] = idx[j + 1]; idx[j + 1] = t; }
  // 바깥을 보게 — 위 · 옆의 감는 방향을 한 번에 맞춘다
  const g = geo(pos, idx), vol = (() => { let v = 0; const p = (i: number) => new T.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); for (let j = 0; j < idx.length; j += 3) v += p(idx[j]).dot(p(idx[j + 1]).cross(p(idx[j + 2]))); return v; })(); if (vol < 0) flip(g);
  return k.add(crisp(g, crease), tint, o);
}
/** 둥글린 판 · 상자의 높이 줄 — 아래 y0 위 y1 모서리 b */
export const puff = (y0: number, y1: number, b: number): [number, number][] => [[y0, b], [y0 + b * 0.3, b * 0.3], [y0 + b, 0], [y1 - b, 0], [y1 - b * 0.3, b * 0.3], [y1, b]];
export const block = (k: Kit, w: number, h: number, d: number, b: number, tint: Tint, p: P3, r: P3 = [0, 0, 0], corner = b * 1.6) => loft(k, w, d, corner, puff(-h / 2, h / 2, b), tint, { p, r });

/* ── 벽과 창 ── */
export type Win = { u: number; v: number; w: number; h: number; r?: number };
/** 벽 폭 W 에 창 n 개를 고르게 — v 는 벽 아래에서 잰 높이 */
export const row = (n: number, W: number, v: number, h: number, edge = 0.16, gap = 0.12, r = 0.06): Win[] => { const w = (W - edge * 2 - gap * (n - 1)) / n; return Array.from({ length: n }, (_, i) => ({ u: edge + i * (w + gap), v, w, h, r })); };
const rounded = <S extends T.Path>(s: S, x: number, y: number, w: number, h: number, r: number): S => { const q = Math.min(r, w / 2.01, h / 2.01); s.moveTo(x + q, y); s.lineTo(x + w - q, y); s.quadraticCurveTo(x + w, y, x + w, y + q); s.lineTo(x + w, y + h - q); s.quadraticCurveTo(x + w, y + h, x + w - q, y + h); s.lineTo(x + q, y + h); s.quadraticCurveTo(x, y + h, x, y + h - q); s.lineTo(x, y + q); s.quadraticCurveTo(x, y, x + q, y); return s; };
/** 창을 뚫은 벽 한 장 — 바깥에서 보아 왼아래 · 오른아래 · 오른위 · 왼위. 유리는 벽 안으로 물리고 둘레에 테를 두른다 */
export function wall(b: B, c: readonly [P3, P3, P3, P3], wins: readonly Win[], tint: Tint, o: { t?: number; trim?: Tint; pane?: number } = {}) {
  const [A, R, S, L] = c.map((p) => new T.Vector3(...p)), W = A.distanceTo(R), H = A.distanceTo(L), t = o.t ?? 0.07, nn = R.clone().sub(A).cross(L.clone().sub(A)).normalize(), p0 = new T.Vector3(), p1 = new T.Vector3();
  const bend = (g: T.BufferGeometry, off: number) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / W, v = p.getY(i) / H, z = p.getZ(i); p0.copy(A).lerp(R, u); p1.copy(L).lerp(S, u); p0.lerp(p1, v).addScaledVector(nn, z + off); p.setXYZ(i, p0.x, p0.y, p0.z); } g.deleteAttribute("uv"); g.deleteAttribute("normal"); g.computeVertexNormals(); return g; };
  const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, H); s.lineTo(0, H); s.lineTo(0, 0); for (const w of wins) s.holes.push(rounded(new T.Path(), w.u, w.v, w.w, w.h, w.r ?? 0.05)); const ex = (q: T.Shape, depth: number) => new T.ExtrudeGeometry(q, { depth, bevelEnabled: false, curveSegments: 3 });
  b.solid.add(bend(ex(s, t), -t), tint);
  for (const w of wins) { const r = w.r ?? 0.05, e = 0.028, q = rounded(new T.Shape(), w.u - e, w.v - e, w.w + e * 2, w.h + e * 2, r + e); q.holes.push(rounded(new T.Path(), w.u, w.v, w.w, w.h, r)); b.solid.as("rubber").add(bend(ex(q, 0.02), -0.004), o.trim ?? 0x3a3f45).as(null); const g = new T.PlaneGeometry(w.w + 0.02, w.h + 0.02); g.translate(w.u + w.w / 2, w.v + w.h / 2, 0); b.glow.add(bend(g.toNonIndexed(), -t * 0.62), o.pane ?? PANE); }
}
export type House = { x0: number; x1: number; y0: number; y1: number; z: number; /** 앞 · 뒤 벽이 뒤로 · 앞으로 눕는 만큼, 옆벽이 안으로 눕는 만큼 */ front?: number; back?: number; lean?: number; sides?: readonly Win[]; fore?: readonly Win[]; aft?: readonly Win[]; tint: Tint; trim?: Tint; corner?: number };
/** 선실 — 네 벽과 둥근 기둥. 지붕은 roof 로 따로 덮는다 */
export function house(b: B, h: House) {
  const { x0, x1, y0, y1, z } = h, f = h.front ?? 0, a = h.back ?? 0, l = h.lean ?? 0, q = { trim: h.trim }, P = (x: number, y: number, s: number): P3 => y === y0 ? [x, y, s * z] : [x === x1 ? x1 - f : x0 + a, y, s * (z - l)];
  wall(b, [P(x0, y0, 1), P(x1, y0, 1), P(x1, y1, 1), P(x0, y1, 1)], h.sides ?? [], h.tint, q); const L = Math.hypot(x1 - x0); wall(b, [P(x1, y0, -1), P(x0, y0, -1), P(x0, y1, -1), P(x1, y1, -1)], (h.sides ?? []).map((w) => ({ ...w, u: L - w.u - w.w })), h.tint, q);
  wall(b, [P(x1, y0, 1), P(x1, y0, -1), P(x1, y1, -1), P(x1, y1, 1)], h.fore ?? [], h.tint, q); wall(b, [P(x0, y0, -1), P(x0, y0, 1), P(x0, y1, 1), P(x0, y1, -1)], h.aft ?? [], h.tint, q);
  const r = h.corner ?? 0.055; for (const x of [x0, x1]) for (const s of [-1, 1]) { const i = (p: P3): P3 => [p[0] + (x === x1 ? -1 : 1) * r * 0.62, p[1], p[2] - s * r * 0.62]; b.solid.rod(i(P(x, y0, s)), i(P(x, y1, s)), r, h.tint, r, 10); }
}
/** 지붕 — 처마가 나오고 모서리가 둥글다. 윗면은 평평하다(사람이 올라서는 배가 있다) */
export const roof = (k: Kit, x: number, y: number, w: number, d: number, t: number, tint: Tint, r = 0.22) => loft(k, w, d, r, [[0, 0.07], [0.015, 0.012], [t * 0.35, 0], [t - 0.035, 0.004], [t - 0.01, 0.02], [t, 0.06]], tint, { p: [x, y, 0] });
/** 문 — 벽에 붙는 얇은 판 · 둥근 창 · 손잡이. face 는 문이 보는 쪽(0 앞 · π 뒤 · ±π/2 옆) */
export function door(b: B, p: P3, w: number, h: number, face: number, tint: Tint) { const was = b.solid.base.clone(), at = new T.Matrix4().makeRotationY(face).setPosition(...p); for (const q of [b.solid, b.glow]) q.base.multiply(at); b.solid.box(0.05, h + 0.09, w + 0.09, 0xb9bec2, { p: [0, h / 2, 0] }).box(0.07, h, w, tint, { p: [0.012, h / 2, 0] }).as("rubber").add(new T.TorusGeometry(Math.min(0.15, w * 0.26), 0.018, 6, 18), 0x3a3f45, { p: [0.048, h * 0.76, 0], r: [0, Math.PI / 2, 0] }).as("metal").rod([0.055, h * 0.5, w * 0.34], [0.1, h * 0.5, w * 0.34], 0.012, STEEL).rod([0.1, h * 0.5, w * 0.36], [0.1, h * 0.5, w * 0.16], 0.014, STEEL).as(null); for (const y of [0.2, 0.8]) b.solid.box(0.06, 0.09, 0.03, 0x8d9296, { p: [0.03, h * y, -w / 2] }); b.glow.cyl(Math.min(0.15, w * 0.26), Math.min(0.15, w * 0.26), 0.01, 18, PANE, { p: [0.05, h * 0.76, 0], r: [0, 0, Math.PI / 2] }); for (const q of [b.solid, b.glow]) q.base.copy(was); }

/* ── 난간과 장비 ── */
/** 뱃전을 따라 도는 난간 — 끝은 갑판으로 휘어 내려온다 */
export function rails(k: Kit, o: HullSpec, t0: number, t1: number, h: number, n: number, tint: Tint, o2: { join?: boolean; lift?: number; r?: number; wires?: number; sides?: readonly [Kit, Kit] | null } = {}) {
  const r = o2.r ?? 0.026, inn = -0.06, lift = o2.lift ?? 0.03, all = k; all.as("metal");
  for (const s of [-1, 1]) { const k = o2.sides?.[s < 0 ? 0 : 1] ?? all; k.as("metal"); /* 옆 난간은 뱃전별 통으로(있으면) — 뱃머리를 잇는 둥근 봉만 뱃몸에 남는다 */ const at = (t: number, y: number): P3 => { const p = sheerLine(o, s, t, t, 1, inn, lift)[0]; return [p[0], p[1] + y, p[2]]; }, top: P3[] = []; const N = n * 3; for (let i = 0; i <= N; i++) top.push(at(t0 + (t1 - t0) * i / N, h)); const bend = (t: number, d: number): P3[] => [at(t, 0), at(t, h * 0.72), at(t + d * 0.25, h * 0.95)]; tube(k, [...bend(t0, (t1 - t0) / N), ...top.slice(1, o2.join ? undefined : -1), ...(o2.join ? [] : bend(t1, -(t1 - t0) / N).reverse())], r, tint);
    for (let w = 1; w <= (o2.wires ?? 1); w++) tube(k, Array.from({ length: N + 1 }, (_, i) => at(t0 + (t1 - t0) * i / N, h * w / ((o2.wires ?? 1) + 1))), r * 0.5, tint, 5);
    for (let i = 1; i < n + (o2.join ? 1 : 0); i++) { const t = t0 + (t1 - t0) * i / n; k.rod(at(t, 0), at(t, h), r * 0.8, tint, r * 0.8, 6).cyl(r * 2.1, r * 1.8, 0.03, 8, tint, { p: at(t, 0.01) }); } if (k !== all) k.as(null); /* 뱃몸 통(all)의 쇠붙이 표시는 그대로 둔다 — 바로 아래 뱃머리 봉이 같은 표시로 그려진다(멀리 다니는 배는 난간도 all 이다) */ }
  if (o2.join) { const a = sheerLine(o, -1, t1, t1, 1, inn, lift)[0], c = sheerLine(o, 1, t1, t1, 1, inn, lift)[0], f = Math.min(0.35, o.len * 0.02); tube(k, [[a[0], a[1] + h, a[2]], [a[0] + f * 0.8, a[1] + h, a[2] * 0.6], [a[0] + f, a[1] + h, 0], [c[0] + f * 0.8, c[1] + h, c[2] * 0.6], [c[0], c[1] + h, c[2]]], r, tint); } k.as(null);
}
/** 네모난 자리를 두르는 난간(지붕 위) — open 은 트인 변(0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽) */
export function fence(k: Kit, x0: number, x1: number, z: number, y: number, h: number, tint: Tint, open: readonly number[] = [], step = 0.75, r = 0.022) { const C: P3[] = [[x1, y, -z], [x1, y, z], [x0, y, z], [x0, y, -z]]; k.as("metal"); for (let e = 0; e < 4; e++) { if (open.includes(e)) continue; const a = C[e], b = C[(e + 1) % 4], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / step)); for (const q of [1, 0.52]) k.rod([a[0], y + h * q, a[2]], [b[0], y + h * q, b[2]], q === 1 ? r : r * 0.6, tint, undefined, 6); for (let i = 0; i <= n; i++) { const u = i / n, px = a[0] + (b[0] - a[0]) * u, pz = a[2] + (b[2] - a[2]) * u; k.rod([px, y, pz], [px, y + h, pz], r * 0.85, tint, undefined, 6); } } k.as(null); }
export const cleat = (k: Kit, p: P3, yaw = 0, s = 1) => { k.as("metal").capsule(0.022 * s, 0.2 * s, STEEL, { p: [p[0], p[1] + 0.07 * s, p[2]], r: [Math.PI / 2, yaw, 0] }, 6); for (const d of [-0.05, 0.05]) k.cyl(0.02 * s, 0.018 * s, 0.07 * s, 6, STEEL, { p: [p[0] + Math.sin(yaw) * d * s, p[1] + 0.035 * s, p[2] + Math.cos(yaw) * d * s] }); k.as(null); };
/** 사려 둔 밧줄 */
export function coil(k: Kit, p: P3, r = 0.2, n = 3, tint: Tint = ROPE) { k.as("cloth"); for (let i = 0; i < n; i++) k.ring(r - (i % 2) * 0.035, 0.026, tint, { p: [p[0] + (i % 2) * 0.012, p[1] + 0.028 + i * 0.044, p[2]], r: [Math.PI / 2 + (i % 3 - 1) * 0.05, 0, i] }, 16); tube(k, [[p[0] + r, p[1] + 0.03, p[2]], [p[0] + r * 1.4, p[1] + 0.02, p[2] + r * 0.4], [p[0] + r * 1.5, p[1] + 0.02, p[2] + r], [p[0] + r * 1.1, p[1] + 0.02, p[2] + r * 1.3]], 0.022, tint, 5); k.as(null); }
/** 구명환 — 주황 네 토막 · 흰 네 토막 · 둘레 줄. yaw 0 이면 옆(±z)을 본다 */
export function buoy(k: Kit, p: P3, r = 0.3, yaw = 0) { k.as("paint"); for (let i = 0; i < 4; i++) { k.ring(r, r * 0.27, 0xe9552f, { p, r: [0, yaw, i * Math.PI / 2 + 0.3] }, 7, Math.PI * 0.36).ring(r, r * 0.275, 0xf4f1e8, { p, r: [0, yaw, i * Math.PI / 2 + 0.3 + Math.PI * 0.36] }, 3, Math.PI * 0.14); } k.as("cloth").ring(r * 1.27, 0.012, ROPE, { p, r: [0, yaw, 0] }, 18).as(null); }
/** 늘어뜨린 방현재 */
export const fender = (k: Kit, p: P3, h = 0.5, tint: Tint = 0xf1efe8) => k.as("rubber").capsule(h * 0.2, h * 0.66, tint, { p }, 10).as("cloth").rod([p[0], p[1] + h / 2, p[2]], [p[0], p[1] + h / 2 + 0.35, p[2] - Math.sign(p[2]) * 0.04], 0.012, ROPE, undefined, 5).as(null);
export const tyre = (k: Kit, p: P3, s: number, r = 0.25) => { k.as("rubber").ring(r, r * 0.4, RUBBER, { p }, 18).ring(r * 1.16, r * 0.26, 0x1b1d20, { p }, 18).as("cloth"); for (const d of [-0.1, 0.1]) k.rod([p[0] + d * 0.6, p[1] + r * 0.9, p[2]], [p[0] + d * 2, p[1] + r + 0.34, p[2] - s * 0.05], 0.014, ROPE, undefined, 5); k.as(null); };
/** 갑판 해치 */
export const hatch = (k: Kit, p: P3, w: number, d: number, tint: Tint) => { block(k, w, 0.14, d, 0.03, 0xe9e7df, [p[0], p[1] + 0.07, p[2]]); block(k, w * 0.93, 0.05, d * 0.93, 0.018, tint, [p[0], p[1] + 0.16, p[2]]); k.as("metal").rod([p[0] - w * 0.12, p[1] + 0.2, p[2] + d * 0.36], [p[0] + w * 0.12, p[1] + 0.2, p[2] + d * 0.36], 0.014, STEEL).as(null); };
/** 닻감개 · 윈치 */
export const winch = (k: Kit, p: P3, s = 1) => k.as("metal").cyl(0.1 * s, 0.085 * s, 0.05 * s, 12, 0xaab0b5, { p: [p[0], p[1] + 0.025 * s, p[2]] }).lathe([[0.075, 0], [0.055, 0.04], [0.05, 0.11], [0.075, 0.15], [0.07, 0.165], [0, 0.17]].map(([x, y]) => [x * s, y * s] as const), 14, STEEL, { p: [p[0], p[1] + 0.04 * s, p[2]] }).as(null);
/** 닻 — 뱃머리에 걸린 것 */
export const anchor = (k: Kit, p: P3, s = 1, r: P3 = [0, 0, 0]) => { if (k.coarse) return; const was = k.base.clone(); k.base.multiply(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(s, s, s))); k.as("metal").rod([0, 0, 0], [0, -0.62, 0], 0.035, 0x7c8388).rod([0, -0.16, -0.16], [0, -0.16, 0.16], 0.02, 0x7c8388).ring(0.06, 0.014, 0x9aa1a6, { p: [0, 0.05, 0] }, 10); for (const d of [-1, 1]) k.rod([0, -0.62, 0], [0.05, -0.42, d * 0.3], 0.034, 0x7c8388, 0.012).box(0.03, 0.17, 0.12, 0x7c8388, { p: [0.055, -0.41, d * 0.27], r: [d * 0.9, 0, 0] }); k.as(null); k.base.copy(was); };
/** 생선 상자 — 겹쳐 쌓은 것 */
export function crates(k: Kit, p: P3, n: number, tint: Tint, yaw = 0) { for (let i = 0; i < n; i++) { const q = { p: [p[0] + (i % 2) * 0.02, p[1] + i * 0.2, p[2]] as P3, r: [0, yaw + (i % 2) * 0.05, 0] as P3 }; loft(k, 0.62, 0.42, 0.04, [[0, 0.03], [0.17, 0.005], [0.17, -0.015], [0.2, -0.015], [0.2, 0.02], [0.06, 0.05]], tint, q, 2); } }
/** 그물 더미와 부표 */
export function net(k: Kit, p: P3, r: number, tint: Tint) { const g = new T.IcosahedronGeometry(1, 3), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), n = 1 + 0.1 * Math.sin(x * 7 + z * 5) + 0.07 * Math.sin(z * 11 - x * 4 + y * 6); a.setXYZ(i, x * n * r, Math.max(-0.02, y) * n * r * 0.55, z * n * r * 0.8); } g.computeVertexNormals(); k.as("cloth").add(g, tint, { p }).as("paint"); for (let i = 0; i < 6; i++) { const t = i * 1.05 + 0.4; k.ball(0.06, i % 2 ? 0xe8a13a : 0xdad4c2, { p: [p[0] + Math.cos(t) * r * 0.8, p[1] + 0.1 + r * 0.2 * ((i * 3 % 4) / 4), p[2] + Math.sin(t) * r * 0.66] }, 8); } k.as(null); }
export const whip = (k: Kit, p: P3, h: number, lean = 0) => k.as("metal").cyl(0.028, 0.022, 0.12, 8, 0x2c2f33, { p: [p[0], p[1] + 0.06, p[2]] }).rod([p[0], p[1] + 0.1, p[2]], [p[0] - lean, p[1] + h, p[2]], 0.011, 0xf0f1f1, 0.005, 5).as(null);
/** 둥근 덮개의 안테나 */
export const radome = (k: Kit, p: P3, r: number) => k.as("paint").lathe([[r * 0.5, 0], [r * 0.55, r * 0.15], [r * 0.95, r * 0.3], [r, r * 0.62], [r * 0.9, r * 1.1], [r * 0.6, r * 1.45], [0, r * 1.6]], 18, 0xf3f4f3, { p }).as(null);
/** 항해등 — 왼쪽 빨강 · 오른쪽 초록 */
export const navs = (b: B, x: number, y: number, z: number, s = 1) => { for (const d of [-1, 1]) { b.solid.box(0.16 * s, 0.11 * s, 0.03 * s, 0x2b2e32, { p: [x, y, d * z] }); b.glow.ball(0.04 * s, d < 0 ? 0xff4a3a : 0x38e08a, { p: [x + 0.03 * s, y, d * (z + 0.035 * s)] }, 8); } };
/** 탐조등 */
export const search = (b: B, p: P3, s = 1) => { b.solid.as("metal").rod(p, [p[0], p[1] + 0.12 * s, p[2]], 0.025 * s, STEEL).cyl(0.1 * s, 0.12 * s, 0.17 * s, 14, 0xc9ced2, { p: [p[0], p[1] + 0.2 * s, p[2]], r: [0, 0, -Math.PI / 2] }).as(null); b.glow.cyl(0.105 * s, 0.105 * s, 0.012, 14, 0xfff1cf, { p: [p[0] + 0.09 * s, p[1] + 0.2 * s, p[2]], r: [0, 0, Math.PI / 2] }); };
/** 사다리 — 두 점 사이, 폭은 z 쪽 */
export function ladder(k: Kit, a: P3, b: P3, w: number, tint: Tint = STEEL) { k.as("metal"); for (const d of [-w / 2, w / 2]) k.rod([a[0], a[1], a[2] + d], [b[0], b[1], b[2] + d], 0.022, tint, undefined, 6); const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)); for (let i = 1; i < n; i++) { const t = i / n; k.rod([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] - w / 2], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + w / 2], 0.015, tint, undefined, 5); } k.as(null); }
/** 뱃바깥 엔진(선외기) — 덮개 · 띠 · 다리 · 프로펠러 */
export function outboard(k: Kit, p: P3, cowl: Tint, stripe: Tint, s = 1) {
  const q = (y: number): P3 => [p[0], p[1] + y * s, p[2]]; k.as("paint"); loft(k, 0.78 * s, 0.46 * s, 0.16 * s, ([[0, 0.05, 0], [0.05, 0, 0], [0.26, 0, 0.01], [0.5, 0.025, 0.02], [0.62, 0.07, 0.03], [0.67, 0.14, 0.04]] as const).map(([y, i, d]) => [y * s, i * s, d * s] as const), cowl, { p: q(0.05) }, 5, 1); loft(k, 0.795 * s, 0.475 * s, 0.165 * s, [[0, 0], [0.055 * s, 0]], stripe, { p: q(0.2) }, 5); loft(k, 0.7 * s, 0.4 * s, 0.13 * s, [[0, 0.03 * s], [0.03 * s, 0], [0.07 * s, 0]], 0x15171b, { p: q(-0.02) }, 4);
  loft(k, 0.4 * s, 0.24 * s, 0.1 * s, [[-0.95 * s, 0.06 * s, 0.02 * s], [-0.5 * s, 0.03 * s], [0, 0]], 0x1b1e23, { p: q(0) }, 3); loft(k, 0.62 * s, 0.3 * s, 0.1 * s, puff(-0.02 * s, 0.02 * s, 0.01 * s), 0x1b1e23, { p: [p[0] - 0.06 * s, p[1] - 0.62 * s, p[2]] }, 3); k.capsule(0.075 * s, 0.34 * s, 0x1b1e23, { p: q(-0.92), r: [0, 0, Math.PI / 2] }, 10).as("metal"); for (let i = 0; i < 3; i++) k.box(0.03 * s, 0.2 * s, 0.09 * s, 0xa7adb2, { p: [p[0] - 0.27 * s, p[1] - 0.92 * s + Math.cos(i * 2.094) * 0.1 * s, p[2] + Math.sin(i * 2.094) * 0.1 * s], r: [i * 2.094, 0.5, 0] }); k.as(null);
}
/** 키 — 테 · 살 · 축. 손이 닿는 자리(가운데 높이 y + 1.05 · 반지름 0.27)는 모든 배가 같다 */
export function wheel(k: Kit, x: number, y: number, z: number, o: { steel?: boolean; stand?: boolean } = {}) {
  const c: P3 = [x - 0.05, y + 1.05, z], tint = o.steel ? STEEL : 0x9a5f34; if (o.stand !== false) { if (o.steel) { k.as("paint"); loft(k, 0.2, 0.3, 0.08, [[0, 0], [0.04, 0.03], [0.82, 0.05], [0.95, 0.03], [0.98, 0.06]], 0xf1f1ee, { p: [x + 0.09, y, z] }); } else loft(k, 0.2, 0.22, 0.04, [[0, 0], [0.05, 0], [0.07, 0.03], [0.8, 0.045], [0.86, 0.01], [0.93, 0.02], [0.95, 0.05]], 0x8a5c38, { p: [x + 0.06, y, z] }); }
  k.as(o.steel ? "metal" : "wood").ring(0.27, o.steel ? 0.017 : 0.024, tint, { p: c, r: [0, Math.PI / 2, 0] }, 26); const n = o.steel ? 5 : 8; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, R = o.steel ? 0.26 : 0.36; k.rod([c[0], c[1], c[2]], [c[0], c[1] + Math.cos(a) * R, c[2] + Math.sin(a) * R], o.steel ? 0.01 : 0.013, tint, o.steel ? 0.01 : 0.017, 6); } k.as("metal").cyl(0.05, 0.05, 0.05, 12, o.steel ? STEEL : 0xb99a5a, { p: c, r: [0, 0, Math.PI / 2] }).rod(c, [c[0] + 0.12, c[1], c[2]], 0.02, STEEL).as(null);
}
/** 폭신한 의자 — 방석 · 등받이 · 받침 */
export function seat(k: Kit, p: P3, w: number, body: Tint, trim: Tint) { k.as("metal").cyl(0.07, 0.06, 0.34, 10, 0x9aa1a6, { p: [p[0], p[1] + 0.17, p[2]] }).as("cloth"); loft(k, 0.52, w, 0.1, puff(0, 0.16, 0.055), body, { p: [p[0], p[1] + 0.32, p[2]] }, 4, 1); loft(k, 0.17, w, 0.07, puff(0, 0.58, 0.06), body, { p: [p[0] - 0.25, p[1] + 0.4, p[2]], r: [0, 0, 0.16] }, 4, 1); loft(k, 0.1, w * 0.62, 0.05, puff(0, 0.36, 0.03), trim, { p: [p[0] - 0.185, p[1] + 0.52, p[2]], r: [0, 0, 0.16] }, 3, 1); k.as(null); }
/** 구명정 — 아래는 뱃몸, 위는 둥근 덮개와 창 줄 */
export function boatlet(k: Kit, p: P3, len: number, tint: Tint) { const w = len * 0.36, o: HullSpec = { len, beam: w, deck: w * 0.34, keel: w * 0.4, sheer: w * 0.12, sharp: 2.6, stern: 0.6, stations: 10 }, was = k.base.clone(); k.base.multiply(new T.Matrix4().makeTranslation(...p)); k.as("paint"); skin(k, o, [{ to: below(o, 0), tint: 0xf1efe8, rows: 4 }]); loft(k, len * 0.96, w * 0.98, w * 0.46, [[w * 0.32, 0], [w * 0.5, 0.02], [w * 0.66, w * 0.14], [w * 0.74, w * 0.34]], tint, {}, 4, 1); k.as("window"); loft(k, len * 0.82, w * 0.99, w * 0.44, [[w * 0.42, 0], [w * 0.52, 0.018]], 0x3b464e, {}, 4); k.as(null); k.base.copy(was); }
