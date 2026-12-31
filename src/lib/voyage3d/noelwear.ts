/* 크리스마스 옷 — figure.ts 의 조각 도구(Sew)를 받아 모양만 짓는다. figure.ts 를 되불러 오지 않는다(순환 · 남녀 몸 상태가 그쪽에 있다).
 *   좌표는 figure.ts 와 같다: 앞 +X, 위 +Y, 미터. 몸통 원점 = 골반, 머리 원점 = 목뿌리, 다리 원점 = 위쪽 관절. */
import * as T from "three";
import { noise2 } from "../voyage.ts";
import type { Kit, Tint } from "./kit.ts";

type Ring = readonly [y: number, rx: number, rz: number, cx?: number];
type LoftOpt = { rows?: number; seg?: number; fold?: number; seed?: number; box?: number; grow?: number; freq?: number };
export type Surf = (y: number, a: number, out?: number) => T.Vector3;
/** figure.ts 가 빌려주는 조각 도구 */
export type Sew = {
  loft(r: readonly Ring[], o?: LoftOpt): T.BufferGeometry;
  surfOf(r: readonly Ring[], o?: LoftOpt): Surf;
  cut(y0: number, y1: number, flare?: number): Ring[];
  tube(pts: readonly T.Vector3[], rad: (u: number) => number, seg?: number, rows?: number, flat?: number, rough?: number): T.BufferGeometry;
  sheet(f: (u: number, v: number) => T.Vector3, nu: number, nv: number, inward: (p: T.Vector3) => T.Vector3, th: number): T.BufferGeometry;
  globe(nu: number, nv: number, f: (d: T.Vector3) => T.Vector3, ku?: number, kv?: number): T.BufferGeometry;
  discOn(at: Surf, y: number, a: number, ry: number, rz: number, out: number, N?: number): T.BufferGeometry;
  skull(d: T.Vector3, face: boolean): T.Vector3;
  onFace(y: number, z: number, out: number): T.Vector3;
};

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z), dim = (h: number, k: number) => new T.Color(h).multiplyScalar(k).getHex(), sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, CREAM = 0xf4f1ea, GOLD = 0xcda14a, RED = 0xb3262e, PINE = 0x2f6b45, INK = 0x1c1a1d, HIDE = 0x7d5636;
const inR = (p: T.Vector3) => V(-p.x, 0, -p.z).normalize(), inX = () => V(-1, 0, 0);
/** 흰 털 · 벨벳 — 결은 자리의 함수라 어느 폰에서나 같다 */
const fur = (p: T.Vector3): number => dim(CREAM, 0.84 + 0.2 * noise2(p.y * 90 + p.x * 40, Math.atan2(p.z, p.x) * 16, 6));
export const velvet = (hex: number) => (p: T.Vector3): number => dim(hex, 0.84 + 0.24 * noise2(p.y * 26 + 3, Math.atan2(p.z, p.x) * 5 + p.x * 8, 14));
const pelt = (hex: number): Tint => (p) => dim(hex, 0.8 + 0.34 * noise2(p.x * 70 + p.y * 60, p.z * 70 + 5, 8));
/** 물들이지 않는 옷의 제 색 — 염색 열두 가지엔 산타 빨강 · 전나무 초록이 없다(벽돌색 산타는 산타로 안 읽힌다) */
const OWN: Readonly<Record<string, number>> = { "hat:elf": PINE, "hat:treehat": PINE, "hat:wreath": PINE, "hat:holly": RED, "top:santagirl": RED, "top:elf": PINE, "vest:santa": RED, "vest:capelet": RED, "bottom:santapants": RED, "bottom:santaskirt": RED, "bottom:elftights": PINE, "shoes:santaboots": 0x232126, "shoes:elfshoe": PINE, "back:sack": RED, "back:candy": RED, "back:garland": RED };
export const noelHex = (slot: string, key: string): number | undefined => OWN[`${slot}:${key}`];
/** 붉은 옷엔 초록, 그 밖엔 붉은 덧댐 */
export const noelTrim = (c: number): number => (c === RED || c === 0x9c3d33 || c === 0xcf8f94 ? PINE : RED);

