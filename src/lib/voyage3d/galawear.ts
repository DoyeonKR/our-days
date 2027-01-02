/* 연말 파티 차림(2027-01-01) — 벨벳 롱드레스 · 벨벳 턱시도 · 겨울밤 롱코트 · 금빛 연말 파티.
 * 긴 치마와 코트 자락은 drape.ts 의 한 폭 천으로 드리운다(몸통 조각에는 허리띠까지만 있다). */
import * as T from "three";
import { drapeHem, drapeRows, type DrapeRow, type DrapeSpec } from "./drape.ts";
import type { Kit } from "./kit.ts";
import { GOLD, V, TAU, bow, dim, fur, girdle, inR, inX, sm, starGeo, velvet, type Ring, type Sew, type Surf } from "./noelwear.ts";
import { noise2 } from "../voyage.ts";

const SATIN = 0x17171c, PEARL = 0xf3ece0, GLOVE = 0x3b2519;
type Tint = (p: T.Vector3) => number;
/** 반짝이 천 — 칸(삼각형 둘)마다 밝기와 기울기를 달리해 낱낱의 금 조각이 저마다 빛을 받는다. 색은 도형에 담아 낸다("own") */
export function spangle(src: T.BufferGeometry, c: number): T.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src; if (g !== src) src.dispose(); g.computeVertexNormals(); const nr = g.attributes.normal, col = new Float32Array(nr.count * 3), q = new T.Color(), v = V(0, 0, 0), rnd = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
  for (let i = 0; i < nr.count; i++) { const t = Math.floor(i / 6), a = rnd(t), b = rnd(t + 0.37), d = rnd(t + 0.71); v.fromBufferAttribute(nr, i); v.x += (a - 0.5) * 0.45; v.y += (b - 0.5) * 0.45; v.z += (d - 0.5) * 0.45; v.normalize(); nr.setXYZ(i, v.x, v.y, v.z); q.setHex(c).multiplyScalar(0.66 + 0.5 * a * a + (b > 0.95 ? 0.9 : 0)).toArray(col, i * 3); }
  g.setAttribute("color", new T.BufferAttribute(col, 3)); return g;
}
/** 매끈한 새틴 — 세로 결을 따라 은은하게 밝아졌다 어두워진다 */
export const satin = (c: number): Tint => (p) => dim(c, 0.9 + 0.45 * noise2(Math.atan2(p.z, p.x) * 3.2, p.y * 1.6 + 4, 9));

