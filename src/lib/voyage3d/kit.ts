/* 바다 여행의 만들기 도구 — 색을 꼭짓점에 칠한 도형을 한 덩어리로 합친다(그리기 호출 하나). 결은 matter.ts(그린 무늬)와 photo.ts(표면 사진)가 입힌다. */
import * as T from "three";
import { KIND, kindOf } from "./matter.ts";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Tint = number | ((p: T.Vector3, n: T.Vector3) => T.Color | number);
type Place = { p?: readonly [number, number, number]; r?: readonly [number, number, number]; s?: readonly [number, number, number] | number; /** 결이 흐르는 축(0 x · 1 y · 2 z) — 안 정하면 가장 긴 쪽 */ along?: 0 | 1 | 2 };
const E = new T.Euler(), Q = new T.Quaternion(), V = new T.Vector3(), N = new T.Vector3(), C = new T.Color();
export const mat4 = (o: Place = {}) => new T.Matrix4().compose(new T.Vector3(...(o.p ?? [0, 0, 0])), Q.setFromEuler(E.set(...(o.r ?? [0, 0, 0]))).clone(), typeof o.s === "number" ? new T.Vector3(o.s, o.s, o.s) : new T.Vector3(...(o.s ?? [1, 1, 1])));
/** 결 좌표 — 가장 긴 쪽이 x(나뭇결이 그쪽으로 흐른다). 조각마다 어긋나게 밀어 같은 무늬가 나란히 안 보인다 */
function grain(g: T.BufferGeometry, m: T.Matrix4, nth: number, along?: number): Float32Array {
  g.computeBoundingBox(); const b = g.boundingBox!, e = m.elements, sc = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])], d = [(b.max.x - b.min.x) * sc[0], (b.max.y - b.min.y) * sc[1], (b.max.z - b.min.z) * sc[2]], L = along ?? (d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2), U = (L + 1) % 3, W = (L + 2) % 3, p = g.attributes.position.array, n = g.attributes.position.count, out = new Float32Array(n * 4), o1 = (nth * 0.618) % 1 * 3, o2 = (nth * 0.377) % 1 * 3;
  for (let i = 0; i < n; i++) { out[i * 4] = p[i * 3 + L] * sc[L] + o1; out[i * 4 + 1] = p[i * 3 + U] * sc[U] + o2; out[i * 4 + 2] = p[i * 3 + W] * sc[W] + o2; } return out;
}
/** Kit 를 안 거친 도형(돛 등)에 재질 칸을 단다 */
export function clad(g: T.BufferGeometry, kind: keyof typeof KIND): T.BufferGeometry { const a = grain(g, new T.Matrix4(), 1); for (let i = 3; i < a.length; i += 4) a[i] = KIND[kind]; g.setAttribute("aM", new T.BufferAttribute(a, 4)); return g; }
export class Kit {
  private parts: T.BufferGeometry[] = [];
  /** 이보다 작은 조각(가장 긴 변, m)은 붙이지 않는다 — 멀리 다니는 배를 가볍게 짓는다 */
  coarse = 0;
  /** 둥근 것을 적은 면으로 — 멀리 다니는 배의 등. 빼면 밤에 깜깜해서 모양만 줄인다 */
  plain = false;
  base = new T.Matrix4(); private kind = -1; private nth = 0;
  /** 다음에 붙이는 것들의 재질 — 안 정하면 색으로 짐작한다(matter.kindOf) */
  as(k: keyof typeof KIND | null): this { this.kind = k === null ? -1 : KIND[k]; return this; }
  /** tint 가 "own" 이면 도형이 들고 온 꼭짓점 색(소품 모델)을 쓴다 */
  add(g: T.BufferGeometry, tint: Tint | "own", o: Place | T.Matrix4 = {}): this {
    if (this.coarse) { g.computeBoundingBox(); const s = g.boundingBox!.getSize(V); if (Math.max(s.x, s.y, s.z) < this.coarse) { g.dispose(); return this; } }
    let q = g.index ? g.toNonIndexed() : g.clone(); if (q === g) q = g.clone(); g.dispose();
    for (const k of Object.keys(q.attributes)) if (k !== "position" && k !== "normal" && k !== "aM" && !(k === "color" && tint === "own")) q.deleteAttribute(k);
    const m4 = o instanceof T.Matrix4 ? o : mat4(o), given = !!q.attributes.aM, aM = given ? (q.attributes.aM.array as Float32Array) : grain(q, m4, this.nth++, o instanceof T.Matrix4 ? undefined : o.along);
    q.applyMatrix4(m4).applyMatrix4(this.base);
    if (!q.attributes.normal) q.computeVertexNormals();
    const p = q.attributes.position, nn = q.attributes.normal, c = tint === "own" ? (q.attributes.color.array as Float32Array) : new Float32Array(p.count * 3);
    if (tint !== "own") for (let i = 0; i < p.count; i++) { if (typeof tint === "number") C.setHex(tint); else { const v = tint(V.fromBufferAttribute(p, i), N.fromBufferAttribute(nn, i)); if (typeof v === "number") C.setHex(v); else C.copy(v); } C.toArray(c, i * 3); }
    if (!given) { let kd = this.kind; if (kd < 0) { const mid = Math.floor(p.count / 2) * 3; kd = kindOf(C.setRGB(c[mid], c[mid + 1], c[mid + 2]), typeof tint === "number" ? tint : undefined); } for (let i = 3; i < aM.length; i += 4) aM[i] = kd; q.setAttribute("aM", new T.BufferAttribute(aM, 4)); }
    q.setAttribute("color", new T.BufferAttribute(c, 3)); this.parts.push(q); return this;
  }
  box(w: number, h: number, d: number, tint: Tint, o?: Place) { return this.add(new T.BoxGeometry(w, h, d), tint, o); }
  /** 모서리를 깎은 상자 — 딱딱한 상자보다 빛을 받는다 */
  slab(w: number, h: number, d: number, b: number, tint: Tint, o?: Place) { const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2); s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2); const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * b), bevelSize: b * 0.6, bevelThickness: b, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -(d - 2 * b) / 2); return this.add(g, tint, o); }
  cyl(r0: number, r1: number, h: number, seg: number, tint: Tint, o?: Place) { if (this.plain) seg = Math.min(seg, 4); return this.add(new T.CylinderGeometry(r1, r0, h, seg), tint, o); }
  ball(r: number, tint: Tint, o?: Place, seg = 14) { if (this.plain) seg = Math.min(seg, 6); else if (this.coarse) seg = Math.max(6, Math.round(seg * 0.6)); return this.add(new T.SphereGeometry(r, seg, this.plain ? 4 : Math.max(6, Math.round(seg * 0.7))), tint, o); }
  ring(r: number, t: number, tint: Tint, o?: Place, seg = 18, arc = Math.PI * 2) { return this.add(new T.TorusGeometry(r, t, 7, seg, arc), tint, o); }
  cone(r: number, h: number, seg: number, tint: Tint, o?: Place) { return this.add(new T.ConeGeometry(r, h, seg), tint, o); }
  capsule(r: number, h: number, tint: Tint, o?: Place, seg = 12) { return this.add(new T.CapsuleGeometry(r, h, this.plain ? 2 : 5, this.plain ? 6 : seg), tint, o); }
  lathe(pts: readonly (readonly [number, number])[], seg: number, tint: Tint, o?: Place) { return this.add(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg), tint, o); }
  /** 두 점을 잇는 막대 */
  rod(a: readonly [number, number, number], b: readonly [number, number, number], r: number, tint: Tint, r1 = r, seg = 8) { if (this.coarse && r < 0.15) seg = Math.min(seg, 5); const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), m = new T.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), new T.Vector3(1, 1, 1)); return this.add(new T.CylinderGeometry(r1, r, d.length(), seg), tint, m); }
  empty() { return this.parts.length === 0; }
  build(): T.BufferGeometry { const g = this.parts.length === 1 ? this.parts[0] : mergeGeometries(this.parts, false); for (const p of this.parts) if (p !== g) p.dispose(); this.parts = []; g.computeBoundingSphere(); return g; }
  mesh(m: T.Material): T.Mesh { return new T.Mesh(this.build(), m); }
}
/** 아래가 어둡고 위가 밝은 칠 */
export const fade = (lo: number, hi: number, y0: number, y1: number) => { const a = new T.Color(lo), b = new T.Color(hi), out = new T.Color(); return (p: T.Vector3) => out.copy(a).lerp(b, Math.max(0, Math.min(1, (p.y - y0) / (y1 - y0)))); };
/** 뱃몸 — 단면을 앞뒤로 이어 만든다. len 길이 · beam 폭 · deck 뱃전 높이 · keel 물밑 깊이 · sheer 뱃머리 들림 · sharp 뱃머리 뾰족함 · stern 꽁무니 폭(0 ~ 1). 앞 +X */
export type HullSpec = { len: number; beam: number; deck: number; keel: number; sheer: number; sharp: number; stern: number; flare?: number; inset?: number; stations?: number };
export const hullHalf = (o: HullSpec, t: number) => { const bow = Math.max(0, (t - 0.45) / 0.55), st = Math.max(0, (0.35 - t) / 0.35); return o.beam / 2 * Math.max(0.015, (1 - bow ** o.sharp)) * (1 - (1 - o.stern) * st * st); };
export const hullDeck = (o: HullSpec, t: number) => o.deck + o.sheer * Math.max(0, (t - 0.3) / 0.7) ** 2 + o.sheer * 0.25 * Math.max(0, (0.3 - t) / 0.3) ** 2;
export function hullGeo(o: HullSpec): { shell: T.BufferGeometry; deck: T.BufferGeometry } {
  const n = o.stations ?? 22, m = 9, pos: number[] = [], idx: number[] = [], flare = o.flare ?? 0.22;
  for (let i = 0; i <= n; i++) { const t = i / n, x0 = (t - 0.5) * o.len, w = hullHalf(o, t), top = hullDeck(o, t), rise = Math.max(0, (t - 0.62) / 0.38) ** 2, bot = -o.keel * (1 - rise * 0.9); for (let k = 0; k <= m * 2; k++) { const s = k / m - 1, a = Math.abs(s), y = bot + (top - bot) * a ** 1.7, b = Math.min(1, a ** 0.55) * (1 - flare * (1 - a)); pos.push(x0 + Math.max(0, (t - 0.8) / 0.2) * (y - bot) / Math.max(0.1, top - bot) * o.sheer * 0.9, y, Math.sign(s) * w * b); } }
  const R = m * 2 + 1; for (let i = 0; i < n; i++) for (let k = 0; k < m * 2; k++) { const a = i * R + k, b = a + 1, c = a + R, d = c + 1; idx.push(a, b, c, b, d, c); }
  const s0 = pos.length / 3; pos.push(-o.len / 2, o.deck * 0.4, 0); for (let k = 0; k <= m * 2; k++) pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); for (let k = 0; k < m * 2; k++) idx.push(s0, s0 + k + 2, s0 + k + 1); idx.push(s0, s0 + 1, s0 + m * 2 + 1);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const dp: number[] = [], di: number[] = [], ins = o.inset ?? 0.1; for (let i = 0; i <= n; i++) { const t = i / n, w = hullHalf(o, t) * 0.985, y = hullDeck(o, t) - ins, x = (t - 0.5) * o.len + Math.max(0, (t - 0.8) / 0.2) * o.sheer * 0.9 * (1 - ins / Math.max(0.2, o.deck + o.keel)); dp.push(x, y, -w, x, y, w); if (i < n) { const a = i * 2; di.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const d = new T.BufferGeometry(); d.setAttribute("position", new T.Float32BufferAttribute(dp, 3)); d.setIndex(di); d.computeVertexNormals();
  return { shell: g, deck: d };
}
/** 갑판 널판 — 줄 사이를 조금 띄워 밑판(짙은 색)이 줄눈으로 보인다. 널판 너비는 같고 뱃전에서 잘린다 */
export function deckPlanks(o: HullSpec, wide = 0.24, half = (t: number) => hullHalf(o, t) * 0.98): T.BufferGeometry {
  const n = o.stations ?? 22, ins = o.inset ?? 0.1, pos: number[] = [], idx: number[] = [], at = (i: number) => { const t = i / n; return { x: (t - 0.5) * o.len + Math.max(0, (t - 0.8) / 0.2) * o.sheer * 0.9 * (1 - ins / Math.max(0.2, o.deck + o.keel)), y: hullDeck(o, t) - ins + 0.016, w: half(t) }; };
  for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), w = Math.max(a.w, b.w); for (let j = Math.floor(-w / wide); j * wide < w; j++) { const l = j * wide + 0.014, r = (j + 1) * wide - 0.014, c = (z: number, q: number) => Math.max(-q, Math.min(q, z)), k = pos.length / 3; if (c(l, a.w) >= c(r, a.w) && c(l, b.w) >= c(r, b.w)) continue; pos.push(a.x, a.y, c(l, a.w), a.x, a.y, c(r, a.w), b.x, b.y, c(l, b.w), b.x, b.y, c(r, b.w)); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const solid = (o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02, ...o });
export function disposeTree(root: T.Object3D) { root.traverse((o) => { const m = o as T.Mesh; if (o.userData.glbShared) return; m.geometry?.dispose?.(); const mt = m.material; for (const x of Array.isArray(mt) ? mt : mt ? [mt] : []) { for (const v of Object.values(x)) if (v instanceof T.Texture) v.dispose(); x.dispose(); } }); }