/** 겉면을 한 바퀴 도는 털 띠 */
function trim(Y: Sew, S: Surf, y: number, r: number, out: number, rows = 52): T.BufferGeometry { return Y.tube(Array.from({ length: 37 }, (_, i) => S(y, Math.PI + i / 36 * (TAU + 0.12), out)), () => r, 9, rows, 1, 0.42); }
/** 겉면을 두르는 가죽 띠 */
const girdle = (Y: Sew, S: Surf, y0: number, h: number, out: number) => Y.sheet((u, v) => S(y0 + v * h, u * TAU, out), 48, 1, inR, 0.005);
/** 네모 쇠 버클 — 앞(+X)을 본다 */
function buckle(k: Kit, p: T.Vector3, R: number, turn = Math.PI / 2) { const g = new T.TorusGeometry(R, R * 0.2, 6, 4); g.rotateZ(Math.PI / 4); k.as("metal").add(g, GOLD, { p: [p.x, p.y, p.z], r: [0, turn, 0], s: [1.12, 0.92, 1] }); }
/** 뾰족한 톱니 천 — 요정 옷의 깃 · 단 · 모자 테. up 이면 위로 선다 */
const jags = (Y: Sew, at: (a: number, d: number) => T.Vector3, n: number, len: number, inward: (p: T.Vector3) => T.Vector3 = inR) => Y.sheet((u, v) => { const t = Math.abs(((u * n) % 1) * 2 - 1); return at(u * TAU, v * len * (0.28 + 0.72 * t)); }, n * 6, 2, inward, 0.0035);
/** 털 방울 */
const puff = (Y: Sew, R: number, x: number, y: number, z: number, sz = 1, nu = 20, nv = 12) => Y.globe(nu, nv, (d) => { const r = R * (0.86 + 0.28 * noise2(d.x * 8 + 4, d.y * 8 + d.z * 6, 9)); return V(x + d.x * r, y + d.y * r, z + d.z * r * sz); }, 0, 0);
/** 호랑가시 잎 — 가장자리가 뾰족뾰족한 한 장 */
function holly(Y: Sew, p: T.Vector3, dir: T.Vector3, up: T.Vector3, L: number, W: number): T.BufferGeometry {
  const d = dir.clone().normalize(), side = d.clone().cross(up).normalize(), nn = side.clone().cross(d).normalize();
  return Y.sheet((u, v) => { const w = W * Math.sin(Math.PI * Math.min(0.97, Math.max(0.05, v))) ** 0.6 * (0.62 + 0.38 * Math.abs(Math.cos(v * Math.PI * 3))); return p.clone().addScaledVector(d, v * L).addScaledVector(side, (u - 0.5) * w).addScaledVector(nn, (0.18 * L * v * v) + Math.abs(u - 0.5) * W * 0.3); }, 2, 7, () => nn.clone().negate(), 0.0016);
}
/** 리본 — 두 고리와 매듭, 늘어진 두 가닥. s 는 앞(+1) · 뒤(-1) */
export function bow(k: Kit, Y: Sew, p: T.Vector3, w: number, hex: number, s = 1) {
  k.as("cloth"); for (const q of [-1, 1]) k.add(Y.tube([V(p.x, p.y, p.z), V(p.x + s * w * 0.14, p.y + w * 0.32, p.z + q * w * 0.42), V(p.x + s * w * 0.1, p.y + w * 0.12, p.z + q * w * 0.82), V(p.x + s * w * 0.14, p.y - w * 0.2, p.z + q * w * 0.46), V(p.x, p.y, p.z)], (u) => w * (0.07 + 0.1 * Math.sin(Math.PI * u)), 7, 14), hex)
    .add(Y.tube([V(p.x, p.y, p.z), V(p.x + s * w * 0.1, p.y - w * 0.45, p.z + q * w * 0.2), V(p.x + s * w * 0.06, p.y - w * 0.95, p.z + q * w * 0.34)], (u) => w * (0.07 + 0.07 * u), 7, 8), dim(hex, 0.86));
  k.ball(w * 0.17, dim(hex, 0.92), { p: [p.x + s * w * 0.08, p.y, p.z] }, 10);
}
/** 방울 — 금빛 공과 갈라진 틈 */
export function jingle(k: Kit, x: number, y: number, z: number, r: number) { k.as("metal").ball(r, GOLD, { p: [x, y, z] }, 12).ring(r * 1.02, r * 0.1, dim(GOLD, 0.7), { p: [x, y, z], r: [Math.PI / 2, 0, 0] }, 14).as("rubber").ball(r * 0.3, 0x2a2016, { p: [x, y - r * 0.86, z], s: [1.5, 0.5, 0.6] }, 6); }
/** 다섯 뿔 별 — 두께가 있는 한 덩어리(XY 평면) */
export function starGeo(R: number, th: number): T.BufferGeometry { const s = new T.Shape(); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i / 10 * TAU, r = i % 2 ? R * 0.44 : R; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.translate(0, 0, -th / 2); return g; }
/** 빨강 · 하양이 감기는 지팡이 사탕 관 — 세로줄을 감기는 각도만큼 비틀어 놓아 두 색의 경계가 늘 줄 위에 온다(적은 면으로도 또렷하다) */
export function caneGeo(pts: readonly T.Vector3[], r: number, turns: number, rows: number, seg = 10, a = RED, b = CREAM): T.BufferGeometry {
  const cv = new T.CatmullRomCurve3([...pts]), F = cv.computeFrenetFrames(rows, false), nA = Math.max(3, Math.round(seg * 0.45)), nB = Math.max(3, seg - nA), W = nA + nB + 2, A = new T.Color(a), B = new T.Color(b), pos: number[] = [], col: number[] = [], idx: number[] = [];
  const at = Array.from({ length: W }, (_, j) => (j <= nA ? 0.44 * j / nA : 0.44 + 0.56 * (j - nA - 1) / nB));
  for (let i = 0; i <= rows; i++) { const p = cv.getPointAt(i / rows); for (let j = 0; j < W; j++) { const th = (at[j] - i / rows * turns) * TAU, c = Math.cos(th) * r, d = Math.sin(th) * r, n = F.normals[i], m = F.binormals[i]; pos.push(p.x + n.x * c + m.x * d, p.y + n.y * c + m.y * d, p.z + n.z * c + m.z * d); (j <= nA ? A : B).toArray(col, col.length); if (i < rows && j !== nA && j < W - 1) { const q = i * W + j; idx.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); } } }
  for (const e of [0, 1]) { const p = cv.getPointAt(e), t = cv.getTangentAt(e).multiplyScalar(e ? r * 0.55 : -r * 0.55), q = pos.length / 3; pos.push(p.x + t.x, p.y + t.y, p.z + t.z); B.toArray(col, col.length); const o = e * rows * W; for (let j = 0; j < W - 1; j++) if (e) idx.push(o + j, q, o + j + 1); else idx.push(o + j, o + j + 1, q); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ── 머리 ── */
/** 머리카락을 누르지 않는 띠 모자 — 머리 모양이 그대로 보인다 */
export const NOEL_BANDS: ReadonlySet<string> = new Set(["antler", "muffs", "wreath"]);
export function noelHat(k: Kit, hat: string, c: number, skin: number, Y: Sew): void {
  const s: [number, number, number] = [1, 1, 0.83], at = { p: [0.004, 0, 0] as [number, number, number], s, r: [0, 0, 0.05] as [number, number, number] };
  /** 정수리를 넘어가는 머리띠 위의 한 점 — t = 0 이 정수리, ±1.57 이 귀 높이 */
  const over = (t: number, lift = 0.027) => { const d = V(-0.05, Math.cos(t), Math.sin(t)).normalize(); return Y.skull(d, false).addScaledVector(d, lift); };
  const hoop = (r: number, hex: number | Tint) => k.as("cloth").add(Y.tube(Array.from({ length: 19 }, (_, i) => over((i / 9 - 1) * 1.62)), () => r, 8, 40), hex);
  if (hat === "antler") { // 순록 뿔 머리띠 — 가지 친 뿔 둘, 쫑긋한 귀, 뿔 밑의 호랑가시
    hoop(0.0062, c); const horn: Tint = (p) => dim(0x8a6242, 0.78 + 0.5 * sm(0.28, 0.42, p.y));
    for (const q of [-1, 1]) { const b = over(q * 0.46, 0.026), P = (x: number, y: number, z: number) => V(b.x + x, b.y + y, b.z + q * z), stem = [b, P(-0.008, 0.032, 0.014), P(-0.016, 0.07, 0.04), P(-0.008, 0.108, 0.056), P(0.012, 0.146, 0.05)];
      k.as("wood").add(Y.tube(stem, (u) => 0.0092 - 0.0048 * u, 9, 20, 1, 0.12), horn); for (const [y0, z0, x1, y1, z1] of [[0.036, 0.016, 0.044, 0.07, 0.012], [0.072, 0.041, -0.014, 0.1, 0.09], [0.106, 0.055, 0.03, 0.128, 0.088]] as const) k.add(Y.tube([P(-0.01, y0, z0), P(x1 * 0.5 - 0.006, (y0 + y1) / 2 - 0.004, (z0 + z1) / 2), P(x1, y1, z1)], (u) => 0.0068 - 0.0038 * u, 8, 9), horn).ball(0.0032, 0xc9a57c, { p: [b.x + x1, b.y + y1, b.z + q * z1] }, 7);
      k.ball(0.0046, 0xc9a57c, { p: [b.x + 0.012, b.y + 0.146, b.z + q * 0.05] }, 8);
      const e = over(q * 1.0, 0.03); k.as("cloth").ball(0.03, pelt(HIDE), { p: [e.x, e.y + 0.008, e.z + q * 0.016], s: [0.36, 0.52, 1.15], r: [q * -0.42, 0, 0] }, 14).ball(0.021, 0xe3a596, { p: [e.x + 0.0065, e.y + 0.008, e.z + q * 0.017], s: [0.3, 0.42, 1.12], r: [q * -0.42, 0, 0] }, 12);
      for (const a of [-0.7, 0.8]) k.as("leaf").add(holly(Y, V(b.x + 0.008, b.y - 0.002, b.z), V(0.55, 0.25, a), V(0.4, 1, 0), 0.032, 0.017), dim(PINE, a < 0 ? 0.9 : 1.1)); for (let i = 0; i < 3; i++) k.as("paint").ball(0.0062, RED, { p: [b.x + 0.014 + (i === 2 ? 0.006 : 0), b.y + 0.006 + (i === 2 ? 0.007 : 0), b.z + (i - 0.5) * 0.009 * (i === 2 ? 0 : 1)] }, 8); }
  } else if (hat === "muffs") { // 방울 귀마개
    hoop(0.0068, fur); for (const q of [-1, 1]) { k.as("cloth").add(puff(Y, 0.036, -0.004, 0.118, q * 0.1, 0.62, 24, 14), pelt(c)).add(Y.tube([V(-0.004, 0.152, q * 0.112), V(-0.004, 0.166, q * 0.106)], () => 0.004, 6, 3), CREAM); k.as("cloth").rod([0.004, 0.088, q * 0.106], [0.006, 0.066, q * 0.106], 0.0016, 0xe9e6de, 0.0016, 5); jingle(k, 0.007, 0.057, q * 0.106, 0.0095); }
  } else if (hat === "wreath") { // 호랑가시 화관
    const P = (a: number, r = 1, y = 0.207) => V(0.002 + Math.cos(a) * 0.115 * r, y + 0.006 * Math.cos(a), Math.sin(a) * 0.097 * r); k.as("wood").add(Y.tube(Array.from({ length: 33 }, (_, i) => P(i / 32 * TAU)), () => 0.0062, 7, 44, 1, 0.3), 0x5a4128).as("leaf");
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = i % 2 ? 1 : -1, t = V(-Math.sin(a), 0, Math.cos(a)), o = V(Math.cos(a), 0, Math.sin(a)); k.add(holly(Y, P(a, 1.02), t.multiplyScalar(0.8).addScaledVector(o, 0.45).add(V(0, q * 0.62, 0)), o.clone().add(V(0, 0.4, 0)), 0.038, 0.019), dim(PINE, 0.82 + 0.36 * noise2(i * 3.1, 2, 5))); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.12; for (let j = 0; j < 3; j++) { const w = P(a + (j - 1) * 0.075, 1.1, 0.207 + (j === 1 ? 0.011 : 0)); k.as("paint").ball(0.0068, RED, { p: [w.x, w.y, w.z] }, 9); } }
  } else if (hat === "holly") { // 호랑가시 산타 모자 — 고깔과 털 테는 산타 모자 그대로(figure.ts), 테 앞에 호랑가시 잎과 금방울
    const b = V(0.112, 0.181, -0.074), n = V(0.8, 0, -0.6); k.as("leaf"); for (const [u, v, w] of [[-0.6, 0.35, 1], [0.7, 0.5, 1.1], [0.1, 1, 0.85]] as const) k.add(holly(Y, b.clone(), V(-n.z * u, v, n.x * u), n.clone().add(V(0, 0.25, 0)), 0.044, 0.022), dim(PINE, w));
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.as("paint").ball(0.0078, RED, { p: [b.x + n.x * 0.006 - n.z * Math.cos(a) * 0.0075, b.y + Math.sin(a) * 0.0075, b.z + n.z * 0.006 + n.x * Math.cos(a) * 0.0075] }, 10); } jingle(k, b.x + 0.006, b.y - 0.023, b.z - 0.004, 0.0095);
  } else if (hat === "elf") { // 요정 모자 — 위로 접은 톱니 테, 뒤로 휜 고깔 끝의 방울, 뾰족한 귀
    const wool = velvet(c), t = noelTrim(c); k.as("cloth").add(Y.loft([[0.172, 0.112, 0.094, 0.004], [0.2, 0.109, 0.091, 0.003], [0.25, 0.09, 0.075, -0.003], [0.3, 0.064, 0.054, -0.014], [0.345, 0.038, 0.034, -0.03]], { rows: 20, seg: 36, fold: 0.005, seed: 7 }), wool).add(Y.tube([V(-0.026, 0.33, 0), V(-0.044, 0.378, 0.002), V(-0.08, 0.404, 0.008), V(-0.116, 0.39, 0.016), V(-0.126, 0.352, 0.02)], (u) => 0.036 - 0.028 * u, 12, 20, 1, 0.1), wool)
      .add(jags(Y, (a, d) => V(0.006 + Math.cos(a) * (0.1145 + d * 0.32), 0.163 + d + 0.006 * Math.cos(a), Math.sin(a) * (0.0955 + d * 0.27)), 10, 0.062), t).lathe([[0.108, 0.158], [0.1165, 0.16], [0.1175, 0.17], [0.11, 0.172]], 40, dim(t, 0.85), at); jingle(k, -0.127, 0.336, 0.021, 0.0135);
    for (const q of [-1, 1]) k.as("skin").add(Y.tube([V(0.0, 0.112, q * 0.078), V(-0.008, 0.13, q * 0.097), V(-0.018, 0.152, q * 0.113), V(-0.026, 0.17, q * 0.12)], (u) => 0.0165 * (1 - u) ** 0.75 + 0.0012, 10, 14, 0.5), (p) => new T.Color(skin).lerp(new T.Color(0xc0503c), 0.1 + 0.16 * sm(0.13, 0.17, p.y)));
  } else if (hat === "treehat") { // 트리 모자 — 층층이 전나무, 금실, 색 방울, 꼭대기 별
    const R = (y: number) => 0.142 * (1 - (y - 0.168) / 0.245) + 0.004; k.as("leaf").lathe([[0.108, 0.172], [0.139, 0.164], [0.141, 0.171], [0.092, 0.226], [0.111, 0.221], [0.113, 0.228], [0.068, 0.279], [0.085, 0.274], [0.087, 0.281], [0.044, 0.33], [0.059, 0.325], [0.061, 0.332], [0.001, 0.402]], 44, (p) => dim(PINE, 0.62 + 0.62 * noise2(Math.atan2(p.z, p.x) * 22, p.y * 110, 4)), at);
    k.as("metal").add(Y.tube(Array.from({ length: 49 }, (_, i) => { const u = i / 48, y = 0.186 + u * 0.168, a = u * TAU * 3.6; return V(0.004 - (y - 0.17) * 0.05 + Math.cos(a) * R(y), y, Math.sin(a) * R(y) * 0.85); }), () => 0.0032, 5, 96), 0xe0bd62).as("paint");
    const hues = [RED, 0xe0b23a, 0x3c6fb0, 0xf2ece4, 0xc8742a]; for (let i = 0; i < 17; i++) { const u = (i + 0.5) / 17, y = 0.182 + u * 0.16, a = u * TAU * 4.3 + 0.4, r = R(y) + 0.003; k.ball(0.0115 - 0.003 * u, hues[i % 5], { p: [0.004 - (y - 0.17) * 0.05 + Math.cos(a) * r, y, Math.sin(a) * r * 0.85] }, 10); }
    k.as("metal").add(starGeo(0.034, 0.012), 0xe8c050, { p: [-0.007, 0.421, 0], r: [0, Math.PI / 2, 0] });
  } else if (hat === "snowman") { // 눈사람 모자 — 동그란 눈 얼굴, 당근 코, 작은 중절모와 목도리
    const X = (r: number, z: number) => 0.004 + Math.sqrt(Math.max(0, 1 - (z / (r * 0.83)) ** 2)) * r; k.as("cloth").lathe([[0.112, 0.166], [0.127, 0.17], [0.131, 0.195], [0.126, 0.228], [0.108, 0.262], [0.076, 0.288], [0.036, 0.301], [0.001, 0.303]], 48, (p) => dim(0xf3f4f6, 0.86 + 0.16 * noise2(p.x * 60 + 5, p.z * 60 + p.y * 50, 3)), at).as("rubber");
    for (const q of [-1, 1]) k.ball(0.0095, INK, { p: [X(0.124, 0.034), 0.243, q * 0.034] }, 10); for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.016; k.ball(0.0052, INK, { p: [X(0.13, z) + 0.001, 0.2 + 0.0035 * (i - 2) ** 2, z] }, 7); } k.as("paint").cone(0.0115, 0.062, 10, (p) => dim(0xd8702a, 0.86 + 0.18 * Math.abs(Math.sin(p.x * 420))), { p: [0.158, 0.222, 0], r: [0, 0, -Math.PI / 2 - 0.08] });
    k.as("cloth").lathe([[0.001, 0.0], [0.062, 0.0], [0.064, 0.004], [0.043, 0.008], [0.041, 0.052], [0.036, 0.057], [0.001, 0.058]], 32, 0x26252b, { p: [-0.018, 0.294, 0.014], r: [0.16, 0, 0.12] }).lathe([[0.0425, 0.009], [0.0455, 0.01], [0.0445, 0.021], [0.0415, 0.022]], 32, c, { p: [-0.018, 0.294, 0.014], r: [0.16, 0, 0.12] })
      .lathe([[0.108, 0.152], [0.126, 0.154], [0.131, 0.164], [0.126, 0.176], [0.112, 0.178]], 44, (p) => dim(c, Math.abs(Math.sin(Math.atan2(p.z, p.x) * 24)) * 0.25 + 0.78), at).add(Y.tube([V(0.05, 0.166, 0.098), V(0.054, 0.128, 0.108), V(0.05, 0.088, 0.106)], (u) => 0.012 + 0.006 * u, 8, 10, 0.55), dim(c, 0.92));
  }
}
export function noelFace(k: Kit, f: string, c: number, Y: Sew): void {
  if (f === "beard") { // 산타 수염 — 귀 밑에서 가슴께까지, 콧수염 두 갈래
    const P = (u: number, v: number): T.Vector3 => { const w = (u - 0.5) * 2, m = Math.abs(w), top = 0.034 + 0.044 * m ** 2.6, low = -0.092 + 0.128 * m ** 3.4, y = top + (low - top) * v, hold = Math.max(0.03, y), drop = Math.max(0, 0.03 - y), z = w * 0.064 * (1 - 0.06 * v * v), q = Y.onFace(hold, z * (1 - 0.35 * sm(0, 0.1, drop)), 0.003 + 0.026 * Math.sin(Math.PI * Math.min(1, 0.14 + v * 0.72)) * (1 - 0.75 * m ** 3)), lock = Math.sin(z * 175 + 0.6 * Math.sin(y * 60)); return V(q.x - drop * 0.1 + 0.016 * sm(0, 0.035, drop) * (1 - w * w) + 0.0042 * lock * (1 - m ** 4), y - 0.006 * v * v * Math.abs(lock) * (1 - m ** 3), z + (q.z - z) * (1 - sm(0, 0.05, drop) * 0.6)); };
    const wool: Tint = (p) => dim(CREAM, 0.8 + 0.22 * Math.abs(Math.sin(p.z * 190 + p.y * 34 + 2 * noise2(p.y * 30, p.z * 30, 4))));
    k.as("cloth").add(Y.sheet(P, 34, 18, inX, 0.012), wool); for (const q of [-1, 1]) k.add(Y.tube([Y.onFace(0.0655, q * 0.002, 0.006), Y.onFace(0.064, q * 0.018, 0.0115), Y.onFace(0.0545, q * 0.036, 0.0125), Y.onFace(0.05, q * 0.05, 0.013), Y.onFace(0.057, q * 0.06, 0.013)], (u) => 0.0032 + 0.0078 * Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.78)), 10, 20, 0.8, 0.3), wool);
  } else if (f === "rednose") { const p = Y.onFace(0.0825, 0, 0.0055); k.as("paint").ball(0.0155, 0xc42a30, { p: [p.x, p.y, p.z] }, 16).ball(0.0036, 0xffd8d4, { p: [p.x + 0.0115, p.y + 0.0075, p.z + 0.0045] }, 7); }
  else if (f === "starry") { // 별 안경
    const x = 0.1045, turn = (s: number) => Math.PI / 2 - s * 0.22, put = (s: number, u: number, v: number) => V(x + u * Math.cos(turn(s)), 0.117 + v, s * 0.0325 - u * Math.sin(turn(s))), pt = (i: number, m: number): [number, number] => { const a = Math.PI / 2 + i / 10 * TAU, r = (i % 2 ? 0.0148 : 0.0275) * m; return [Math.cos(a) * r, Math.sin(a) * r]; };
    for (const s of [-1, 1]) { const sh = new T.Shape(); for (let i = 0; i <= 10; i++) { const [u, v] = pt(i, 0.95); if (i) sh.lineTo(u, v); else sh.moveTo(u, v); } k.as("window").add(new T.ShapeGeometry(sh, 1), 0x6a3a1c, { p: [x + 0.0004, 0.117, s * 0.0325], r: [0, turn(s), 0] }).as("rubber"); for (let i = 0; i < 10; i++) { const a = put(s, ...pt(i, 1)), b = put(s, ...pt(i + 1, 1)); k.rod([a.x, a.y, a.z], [b.x, b.y, b.z], 0.0021, c, 0.0021, 6).ball(0.0022, c, { p: [a.x, a.y, a.z] }, 6); } k.rod([x - 0.007, 0.124, s * 0.056], [0.006, 0.12, s * 0.083], 0.0018, c, 0.0018, 6); }
    k.rod([x + 0.002, 0.121, -0.01], [x + 0.002, 0.121, 0.01], 0.002, c, 0.002, 6);
  }
}