/* ── 윗옷 ── */
/** 진주 한 줄 — 겉면을 도는 알 n 개 */
function pearls(k: Kit, n: number, r: number, at: (a: number) => T.Vector3) { k.as("paint"); for (let i = 0; i < n; i++) { const p = at(i / n * TAU); k.add(new T.IcosahedronGeometry(r, 1), PEARL, { p: [p.x, p.y, p.z] }); } }
/** 나비넥타이 */
export function tie(k: Kit, p: T.Vector3, hex = SATIN) { k.as("rubber").ball(0.0105, dim(hex, 1.3), { p: [p.x, p.y, p.z], s: [0.9, 1.05, 0.85] }, 9); for (const q of [-1, 1]) k.cone(0.019, 0.038, 10, hex, { p: [p.x - 0.002, p.y, p.z + q * 0.024], r: [-q * Math.PI / 2, 0, 0], s: [0.55, 1, 1] }); }
/** 셔츠 앞판 — 잔주름과 검은 단추 셋. y0 은 여미는 높이, w 는 위쪽 너비(각) */
function bib(k: Kit, S: Surf, y0: number, y1: number, w: (v: number) => number, out: number, c: number, Y: Sew) {
  k.as("cloth").add(Y.sheet((u, v) => { const a = (u - 0.5) * 2 * w(v); return S(y0 + (y1 - y0) * v, a, out + 0.0012 * Math.sin(a * 70)); }, 26, 12, inX, 0.004), (p) => dim(c, 0.9 + 0.1 * Math.sin(p.z * 520)));
  for (let i = 0; i < 3; i++) { const p = S(y0 + 0.07 + i * (y1 - y0 - 0.1) / 3, 0, out + 0.003); k.as("paint").ball(0.0052, SATIN, { p: [p.x, p.y, p.z], s: [0.6, 1, 1] }, 8); }
}
export function galaTop(k: Kit, top: string, c: number, S: Surf, open: boolean, over: boolean, Y: Sew): void {
  if (top === "gown") { // 벨벳 드레스 윗도리 — 둥근 목선의 새틴 단, 그 위에 진주 두 줄
    k.as("rubber").add(Y.tube(Array.from({ length: 33 }, (_, i) => S(0.518, i / 32 * (TAU + 0.1), 0.001)), () => 0.0055, 7, 40, 1), dim(c, 0.72));
    if (!over) { pearls(k, 44, 0.0056, (a) => S(0.503 - 0.016 * Math.max(0, Math.cos(a)) ** 2, a, 0.0052)); const p = S(0.4715, 0, 0.0075); k.as("paint").ball(0.0112, PEARL, { p: [p.x, p.y, p.z], s: [0.8, 1.2, 0.9] }, 12).as("metal").ball(0.005, GOLD, { p: [p.x, p.y + 0.0145, p.z] }, 7); }
  } else if (top === "dressshirt") { // 나비넥타이 셔츠 — 세운 깃, 주름 앞판, 검은 단추
    k.as("cloth").add(Y.loft([[0.512, 0.0655, 0.079, -0.016], [0.535, 0.0605, 0.066, -0.016], [0.556, 0.0585, 0.0605, -0.014]], { rows: 6, seg: 30 }), c); for (const q of [-1, 1]) k.add(Y.sheet((u, v) => V(0.0465 - 0.012 * v - 0.016 * u, 0.553 - 0.027 * v, q * (0.006 + 0.03 * u + 0.008 * v)), 3, 3, inX, 0.004), dim(c, 0.97)); if (open) tie(k, V(S(0.52, 0, 0.009).x, 0.522, 0)); if (open) bib(k, S, 0.1, 0.49, () => 0.36, 0.002, c, Y);
  } else if (top === "sequin") { // 금빛 반짝이 윗옷 — 목의 매끈한 단(금 조각은 몸판 · 소매에서 spangle 로)
    k.as("metal").add(Y.tube(Array.from({ length: 33 }, (_, i) => S(0.52, i / 32 * (TAU + 0.1), 0.001)), () => 0.0062, 7, 40, 1), dim(c, 0.8));
  }
}
/** 소맷부리 — 드레스는 새틴 단과 진주 단추, 셔츠 · 턱시도는 흰 커프스, 코트는 털 */
export function galaCuff(low: Kit, kind: "gown" | "shirt" | "coat", c: number, thin: number, g: number, side: number, Y: Sew): void {
  if (kind === "coat") { low.as("cloth").add(Y.loft([[-0.248, 0.034 * thin, 0.033 * thin], [-0.226, 0.044 * thin, 0.043 * thin], [-0.196, 0.045 * thin, 0.043 * thin], [-0.172, 0.036 * thin, 0.035 * thin]], { grow: g + 0.011, rows: 7, seg: 18, fold: 0.008, freq: 3, seed: 12 }), ash); return; }
  const shirt = kind === "shirt", e = shirt ? g - 0.0025 : g + 0.003, rings: Ring[] = shirt ? [[-0.249, 0.0305 * thin, 0.0295 * thin], [-0.215, 0.031 * thin, 0.03 * thin]] : [[-0.25, 0.032 * thin, 0.031 * thin], [-0.214, 0.034 * thin, 0.033 * thin]], S = Y.surfOf(rings, { grow: e }); low.as(shirt ? "cloth" : "rubber").add(Y.loft(rings, { grow: e, rows: 3, seg: 22 }), kind === "gown" ? dim(c, 0.72) : 0xf4f1ea); for (let i = 0; i < (kind === "gown" ? 3 : 1); i++) { const p = S(-0.24 + i * 0.011, side * 1.9, 0.0015); low.as(kind === "gown" ? "paint" : "metal").ball(0.0042, kind === "gown" ? PEARL : GOLD, { p: [p.x, p.y, p.z] }, 7); }
}
/** 은회색 털 — 코트 깃과 소매 */
const ash: Tint = (p) => { const n = noise2(p.y * 90 + p.x * 40, Math.atan2(p.z, p.x) * 16, 6), f = (fur(p) & 255) / 255; return new T.Color(0xb9aea3).multiplyScalar(0.62 + 0.42 * n + 0.16 * f).getHex(); };
/** 겉옷. G 는 속에 입은 윗옷의 두께, tc 는 윗옷 색, inner 는 윗옷 열쇠 */
export function galaVest(k: Kit, vest: string, c: number, G: number, tc: number, inner: string, Y: Sew): void {
  if (vest === "velvetjkt") { // 벨벳 턱시도 재킷 — 새틴 숄 깃, 단추 하나, 흰 가슴 손수건
    const src = Y.cut(-0.108, 0.535, 0.036), o = { grow: G + 0.0125, box: 2.3, fold: 0.003, seed: 5 }, S = Y.surfOf(src, o), half = (v: number) => 0.015 + 0.5 * v ** 0.9; k.as("cloth").add(Y.loft(src, { ...o, rows: 38, seg: 42 }), velvet(c));
    bib(k, S, 0.115, 0.5365, half, 0.0035, inner === "none" ? 0xf1eee6 : tc, Y); { const p = S(0.515, 0, 0.0125); tie(k, V(p.x, p.y, 0)); }
    // 깃은 가슴에서 넓고 목 뒤로 가늘게 돈다
    for (const q of [-1, 1]) k.as("rubber").add(Y.sheet((u, v) => S(0.105 + v * 0.431, q * (half(v) - 0.03 + u * (0.05 + 0.27 * Math.sin(Math.min(1, v * 1.15) * Math.PI) ** 0.7)), 0.0075 + 0.003 * u), 6, 26, inX, 0.007), satin(SATIN));
    k.as("rubber").add(Y.tube(Array.from({ length: 19 }, (_, i) => S(0.527, 0.46 + i / 18 * (TAU - 0.92), 0.003)), (u) => 0.0035 + 0.0075 * Math.sin(Math.PI * u) ** 0.4, 8, 32, 0.6), SATIN).add(Y.sheet((u, v) => S(-0.11 + v * 0.22, 0.02 + (u - 0.5) * 0.03, 0.002), 1, 14, inX, 0.005), dim(c, 0.45)); const b = S(0.098, 0.03, 0.008); k.as("paint").ball(0.0098, SATIN, { p: [b.x, b.y, b.z], s: [0.5, 1, 1] }, 12);
    for (const q of [-1, 1]) k.as("rubber").add(Y.sheet((u, v) => S(0.0 + v * 0.016, q * (0.62 + u * 0.56), 0.0045), 8, 1, inR, 0.005), SATIN); k.as("cloth").add(Y.sheet((u, v) => S(0.35 + v * (0.024 + 0.007 * Math.abs(Math.sin(u * Math.PI * 2))), -0.98 + u * 0.3, 0.0045), 12, 2, inR, 0.005), 0xf6f3ec).add(Y.sheet((u, v) => S(0.343 + v * 0.009, -1 + u * 0.34, 0.006), 6, 1, inR, 0.005), dim(c, 0.62));
  } else if (vest === "longcoat") { // 롱코트 — 허리띠까지의 몸판 · 큰 털 깃 · 두 줄 단추. 자락은 drape
    const src = Y.cut(0.05, 0.535, 0.03), o = { grow: G + 0.018, box: 2.3, fold: 0.004, seed: 5 }, S = Y.surfOf(src, o), wool: Tint = (p) => dim(c, 0.9 + 0.14 * noise2(p.y * 60 + 3, p.z * 60 + p.x * 50, 19)); k.as("cloth").add(Y.loft(Y.cut(0.08, 0.535, 0.03), { ...o, rows: 22, seg: 38 }), wool);
    k.add(Y.sheet((u, v) => S(0.3 + v * 0.237, (u - 0.5) * 2 * (0.02 + 0.52 * v), 0.0035), 10, 12, inX, 0.004), tc).add(Y.sheet((u, v) => S(0.05 + v * 0.3, 0.2 + 0.1 * v + (u - 0.5) * 0.05, 0.005), 1, 18, inX, 0.006), dim(c, 0.72));
    const half = (v: number) => 0.06 + 0.56 * v; for (const q of [-1, 1]) k.add(Y.sheet((u, v) => { const puffy = Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.9)) ** 0.6; return S(0.27 + v * 0.245 - 0.02 * u, q * (half(v) - 0.05 + u * (0.1 + 0.44 * v ** 0.7)), 0.004 + 0.026 * puffy * (0.45 + 0.55 * v) * (0.9 + 0.2 * noise2(u * 9, v * 16, 4))); }, 7, 16, inR, 0.012), ash);
    k.add(Y.tube(Array.from({ length: 23 }, (_, i) => { const a = 0.66 + i / 22 * (TAU - 1.32), w = Math.sin(i / 22 * Math.PI) ** 0.6; return S(0.49 + 0.036 * w, a, 0.012 + 0.009 * w); }), (u) => 0.006 + 0.027 * Math.sin(Math.PI * u) ** 0.55, 9, 32, 1, 0.42), ash);
    k.add(Y.sheet((u, v) => S(0.064 + v * 0.054, u * TAU, 0.0085 + 0.006 * Math.sin(Math.PI * v) ** 0.35), 38, 5, inR, 0.005), (p) => dim(c, Math.abs(p.y - 0.091) > 0.0165 && Math.abs(p.y - 0.091) < 0.0205 ? 0.55 : 0.76)); const n = S(0.092, 0.24, 0.02); k.ball(0.021, dim(c, 0.84), { p: [n.x, n.y, n.z], s: [0.75, 1.15, 0.85], r: [0, -0.24, 0.1] }, 12); for (const [q, l] of [[-1, 0.15], [1, 0.19]] as const) k.add(Y.tube([V(n.x + 0.004, n.y, n.z), V(n.x + 0.02, n.y - l * 0.4, n.z + q * 0.018), V(n.x + 0.03, n.y - l, n.z + q * 0.028)], (u) => 0.013 + 0.007 * u, 7, 10, 0.34), dim(c, 0.78));
    for (const y of [0.165, 0.235]) for (const a of [0.02, 0.5]) { const p = S(y, a, 0.008); k.as("paint").ball(0.0112, 0x4a3a30, { p: [p.x, p.y, p.z], s: [0.45, 1, 1], r: [0, -a, 0] }, 9); } k.as("cloth");
  }
}
export const GLOVES: Readonly<Record<string, number>> = { longcoat: GLOVE };

