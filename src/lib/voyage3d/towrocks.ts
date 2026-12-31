/* 끌려가는 대물(2026-12-31) — 길 위에 솟는 바위 다섯과 둘레 거품. 자리는 lib/seatow 의 towRock(두 화면이 같은 값), 여기는 모양만.
 * 앞의 넷과 막 지난 하나만 그린다. 다가오면 물을 가르고 올라오고 지나면 잠긴다. */
import * as T from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clad, solid } from "./kit.ts";
import { dress } from "./matter.ts";
import { rockFrom, towArc, towAt, towRock, type Haul } from "../seatow.ts";

export const TOW_ROCKS = 5;
const HI = 2.5;
/** 깨진 바위 하나 — 위가 뾰족하고 옆이 깎인 덩어리 둘. 반지름 1 기준 */
export function rockGeo(seed: number): T.BufferGeometry {
  const g = new T.IcosahedronGeometry(1, 5), p = g.getAttribute("position") as T.BufferAttribute, col = new Float32Array(p.count * 3), v = new T.Vector3(), c = new T.Color(), wet = new T.Color(0x3c423f), dry = new T.Color(0x8b8577), weed = new T.Color(0x4a5a34);
  const cuts = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + seed, y = Math.sin(i * 1.7 + seed * 3) * 0.7; return { n: new T.Vector3(Math.cos(a), y, Math.sin(a)).normalize(), d: 0.6 + 0.22 * Math.abs(Math.sin(i * 5.1 + seed)) }; });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); for (const k of cuts) { const o = v.dot(k.n) - k.d; if (o > 0) v.addScaledVector(k.n, -o * 0.92); }
    const r = 1 + 0.07 * Math.sin(v.x * 7 + seed * 2) * Math.sin(v.y * 9 + seed) * Math.cos(v.z * 8) + 0.03 * Math.sin(v.y * 26 + v.x * 5); v.multiplyScalar(r); v.y = v.y * 1.25 + Math.max(0, v.y) * 0.55 * (1 - Math.min(1, Math.hypot(v.x - 0.18, v.z) * 1.1));
    p.setXYZ(i, v.x, v.y, v.z); const h = v.y + 0.1 * Math.sin(v.x * 6 + v.z * 5); c.copy(wet).lerp(dry, T.MathUtils.smoothstep(h, 0.34, 0.75)); if (h < 0.42) c.lerp(weed, 0.55 * T.MathUtils.smoothstep(h, 0.05, 0.3)); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return clad(g, "rock");
}
/** 둘레 거품 — 안쪽이 진하고 밖으로 옅어지는 울퉁불퉁한 고리 */
function foamGeo(): T.BufferGeometry {
  const N = 40, pos: number[] = [], col: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, w = 1 + 0.16 * Math.sin(a * 5) + 0.1 * Math.sin(a * 9 + 1); for (const [r, k] of [[0.7, 0.75], [1.12 * w, 0.5], [1.75 * w, 0]] as const) { pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); col.push(1, 1, 1, k); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g;
}

/** 물 위로 드러난 큰 등 — 무엇인지는 건져 봐야 안다. 길이 4.4m, 머리가 +x */
export function backGeo(): T.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 26, M = 12, top = new T.Color(0x16242e), low = new T.Color(0x5f7683), c = new T.Color();
  for (let i = 0; i <= N; i++) { const u = i / N, x = 2.2 - u * 4.4, w = 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.9)), 0.72) * (1 - 0.72 * Math.max(0, u - 0.45) / 0.55), hh = w * 0.95; for (let j = 0; j <= M; j++) { const a = (j / M) * Math.PI; pos.push(x, Math.sin(a) * hh - 0.18, Math.cos(a) * w); c.copy(low).lerp(top, Math.pow(Math.sin(a), 0.7)); col.push(c.r, c.g, c.b); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  /* 지느러미 — 등(뒤로 누운 낫 모양) · 꼬리 끝. 앞뒤 두 장을 조금 벌려 두께를 준다 */
  const fin = (pts: readonly (readonly [number, number])[], thick: number) => { const base = pos.length / 3; for (const z of [thick, -thick]) for (const [x, y] of pts) { const edge = y > 0.5 ? 0.15 : 1; pos.push(x, y, z * edge); c.copy(top).lerp(low, 0.18); col.push(c.r, c.g, c.b); } const n = pts.length; for (let i = 1; i < n - 1; i++) { idx.push(base, base + i, base + i + 1, base + n, base + n + i + 1, base + n + i); } for (let i = 0; i < n; i++) { const k = (i + 1) % n; idx.push(base + i, base + n + i, base + k, base + k, base + n + i, base + n + k); } };
  fin([[0.62, 0.26], [0.4, 0.62], [0.08, 0.98], [-0.26, 1.16], [-0.2, 0.86], [-0.24, 0.56], [-0.36, 0.3]], 0.07); fin([[-1.95, -0.05], [-2.2, 0.32], [-2.62, 0.72], [-2.5, 0.3], [-2.44, -0.1]], 0.05);
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); const flat = g.toNonIndexed(); g.dispose(); flat.deleteAttribute("normal"); const m = mergeVertices(flat, 1e-4); flat.dispose(); m.computeVertexNormals(); return clad(m, "skin");
}