/* ── 몸통 ── S 는 옷 겉면, open 은 겉옷이 없어 앞판이 보이는지 */
export function noelTop(k: Kit, top: string, c: number, S: Surf, hem: number, open: boolean, tucked: boolean, Y: Sew): void {
  const lt = c === 0xe9e6de ? RED : CREAM;
  if (top === "nordic") { // 눈꽃 스웨터 — 가슴을 두르는 눈 결정과 점줄
    if (!open) return; k.as("cloth"); const flake = (y: number, a: number, R: number) => { const rho = Math.max(0.06, S(y, a + 0.02).distanceTo(S(y, a - 0.02)) / 0.04), at = (r: number, th: number) => S(y + Math.sin(th) * r, a + Math.cos(th) * r / rho, 0.0022); for (let i = 0; i < 3; i++) { const th = i / 3 * Math.PI + Math.PI / 6; k.add(Y.tube([at(-R, th), at(0, th), at(R, th)], () => 0.0031, 5, 4), lt); for (const q of [-1, 1]) k.add(Y.tube([at(q * R * 0.95, th + 0.42), at(q * R * 0.55, th), at(q * R * 0.95, th - 0.42)], () => 0.0024, 5, 4), lt); } };
    for (let i = 0; i < 9; i++) flake(0.3, i / 9 * TAU, 0.03); for (const [y, n] of [[0.352, 26], [0.248, 26], [0.03, 24]] as const) for (let i = 0; i < n; i++) { const p = S(y, (i + 0.5) / n * TAU, 0.001); k.add(new T.OctahedronGeometry(0.0068), lt, { p: [p.x, p.y, p.z] }); }
  } else if (top === "santagirl") { // 산타걸 상의 — 목 · 밑단 · 소맷부리의 흰 털, 검은 허리띠, 금단추
    k.as("cloth").add(trim(Y, S, 0.522, 0.0125, 0.004, 40), fur); if (!tucked) k.add(trim(Y, S, hem + 0.004, 0.015, 0.004), fur); if (!open) return;
    k.as("rubber").add(girdle(Y, S, 0.098, 0.036, 0.0055), INK); buckle(k, S(0.116, 0, 0.012), 0.0265); k.as("cloth").add(Y.tube(Array.from({ length: 9 }, (_, i) => S(0.146 + i * 0.046, 0, 0.001)), () => 0.0105, 9, 26, 1, 0.42), fur); for (const y of [0.2, 0.275, 0.35, 0.425]) { const p = S(y, 0, 0.012); k.as("metal").ball(0.0068, GOLD, { p: [p.x, p.y, p.z], s: [0.7, 1, 1] }, 10); }
  } else if (top === "deer") { // 순록 후드 — 크림빛 배, 모자에 달린 작은 뿔, 짧은 꼬리
    if (open && !tucked) { k.as("cloth").add(Y.discOn(S, 0.15, 0, 0.115, 0.082, 0.0035), pelt(0xe7d5b8)); const p = S(-0.012, Math.PI, 0.012); k.add(puff(Y, 0.03, p.x, p.y, p.z), fur); }
    for (const q of [-1, 1]) { const b = S(0.44, Math.PI - q * 0.42, 0.034), P = (x: number, y: number, z: number) => V(b.x + x, b.y + y, b.z + q * z); k.as("wood").add(Y.tube([b, P(-0.03, 0.022, 0.012), P(-0.046, 0.052, 0.03), P(-0.044, 0.078, 0.034)], (u) => 0.0088 - 0.004 * u, 8, 10), 0xa77b54).add(Y.tube([P(-0.038, 0.036, 0.02), P(-0.06, 0.05, 0.012)], () => 0.0052, 7, 4), 0xa77b54).ball(0.0052, 0xc9a57c, { p: [b.x - 0.061, b.y + 0.051, b.z + q * 0.0115] }, 7); k.as("cloth").ball(0.024, pelt(c), { p: [b.x - 0.012, b.y + 0.002, b.z + q * 0.03], s: [0.5, 0.5, 1.1], r: [q * 0.3, 0, 0] }, 10); }
  } else if (top === "elf") { // 요정 튜닉 — 톱니 깃과 밑단, 방울, 허리띠
    const t = noelTrim(c); if (open) { k.as("cloth").add(jags(Y, (a, d) => S(0.512 - d, a, 0.0075 + d * 0.09), 9, 0.105), t); for (let i = 0; i < 9; i++) { const p = S(0.4, i / 9 * TAU, 0.021); jingle(k, p.x, p.y, p.z, 0.0078); } k.as("rubber").add(girdle(Y, S, 0.082, 0.03, 0.0055), 0x4a3222); buckle(k, S(0.097, 0, 0.0115), 0.022); } else k.as("cloth").add(trim(Y, S, 0.52, 0.009, 0.004, 36), t);
    if (!tucked) k.as("cloth").add(jags(Y, (a, d) => S(hem + 0.022 - d, a, 0.006 + d * 0.12), 12, 0.075), t);
  }
}
/** 산타 코트 · 산타걸 케이프. G 는 속에 입은 윗옷의 두께 */
export function noelVest(k: Kit, vest: string, c: number, G: number, Y: Sew): void {
  if (vest === "santa") { const src = Y.cut(-0.118, 0.535, 0.066), o = { grow: G + 0.017, fold: 0.005, box: 2.3, seed: 5 }, S = Y.surfOf(src, o);
    k.as("cloth").add(Y.loft(src, { ...o, rows: 36, seg: 42 }), velvet(c)).add(trim(Y, S, -0.108, 0.0195, 0.002, 60), fur).add(trim(Y, S, 0.516, 0.0215, 0.002, 40), fur).add(Y.tube(Array.from({ length: 13 }, (_, i) => S(-0.1 + i * 0.05, 0, 0.001)), () => 0.0165, 10, 40, 1, 0.42), fur);
    k.as("rubber").add(girdle(Y, S, 0.066, 0.052, 0.006), INK); buckle(k, S(0.092, 0, 0.021), 0.038); for (const y of [0.2, 0.3, 0.4]) { const p = S(y, 0, 0.0175); k.as("rubber").ball(0.0105, INK, { p: [p.x, p.y, p.z], s: [0.6, 1, 1] }, 12); }
    for (const q of [-1, 1]) k.as("cloth").add(Y.tube(Array.from({ length: 6 }, (_, i) => S(-0.035, q * (0.66 + i * 0.1), 0.001)), () => 0.0125, 8, 14, 0.8, 0.42), fur);
  } else if (vest === "capelet") { // 산타걸 케이프 — 어깨를 덮고 팔꿈치 위에서 끝난다
    const R: Ring[] = [[0.538, 0.07, 0.082, -0.014], [0.515, 0.086, 0.118, -0.012], [0.482, 0.112, 0.176, -0.008], [0.43, 0.138, 0.226, -0.002], [0.365, 0.16, 0.25, 0.002], [0.296, 0.176, 0.264, 0.004]], at = (t: number, n: 0 | 1 | 2 | 3) => { const i = Math.min(4, Math.floor(t * 5)), f = t * 5 - i; return (R[i][n] ?? 0) * (1 - f) + (R[i + 1][n] ?? 0) * f; };
    const P = (u: number, v: number, e = 0) => { const a = 0.13 + u * (TAU - 0.26), w = G + e + 0.0085 * v * v * Math.sin(a * 11 + 0.6); return V(at(v, 3) + Math.cos(a) * (at(v, 1) + w), at(v, 0), Math.sin(a) * (at(v, 2) + w)); };
    k.as("cloth").add(Y.sheet((u, v) => P(u, v), 62, 14, (p) => V(-p.x, -0.5, -p.z).normalize(), 0.006), velvet(c)).add(Y.tube(Array.from({ length: 45 }, (_, i) => P(i / 44, 1, 0.002)), () => 0.0185, 9, 66, 1, 0.42), fur).add(Y.tube(Array.from({ length: 25 }, (_, i) => P(i / 24, 0.06, 0.006)), () => 0.0185, 9, 36, 1, 0.42), fur);
    for (const u of [0, 1]) k.add(Y.tube(Array.from({ length: 8 }, (_, i) => P(u, 0.06 + i * 0.134, 0.003)), () => 0.0135, 8, 18, 1, 0.42), fur); const n = P(0, 0.1, 0.02); bow(k, Y, V(n.x + 0.012, n.y - 0.004, 0), 0.046, dim(c, 0.92)); for (const q of [-1, 1]) k.as("cloth").add(puff(Y, 0.0145, n.x + 0.022, n.y - 0.058, q * 0.018, 1, 14, 9), fur);
  }
}
/** 겉옷이 허리 뒤로 더하는 두께 — 등에 메는 것이 파묻히지 않게 */
export const NOEL_THICK: Readonly<Record<string, number>> = { santa: 0.027, capelet: 0.05 };
/** 소맷부리 — 산타 옷은 털, 요정 옷은 톱니 */
export function noelCuff(low: Kit, kind: "fur" | "jag", hex: number, thin: number, g: number, Y: Sew): void {
  if (kind === "fur") low.as("cloth").add(Y.loft([[-0.253, 0.032 * thin, 0.031 * thin], [-0.236, 0.041 * thin, 0.04 * thin], [-0.214, 0.042 * thin, 0.04 * thin], [-0.198, 0.034 * thin, 0.033 * thin]], { grow: g + 0.011, rows: 8, seg: 22, fold: 0.007, freq: 3, seed: 12 }), fur);
  else { const S = Y.surfOf([[-0.26, 0.036 * thin, 0.035 * thin], [-0.19, 0.036 * thin, 0.034 * thin]], { grow: g + 0.003 }); low.as("cloth").add(jags(Y, (a, d) => S(-0.236 + d, a, 0.002 + d * 0.16), 7, 0.05), hex); }
}