/* ── 치마 · 자락 ── */
/** 골반을 감싸는 겉면 — 허리는 윗옷에 붙고 아래로 갈수록 넉넉해진다 */
const hips = (Y: Sew, g: number, wide: number): DrapeSpec["body"] => (y, a) => { const q = Y.cut(y, y + 0.01)[0], d = g + wide * sm(0.07, -0.13, y), c = Math.cos(a), s = Math.sin(a), e = 2 / 2.25; return V((q[3] ?? 0) + Math.sign(c) * Math.abs(c) ** e * (q[1] + d), y, Math.sign(s) * Math.abs(s) ** e * (q[2] + d)); };
const LONG = new Set(["gownskirt", "maxi", "santaskirt"]);
/** 입은 옷에서 드리울 천들 — 안쪽(치마)부터 바깥(코트) 차례 */
export function galaDrapes(bottom: string, bc: number, vest: string, vc: number, G: number, Y: Sew): DrapeSpec[] {
  const out: DrapeSpec[] = [], skirt = LONG.has(bottom); let under = (s: number) => (bottom === "skirt" ? 0.085 + 0.08 * sm(0, 0.34, s) : 0.07); /** 줄의 길이에서 천까지의 거리 — 겹쳐 입을 때 바깥 자락이 더 밖에 있게 */
  const reach = (rows: readonly DrapeRow[]) => (s: number) => { let r = 0.07; for (let i = 1; i < rows.length; i++) if (rows[i].s > rows[i - 1].s && s >= rows[i - 1].s && s <= rows[i].s) r = Math.max(r, rows[i].r + rows[i].f); return r; };
  if (skirt) {
    const fine = bottom === "gownskirt", knee = bottom === "santaskirt", main = knee ? drapeRows([[-0.06, 0.1, 0], [0.04, 0.125, 0.001], [0.14, 0.142, 0.005], [0.26, 0.165, 0.009], [0.385, 0.185, 0.012]], 18) : fine ? drapeRows([[-0.15, 0.09, 0], [-0.04, 0.1, 0], [0.08, 0.115, 0.002], [0.22, 0.123, 0.007], [0.45, 0.138, 0.015], [0.68, 0.17, 0.023], [0.845, 0.212, 0.029]], 27) : drapeRows([[-0.15, 0.09, 0.001], [-0.04, 0.104, 0.002], [0.08, 0.122, 0.006], [0.25, 0.142, 0.012], [0.5, 0.176, 0.02], [0.8, 0.224, 0.028]], 25), hem = drapeHem(main, knee ? 0.0185 : 0.006, 1, 2, knee ? 7 : 3), rows = [...main, ...hem], cloth = knee || fine ? velvet(bc) : satin(bc);
    out.push({ rows, body: hips(Y, G + (knee ? 0.005 : 0.006), knee ? 0.036 : 0.022), seg: knee ? 56 : 64, folds: knee ? 9 : fine ? 10 : 13, kind: fine || knee ? "cloth" : "rubber", tint: (k, p) => (k === 2 ? dim(bc, 0.34) : k === 1 ? (knee ? fur(p) : dim(bc, 0.7)) : cloth(p)) }); under = reach(rows);
  }
  if (vest === "longcoat") { const main = drapeRows([[-0.125, 0.09, 0], [-0.02, 0.118, 0], [0.1, 0.139, 0.001], [0.25, 0.146, 0.004], [0.42, 0.153, 0.007], [0.56, 0.166, 0.01]], 17).map((q) => ({ ...q, r: Math.max(q.r, q.s > 0.02 ? under(q.s) + 0.014 : 0) })), rows = [...main, ...drapeHem(main, 0.007, 1, 2, 3)], wool: Tint = (p) => dim(vc, 0.9 + 0.14 * noise2(p.y * 60 + 3, p.z * 60 + p.x * 50, 19)); out.push({ rows, body: hips(Y, G + 0.0185 + (skirt ? 0.008 : 0), 0.03), seg: 48, folds: 6, kind: "cloth", lap: [-0.34, 0.6], tint: (k, p) => (k === 2 ? dim(vc, 0.3) : k === 1 ? dim(vc, 0.74) : wool(p)) }); }
  return out;
}
/** 긴 치마의 허릿단 — 드레스는 새틴 띠와 뒤의 리본, 롱스커트는 넓은 단 */
export function galaWaist(k: Kit, b: string, c: number, G: number, covered: boolean, Y: Sew): void {
  const S = Y.surfOf(Y.cut(0.06, 0.15), { grow: G + 0.004, box: 2.25 }), fine = b === "gownskirt"; k.as("rubber").add(girdle(Y, S, fine ? 0.086 : 0.092, fine ? 0.036 : 0.03, 0.0035), dim(c, fine ? 1.2 : 1.5)); if (covered) return;
  if (fine) bow(k, Y, S(0.102, Math.PI, 0.008), 0.095, dim(c, 1.15), -1); else { const p = S(0.107, 0, 0.0075); k.as("metal").ring(0.0135, 0.003, GOLD, { p: [p.x, p.y, p.z], r: [0, Math.PI / 2, 0] }, 18); }
}
/** 정장 바지 — 옆선의 새틴 줄 */
export function galaStripe(up: Kit, low: Kit, side: number, thin: number, tucked: boolean, Y: Sew): void { up.as("rubber").add(Y.tube([V(0, 0, side * (0.062 * thin + 0.011)), V(0, -0.2, side * (0.066 * thin + 0.011)), V(0, -0.44, side * (0.048 * thin + 0.01))], () => 0.0085, 6, 14, 0.35), 0x34343d); low.as("rubber").add(Y.tube([V(-0.004, 0, side * (0.048 * thin + 0.008)), V(-0.01, -0.14, side * (0.049 * thin + 0.008)), V(-0.004, -0.4, side * (0.048 * thin + 0.006))].slice(0, tucked ? 2 : 3), () => 0.0085, 6, 14, 0.35), 0x3a3a44); }