export class TowRocks {
  root = new T.Group(); private back: T.Mesh; private backUp = 0; private at = { x: 0, z: 0, h: 0 }; private up = new Float32Array(TOW_ROCKS); private no = new Int32Array(TOW_ROCKS).fill(-1); private rocks: T.Mesh[] = []; private foams: T.Mesh[] = [];
  constructor() {
    const mat = dress(solid({ roughness: 0.9 }), "tow-rock"), foam = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide }), shapes = [rockGeo(1.3), rockGeo(4.1)], ring = foamGeo();
    for (let i = 0; i < TOW_ROCKS; i++) { const r = new T.Mesh(shapes[i % 2], mat), f = new T.Mesh(ring, foam); r.castShadow = r.receiveShadow = true; f.renderOrder = 3; this.rocks.push(r); this.foams.push(f); this.root.add(r, f); }
    this.back = new T.Mesh(backGeo(), dress(solid({ roughness: 0.32 }), "tow-back")); (this.back.material as T.MeshStandardMaterial).side = T.DoubleSide; this.back.castShadow = true; this.back.visible = false; this.root.add(this.back); this.root.visible = false;
  }
  /** 앞에서 끄는 물고기 — 등과 지느러미만 물 위로. 숨 쉬듯 잠겼다 떠오른다 */
  fish(at: { x: number; z: number } | null, yaw: number, dt: number, t: number, yAt: (x: number, z: number) => number) {
    this.backUp += ((at ? 1 : 0) - this.backUp) * (1 - Math.exp(-dt * 1.6)); const b = this.back; b.visible = this.backUp > 0.03; if (!b.visible) return; if (at) { b.position.x = at.x; b.position.z = at.z; b.rotation.set(Math.sin(t * 1.7) * 0.16, -yaw, Math.sin(t * 1.15) * 0.13); }
    b.position.y = yAt(b.position.x, b.position.z) - 0.34 + Math.sin(t * 1.15 + 1) * 0.24 - (1 - this.backUp) * 1.6;
  }
  /** h 가 null 이면 남은 바위가 잠기고 사라진다 */
  step(h: Haul | null, now: number, dt: number, t: number, yAt: (x: number, z: number) => number, rise: (x: number, z: number, r: number) => void) {
    if (!h && !this.root.visible) return; const arc = h ? towArc(h, now) : 0, from = h ? rockFrom(arc) : 0; let any = false;
    for (let i = 0; i < TOW_ROCKS; i++) {
      const rock = this.rocks[i], foam = this.foams[i]; let want = 0;
      if (h) { const n = from + ((i - (from % TOW_ROCKS) + TOW_ROCKS) % TOW_ROCKS); if (this.no[i] !== n && this.up[i] < 0.02) { this.no[i] = n; const k = towRock(h, n); towAt(h, k.arc, k.u, this.at); rock.position.set(this.at.x, 0, this.at.z); rock.rotation.y = n * 2.1; rock.scale.setScalar(k.r); rise(this.at.x, this.at.z, k.r); } want = this.no[i] === n ? 1 : 0; }
      this.up[i] += (want - this.up[i]) * (1 - Math.exp(-dt * (want ? 2.2 : 3.4))); const u = this.up[i], on = u > 0.02; rock.visible = foam.visible = on; if (!on) continue; any = true;
      const y = yAt(rock.position.x, rock.position.z), r = rock.scale.x; rock.position.y = (u - 1) * HI * r * 0.8 - 0.1 * r; foam.position.set(rock.position.x, y + 0.07, rock.position.z); foam.rotation.y = t * 0.15 + i; foam.scale.setScalar(r * u * (1 + 0.09 * Math.sin(t * 1.9 + i * 2)));
    }
    this.root.visible = any || !!h || this.backUp > 0.03;
  }
}