/* ── 다리 ── */
/** 산타걸 치마 — 무릎까지 오는 넓은 폭과 털단. 다리마다 따로라 걷고 앉아도 비집고 나오지 않고, 안쪽 반은 앞뒤가 평평한 네모 통이라 서 있으면 두 폭이 한 치마로 이어진다. 다리는 두꺼운 타이츠(TIGHTS)로 덮는다 */
export function noelSkirt(up: Kit, A: readonly Ring[], c: number, side: number, Y: Sew): void {
  const rings: Ring[] = [...A.slice(0, 2), [-0.05, 0.092, 0.1], [-0.17, 0.114, 0.122], [-0.28, 0.132, 0.136], [-0.385, 0.146, 0.146]], o = { grow: 0.007, fold: 0.004, seed: 4, freq: 1.2 }, S = Y.surfOf(rings, o);
  // 둥근 단면을 자리마다 부풀린다 — 바깥 반은 넉넉한 둥근 네모, 안쪽 반은 거의 네모. 주름 골은 바깥에만
  const flat = (p: T.Vector3) => { const R = Math.hypot(p.x, p.z); if (R < 1e-6) return p; const a = Math.abs(p.x) / R, b = Math.abs(p.z) / R, inner = p.z * side < 0, n = inner ? 9 : 2.5, k = (a ** n + b ** n) ** (-1 / n), w = sm(0.03, -0.09, p.y), th = Math.atan2(p.x, p.z * side), pl = 1 + 0.03 * sm(-0.05, -0.3, p.y) * Math.cos(th * 9) * (inner ? sm(1, 0.55, b) : 1), f = 1 + (k * pl - 1) * w; return p.set(p.x * f, p.y, p.z * f); };
  const g = Y.loft(rings, { ...o, rows: 24, seg: 56 }), P = g.attributes.position as T.BufferAttribute, q = V(0, 0, 0); for (let n = 0; n < P.count; n++) { flat(q.fromBufferAttribute(P, n)); P.setXYZ(n, q.x, q.y, q.z); } g.computeVertexNormals();
  up.as("cloth").add(g, velvet(c)).add(Y.tube(Array.from({ length: 41 }, (_, i) => flat(S(-0.386, (side > 0 ? -1 : 1) * Math.PI / 2 + i / 40 * (TAU + 0.12), 0.001))), () => 0.0185, 9, 56, 1, 0.42), fur);
}
/** 치마 허릿단 — 몸통에 붙어 두 폭의 윗동과 엉덩이 골을 덮는다(앉아도 허벅지에 안 뚫리게 짧다) */
export function noelYoke(k: Kit, c: number, Y: Sew): void { k.as("cloth").add(Y.loft([[0.02, 0.112, 0.158, 0], [-0.02, 0.124, 0.18, 0], [-0.07, 0.136, 0.203, 0], [-0.135, 0.145, 0.221, 0]], { rows: 8, seg: 44, box: 2.5, fold: 0.003, seed: 4 }), velvet(c)); }
/** 산타 바지의 발목 털단 */
export function noelHem(low: Kit, loose: number, Y: Sew): void { low.as("cloth").add(Y.loft([[-0.424, 0.042, 0.04], [-0.406, 0.056, 0.054], [-0.376, 0.057, 0.054], [-0.356, 0.045, 0.043]], { grow: loose, rows: 8, seg: 26, fold: 0.014, freq: 3, seed: 12 }), fur); }
/** 타이츠의 골지 */
export const TIGHTS = (p: T.Vector3): number => dim(0x34323a, 0.82 + 0.26 * Math.abs(Math.sin(Math.atan2(p.z, p.x) * 13)));
/** 요정 타이츠의 가로 줄 — 빨강과 흰색이 번갈아. off 로 허벅지와 정강이의 줄을 무릎에서 잇는다 */
export const elfStripes = (off: number) => (p: T.Vector3): number => (((p.y + off + 2) * 16.5) % 1 < 0.5 ? RED : CREAM);
/** 요정 바지의 짧고 둥근 겉바지 */
export function noelBloomers(up: Kit, A: readonly Ring[], c: number, Y: Sew): void {
  const t = noelTrim(c); up.as("cloth").add(Y.loft([...A.slice(0, 2), [-0.05, 0.092, 0.084], [-0.12, 0.103, 0.097], [-0.18, 0.094, 0.089], [-0.205, 0.078, 0.073]], { grow: 0.006, rows: 20, seg: 28, fold: 0.018, seed: 4 }), velvet(c)).add(Y.loft([[-0.214, 0.077, 0.072], [-0.192, 0.081, 0.076]], { grow: 0.009, rows: 2, seg: 28 }), t);
}