/* ── 신발 ── */
type Last = (g: number, top: number) => T.BufferGeometry; type Rim = (y0: number, y1: number, g: number, n?: number) => T.BufferGeometry;
/** 굽 — 뒤꿈치를 h 만큼 들고 앞코를 갸름하게 */
const heel = (f: T.BufferGeometry, h: number, slim: number): T.BufferGeometry => { const p = f.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), u = sm(0.05, 0.168, x); p.setXYZ(i, x + 0.012 * u * slim, y + h * sm(0.085, -0.03, x) * sm(0.02, -0.055, y), p.getZ(i) * (1 - 0.4 * u * slim)); } f.computeVertexNormals(); return f; };
export function galaShoe(foot: Kit, low: Kit, sh: string, c: number, last: Last, rim: Rim, S: Surf, short: boolean, stocking: { kind: "skin" | "cloth"; tint: number | Tint }, side: number, Y: Sew): void {
  if (sh === "pumps") { const h = 0.03; foot.as(stocking.kind).add(heel(last(-0.001, 0.056), h, 1), stocking.tint); foot.as("rubber").add(heel(last(0.0042, -0.026), h, 1), dim(c, 0.95)).add(heel(rim(-0.0852, -0.079, 0.0052), h, 1), dim(c, 0.6)).add(new T.CylinderGeometry(0.0205, 0.0135, 0.034, 16), c, { p: [-0.042, -0.068, 0] }); const b = S(-0.05, 0, 0.004); bow(foot, Y, V(b.x - 0.008, b.y + 0.006, 0), 0.03, dim(c, 0.9)); }
  else if (sh === "patent") { foot.as("paint").add(heel(last(0.0052, 0.024), 0.006, 0.45), c).as("rubber").add(heel(rim(-0.0855, -0.073, 0.0085), 0.006, 0.45), 0x0d0d10).add(heel(rim(-0.0855, -0.079, 0.0095), 0, 0.45), 0x0d0d10).add(new T.CylinderGeometry(0.036, 0.037, 0.016, 20), 0x0d0d10, { p: [-0.03, -0.077, 0] }); for (const y of [-0.04, -0.026, -0.012]) foot.as("cloth").add(Y.tube([-1, -0.5, 0, 0.5, 1].map((u) => S(y - 0.005 * Math.abs(u), u * 0.42, 0.0022)), () => 0.0026, 6, 12), 0x26262c); foot.as("paint").add(Y.tube(Array.from({ length: 13 }, (_, i) => S(-0.06 + 0.02 * Math.cos((i / 12 - 0.5) * Math.PI), (i / 12 - 0.5) * 1.5, 0.0012)), () => 0.0022, 5, 24), dim(c, 2.2)); }
  else if (sh === "longboots") { // 롱부츠 — 무릎 바로 아래까지 붙는 가죽, 낮은 굽, 발목 끈과 금 고리
    const g = short ? 0.0035 : 0.0105, w = short ? 0 : 0.011, shaft: Ring[] = [[-0.42, 0.041, 0.039, -0.002], [-0.36, 0.0385, 0.036, -0.001], [-0.26, 0.046, 0.042, -0.006], [-0.15, 0.0575, 0.052, -0.012], [-0.075, 0.0565 + w, 0.052 + w, -0.009], [-0.05, 0.0575 + w, 0.0535 + w, -0.006]], hide: Tint = (p) => dim(c, 0.78 + 0.34 * noise2(p.y * 11, Math.atan2(p.z, p.x) * 2.2, 8)), st = Y.surfOf(shaft, { grow: g, fold: 0.006, seed: 7 });
    foot.as("rubber").add(heel(last(0.0068, 0.05), 0.02, 0.6), hide).add(heel(rim(-0.0855, -0.074, 0.0098), 0.02, 0.6), dim(c, 0.36)).add(new T.CylinderGeometry(0.0345, 0.031, 0.03, 18), dim(c, 0.36), { p: [-0.032, -0.07, 0] }); low.as("rubber").add(Y.loft(shaft, { grow: g, rows: 28, seg: 28, fold: 0.006, seed: 7 }), hide).add(Y.sheet((u, v) => st(-0.062 + v * 0.013, u * TAU, 0.0035), 30, 1, inR, 0.004), dim(c, 0.6)).add(Y.sheet((u, v) => st(-0.384 + v * 0.017, u * TAU, 0.0045), 30, 1, inR, 0.005), dim(c, 0.6)); const p = st(-0.3755, side * 1.3, 0.009); low.as("metal").ring(0.0115, 0.0026, GOLD, { p: [p.x, p.y, p.z], r: [0, Math.PI / 2 - side * 1.3, 0] }, 16); }
}
/** 별 머리 장식 — 가는 금띠 위에 큰 별 하나 · 작은 별 둘 · 진주 */
export function galaPin(k: Kit, c: number, Y: Sew): void {
  const over = (t: number, lift: number) => { const d = V(-0.05, Math.cos(t), Math.sin(t)).normalize(); return Y.skull(d, false).addScaledVector(d, lift); };
  k.as("metal").add(Y.tube(Array.from({ length: 19 }, (_, i) => over((i / 9 - 1) * 1.62, 0.0255)), () => 0.0036, 7, 40), c); for (const [t, R] of [[0.78, 0.031], [0.46, 0.0185], [1.08, 0.0165]] as const) { const p = over(t, 0.033); k.as("metal").add(starGeo(R, 0.007), R > 0.03 ? c : dim(c, 1.15), { p: [p.x + 0.006, p.y, p.z], r: [-0.5 * t, Math.PI / 2 - 0.5, 0.2 * t] }); } for (const t of [0.3, 0.62, 0.94, 1.24]) { const p = over(t, 0.031); k.as("paint").ball(0.0062, PEARL, { p: [p.x + 0.004, p.y, p.z] }, 8); }
}
