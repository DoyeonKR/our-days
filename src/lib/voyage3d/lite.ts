/* 멀리 있는 것 · 물에 비친 것의 가벼운 모습(2026-12-30) — 점은 그대로 같이 쓰고 삼각형만 줄인다.
 * 점을 새로 만들지 않으니 메모리는 번호표(index)만큼만 늘고, 뼈로 움직이는 몸 · 찌그러진 배도 원래 모습을 그대로 따라온다. */
import * as T from "three";

const made = new WeakMap<T.BufferGeometry, Map<string, T.BufferGeometry>>();
/** 같은 점을 쓰고 삼각형 번호만 다른 모습 */
function share(g: T.BufferGeometry, idx: number[]): T.BufferGeometry {
  const o = new T.BufferGeometry(); for (const k of Object.keys(g.attributes)) o.setAttribute(k, g.attributes[k]);
  Object.assign(o.morphAttributes, g.morphAttributes); o.morphTargetsRelative = g.morphTargetsRelative;
  o.setIndex(new T.BufferAttribute(g.attributes.position.count > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); o.boundingSphere = g.boundingSphere?.clone() ?? null; o.boundingBox = g.boundingBox?.clone() ?? null; g.addEventListener("dispose", () => o.dispose()); return o;
}
/** 한 칸(cell, m) 안에서 같은 쪽을 보는 점들을 맨 앞 점 하나로 묶고, 납작해진 삼각형은 버린다. 보는 쪽까지 나눠서 가는 줄기 · 난간이 선으로 뭉개지지 않는다 */
export function lite(g: T.BufferGeometry, cell: number): T.BufferGeometry {
  const memo = made.get(g) ?? new Map<string, T.BufferGeometry>(), key = `c${cell}`, hit = memo.get(key); if (hit) return hit; made.set(g, memo);
  const p = g.attributes.position, n = g.attributes.normal, to = new Uint32Array(p.count), first = new Map<number, number>();
  for (let i = 0; i < p.count; i++) { const side = n ? (n.getX(i) > 0 ? 1 : 0) + (n.getY(i) > 0.5 ? 2 : n.getY(i) < -0.5 ? 4 : 0) + (n.getZ(i) > 0 ? 8 : 0) : 0, k = (((Math.round(p.getX(i) / cell) + 4096) * 8192 + Math.round(p.getY(i) / cell) + 4096) * 8192 + Math.round(p.getZ(i) / cell) + 4096) * 16 + side, f = first.get(k); if (f === undefined) { first.set(k, i); to[i] = i; } else to[i] = f; }
  const ix = g.index, count = ix ? ix.count : p.count, out: number[] = [], seen = new Set<number>(), V = p.count;
  for (let i = 0; i + 2 < count; i += 3) { const a = to[ix ? ix.getX(i) : i], b = to[ix ? ix.getX(i + 1) : i + 1], c = to[ix ? ix.getX(i + 2) : i + 2]; if (a === b || b === c || a === c) continue; const m = Math.min(a, b, c), k = m === a ? (a * V + b) * V + c : m === b ? (b * V + c) * V + a : (c * V + a) * V + b; if (seen.has(k)) continue; seen.add(k); out.push(a, b, c); }
  const r = share(g, out); memo.set(key, r); return r;
}
/** 섬의 땅 — 고리 rings × 둘레 seg 의 격자를 하나씩 건너뛰어 4분의 1로. 가장자리(물가 밖) 고리와 한가운데는 그대로 닿는다 */
export function liteGrid(g: T.BufferGeometry, rings: number, seg: number): T.BufferGeometry {
  const memo = made.get(g) ?? new Map<string, T.BufferGeometry>(), hit = memo.get("grid"); if (hit) return hit; made.set(g, memo);
  const out: number[] = [], p = g.attributes.position, y = (j: number) => p.getY(j);
  for (let i = 0; i < rings; i += 2) for (let k = 0; k < seg; k += 2) { const a = i * seg + k, b = i * seg + (k + 2) % seg, d = Math.min(rings, i + 2) * seg + k, e = Math.min(rings, i + 2) * seg + (k + 2) % seg; if (Math.abs(y(a) - y(e)) < Math.abs(y(b) - y(d))) out.push(a, b, e, a, e, d); else out.push(a, b, d, b, e, d); }
  const r = share(g, out); memo.set("grid", r); return r;
}
export const triCount = (g: T.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
/** 물에 비친 그림을 그리는 동안만 가벼운 모습으로 바꿔 끼운다 — 화면의 0.45배로 그리고 물결이 흔들어 놓아 줄인 티가 나지 않는다.
 *  처음 보는 모양은 한 프레임에 하나씩만 만든다(배를 갈아탄 순간 한꺼번에 만들면 그 프레임이 멎는다) */
export class Swap {
  private on: T.Mesh[] = []; private was: T.BufferGeometry[] = []; private room = 1;
  private see = (o: T.Object3D) => { const m = o as T.Mesh; if (m.isMesh && !Array.isArray(m.material)) this.want(m, 0.12); };
  want(m: T.Mesh, cell: number) { const g = m.geometry; if (triCount(g) < 1200 || g.drawRange.count !== Infinity) return; let l = made.get(g)?.get(`c${cell}`); if (!l) { if (!this.room) return; this.room = 0; l = lite(g, cell); } this.put(m, l); }
  put(m: T.Mesh, g: T.BufferGeometry) { this.on.push(m); this.was.push(m.geometry); m.geometry = g; }
  take(roots: readonly T.Object3D[]) { for (const r of roots) r.traverseVisible(this.see); }
  back() { for (let i = this.on.length - 1; i >= 0; i--) this.on[i].geometry = this.was[i]; this.on.length = 0; this.was.length = 0; this.room = 1; }
}