/* ── 신발 ── S 는 갑피 겉면 */
export function noelBoots(foot: Kit, low: Kit, c: number, last: (g: number, top: number) => T.BufferGeometry, sole: (hex: number, h: number, g: number) => void, S: Surf, short: boolean, side: number, Y: Sew): void {
  const g = short ? 0.003 : 0.009, shaft: Ring[] = [[-0.42, 0.047, 0.044, -0.004], [-0.33, 0.05, 0.047, -0.005], [-0.22, 0.063, 0.059, -0.009], [-0.14, 0.069, 0.065, -0.01]], gloss: Tint = (p) => dim(c, 0.86 + 0.3 * sm(-0.42, -0.16, p.y));
  foot.as("rubber").add(last(0.0095, 0.05), dim(c, 1.06)); sole(dim(c, 0.5), 0.024, 0.0135); low.as("rubber").add(Y.loft(shaft, { grow: g, rows: 18, seg: 26, fold: 0.007 }), gloss).as("cloth").add(Y.loft([[-0.196, 0.069, 0.065, -0.01], [-0.176, 0.081, 0.077, -0.01], [-0.142, 0.083, 0.079, -0.01], [-0.12, 0.07, 0.066, -0.01]], { grow: g + 0.005, rows: 9, seg: 28, fold: 0.018, freq: 3, seed: 12 }), fur);
  const strap = Y.surfOf(shaft, { grow: g, fold: 0.007 }); low.as("rubber").add(Y.sheet((u, v) => strap(-0.352 + v * 0.02, u * TAU, 0.004), 30, 1, inR, 0.004), dim(c, 0.6)); const p = strap(-0.342, side * 1.1, 0.008); buckle(low, p, 0.0125, Math.PI / 2 - side * 1.1); foot.as("metal"); const e = S(-0.052, 0, 0.002); foot.ball(0.0012, GOLD, { p: [e.x, e.y, e.z] }, 6);
}
/** 요정 신발 — 앞코가 도르르 말려 올라가고 방울이 달렸다 */
export function noelElfShoe(foot: Kit, c: number, last: (g: number, top: number) => T.BufferGeometry, sole: (hex: number, h: number, g: number) => void, S: Surf, Y: Sew): void {
  const t = noelTrim(c); foot.as("cloth").add(last(0.0062, 0.034), velvet(c)); sole(dim(c, 0.5), 0.013, 0.0085); foot.as("cloth").add(Y.tube([V(0.128, -0.062, 0), V(0.168, -0.062, 0), V(0.204, -0.046, 0), V(0.222, -0.014, 0), V(0.208, 0.014, 0), V(0.186, 0.012, 0)], (u) => 0.027 * (1 - u) ** 0.8 + 0.0055, 11, 20), velvet(c))
    .add(jags(Y, (a, d) => S(0.042 - d, a, 0.0045 + d * 0.12), 7, 0.052), t); jingle(foot, 0.18, 0.006, 0, 0.0105);
}
/** 순록 털슬리퍼 — 발등에 눈 · 빨간 코 · 뿔 */
export function noelDeerSlipper(foot: Kit, c: number, last: (g: number, top: number) => T.BufferGeometry, sole: (hex: number, h: number, g: number) => void, S: Surf, Y: Sew): void {
  foot.as("cloth").add(last(0.0125, 0.012), pelt(c)); sole(dim(c, 0.55), 0.016, 0.014); foot.as("cloth").add(Y.tube(Array.from({ length: 21 }, (_, i) => S(0.012, i / 20 * TAU, 0.003)), () => 0.0105, 8, 30, 1, 0.42), fur); const n = S(-0.043, 0, 0.004); foot.as("paint").ball(0.0125, 0xc42a30, { p: [n.x, n.y, n.z] }, 12);
  for (const q of [-1, 1]) { const e = S(-0.022, q * 0.24, 0.002); foot.as("rubber").ball(0.0062, INK, { p: [e.x, e.y, e.z] }, 8); const b = S(-0.004, q * 0.55, 0.001), P = (x: number, y: number, z: number) => V(b.x + x, b.y + y, b.z + q * z); foot.as("wood").add(Y.tube([b, P(0.004, 0.022, 0.012), P(0.002, 0.044, 0.024)], (u) => 0.006 - 0.0024 * u, 7, 8), 0xa77b54).add(Y.tube([P(0.004, 0.02, 0.011), P(0.018, 0.034, 0.01)], () => 0.0038, 6, 4), 0xa77b54); }
}

/* ── 등 ── x 는 등 겉면(뒤쪽 -X) */
export function noelBack(k: Kit, b: string, c: number, x: number, strap: (hex: number, w?: number) => void, Y: Sew): void {
  if (b === "sack") { // 선물 자루 — 벌어진 입 위로 선물 상자와 지팡이 사탕이 삐져나온다
    strap(0x8a6238, 0.0085); const m = x - 0.135; k.as("cloth").add(Y.loft([[0.0, 0.05, 0.07, m], [0.035, 0.115, 0.145, m], [0.14, 0.142, 0.182, m], [0.27, 0.138, 0.172, m], [0.38, 0.112, 0.138, m], [0.42, 0.118, 0.146, m]], { rows: 26, seg: 36, fold: 0.018, seed: 5 }), velvet(c)).add(Y.tube(Array.from({ length: 29 }, (_, i) => { const a = i / 28 * TAU; return V(m + Math.cos(a) * 0.118, 0.424, Math.sin(a) * 0.146); }), () => 0.02, 9, 44, 1, 0.42), fur).add(Y.tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; return V(m + Math.cos(a) * 0.122, 0.372, Math.sin(a) * 0.15); }), () => 0.0052, 6, 40), 0xd9b25a);
    const gift = (w: number, h: number, hex: number, rib: number, p: [number, number, number], r: [number, number, number]) => { const q = new T.Euler(...r), P = (a: number, d: number, e: number): [number, number, number] => { const v = V(a, d, e).applyEuler(q); return [p[0] + v.x, p[1] + v.y, p[2] + v.z]; }; k.as("paint").slab(w, h, w, 0.004, hex, { p, r }).as("cloth").box(w + 0.003, h + 0.003, w * 0.2, rib, { p, r }).box(w * 0.2, h + 0.003, w + 0.003, rib, { p, r }); for (const s of [-1, 1]) k.ball(w * 0.17, rib, { p: P(0, h * 0.56, s * w * 0.17), s: [0.55, 0.62, 1], r }, 9); };
    gift(0.105, 0.1, PINE, 0xe0b23a, [m + 0.02, 0.47, -0.066], [0.2, 0.3, 0.16]); gift(0.09, 0.13, 0xe9e2d4, RED, [m - 0.03, 0.485, 0.05], [-0.22, -0.2, 0.1]); k.as("paint").add(caneGeo([V(m + 0.045, 0.42, 0.05), V(m + 0.05, 0.5, 0.06), V(m + 0.055, 0.575, 0.068), V(m + 0.055, 0.61, 0.085), V(m + 0.055, 0.606, 0.112), V(m + 0.055, 0.578, 0.12)], 0.0095, 6, 36, 8), "own");
  } else if (b === "candy") { // 커다란 지팡이 사탕 — 어깨 너머로 비스듬히
    strap(noelTrim(c), 0.008); const m = x - 0.036, d = V(0, 0.86, 0.5).normalize(), n = V(0, -0.5, 0.86).normalize(), B = V(m, -0.06, -0.19), pts = Array.from({ length: 8 }, (_, i) => B.clone().addScaledVector(d, i * 0.092)), top = pts[7], R = 0.078; for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI * 1.08; pts.push(top.clone().addScaledVector(d, Math.sin(a) * R).addScaledVector(n, (1 - Math.cos(a)) * R)); }
    k.as("paint").add(caneGeo(pts, 0.0235, 10, 100, 12, c === 0xe9e6de ? RED : c), "own"); const w = pts[4]; bow(k, Y, V(w.x - 0.026, w.y, w.z), 0.075, noelTrim(c), -1); jingle(k, w.x - 0.04, w.y - 0.028, w.z, 0.013);
  } else if (b === "garland") { // 크리스마스 리스 — 전나무 고리에 열매 · 방울 · 큰 리본
    strap(dim(PINE, 0.6), 0.0065); const m = x - 0.045, P = (a: number, r: number, e = 0) => V(m + e, 0.3 + Math.sin(a) * r, Math.cos(a) * r); k.as("leaf").add(Y.tube(Array.from({ length: 37 }, (_, i) => P(i / 36 * TAU, 0.142)), () => 0.032, 9, 44, 1, 0.6), (p) => dim(PINE, 0.6 + 0.6 * noise2(p.y * 80, p.z * 80 + p.x * 60, 7)));
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, s = [-1, 0, 1][i % 3], o = V(0, Math.sin(a), Math.cos(a)), t = V(0, Math.cos(a), -Math.sin(a)); k.add(holly(Y, P(a, 0.142 + s * 0.018, -0.022), t.multiplyScalar(0.7).addScaledVector(o, s * 0.8).add(V(-0.35, 0, 0)), V(-1, 0, 0), 0.052, 0.024), dim(PINE, 0.8 + 0.45 * noise2(i * 2.7, 4, 5))); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.5, w = P(a, 0.142 + (i % 2 ? 0.014 : -0.012), -0.036); if (i % 3 === 2) jingle(k, w.x, w.y, w.z, 0.013); else for (let j = 0; j < 3; j++) k.as("paint").ball(0.0092, i % 3 ? 0xe0b23a : RED, { p: [w.x - (j === 2 ? 0.006 : 0), w.y + (j === 1 ? 0.013 : 0), w.z + (j === 0 ? 0.013 : 0)] }, 7); } bow(k, Y, V(m - 0.036, 0.168, 0), 0.092, c, -1);
  }
}
