/* 한 폭으로 드리우는 천(2027-01-01) — 긴 치마 · 코트 자락.
 * 다리마다 따로 붙인 통은 걸음을 벌리면 통바지로 갈라져 보인다. 여기서는 높이마다 두 다리를 함께 감싸는 테두리를 구해 한 장으로 잇는다.
 * 서고 · 앉고 · 춤춰도 다리가 비집고 나오지 않는다. 재질은 사람과 같은 것 하나(새 셰이더 없음), 자리는 만들 때 잡은 배열에만 쓴다(프레임마다 새로 만드는 것 없음). */
import * as T from "three";
import { clad } from "./kit.ts";

/** 한 줄 — s: 엉덩이 관절에서 다리를 따라 내려간 길이(음수는 허리 쪽), r: 다리에서 천까지, f: 주름 깊이, k: 색 번호 */
export type DrapeRow = { s: number; r: number; f: number; k: number };
export type DrapeSpec = {
  rows: readonly DrapeRow[];
  /** 허리 · 골반 높이의 몸통 겉면(몸통 좌표) */
  body: (y: number, a: number) => T.Vector3;
  tint: (k: number, p: T.Vector3, a: number) => number;
  seg: number; folds: number; kind: "cloth" | "rubber" | "metal";
  /** 앞이 겹치는 자락(코트) — 겹침이 시작하는 각과 겹치는 각 */
  lap?: readonly [from: number, over: number];
};
type Leg = { up: T.Object3D; low: T.Object3D; end: T.Object3D; l1: number; l2: number };
/** 몸통 좌표에서 엉덩이 관절의 높이(hero.ts 의 다리 자리) */
export const HIP_Y = -0.04;
const SOFT = 0.12, FLOOR = 0.012, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const P = [new T.Vector3(), new T.Vector3()], D = [new T.Vector3(), new T.Vector3()], U = new T.Vector3(), L = new T.Vector3(), C = new T.Vector3(), W = new T.Vector3(), N = new T.Vector3(), F = new T.Vector3(), Z = new T.Vector3(), Z0 = new T.Vector3(), C2 = new T.Vector3(), W2 = new T.Vector3(), Q = [new T.Vector3(), new T.Vector3()];

/** 다리를 따라 s 만큼 내려간 자리와 방향 — 무릎은 둥글게 돈다 */
function along(l: Leg, s: number, p: T.Vector3, d: T.Vector3) {
  U.subVectors(l.low.position, l.up.position).normalize(); L.subVectors(l.end.position, l.low.position).normalize(); const u = (s - l.l1 + SOFT) / (2 * SOFT);
  if (u <= 0) { p.copy(l.up.position).addScaledVector(U, s); d.copy(U); } else if (u >= 1) { p.copy(l.low.position).addScaledVector(L, s - l.l1); d.copy(L); }
  else { const a = -SOFT * (1 - u) * (1 - u), b = SOFT * u * u; p.copy(l.low.position).addScaledVector(U, a).addScaledVector(L, b); d.copy(U).multiplyScalar(1 - u).addScaledVector(L, u).normalize(); }
}
export class Drape {
  mesh: T.Mesh; private spec: DrapeSpec; private n: number; private m: number; private ang: Float32Array; private cos: Float32Array; private sin: Float32Array; private out: Float32Array; private top: Float32Array; private fold: Float32Array; private back: Float32Array; /** 주름의 자리(둘레마다 미리 구한 cos · sin 두 벌) — 점마다 삼각함수를 부르지 않는다 */ private wave: Float32Array; private lag = 0; private born = false;
  constructor(spec: DrapeSpec, mat: T.Material) {
    this.spec = spec;
    const { rows, seg, lap } = spec, n = (this.n = rows.length), m = (this.m = lap ? seg + 3 : seg + 1), g = new T.BufferGeometry(), idx: number[] = [], col = new Float32Array(n * m * 3), q = new T.Color();
    this.ang = new Float32Array(m); this.cos = new Float32Array(m); this.sin = new Float32Array(m); this.out = new Float32Array(m); this.top = new Float32Array(n * m * 3); this.fold = new Float32Array(n * m); this.back = new Float32Array(m); this.wave = new Float32Array(m * 4);
    for (let j = 0; j < m; j++) { const t = Math.min(1, j / seg), a = lap ? lap[0] + t * (Math.PI * 2 + lap[1]) : t * Math.PI * 2; this.ang[j] = a; this.cos[j] = Math.cos(a); this.sin[j] = Math.sin(a); this.back[j] = sm(0.35, -0.5, Math.cos(a)); { const A = spec.folds * a + 1.1 * Math.sin(2 * a + 0.7), B = (spec.folds + 4) * a + 2; this.wave.set([0.72 * Math.cos(A), 0.72 * Math.sin(A), 0.34 * Math.cos(B), 0.34 * Math.sin(B)], j * 4); } /* 겹친 자락은 한 바퀴 도는 동안 조금씩 바깥으로 나온다. 끝의 두 줄은 천 두께만큼 안으로 접는다 */ this.out[j] = lap ? 0.013 * t - (j > seg ? 0.0055 * (j - seg) : 0) : 0; }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = (i * m + j) * 3, a = this.ang[j], p = spec.body(HIP_Y - rows[i].s, a); this.top[o] = p.x + this.cos[j] * this.out[j]; this.top[o + 1] = p.y; this.top[o + 2] = p.z + this.sin[j] * this.out[j]; if (i < n - 1 && j < m - 1) { const A = i * m + j; idx.push(A, A + 1, A + m, A + 1, A + m + 1, A + m); } }
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * m * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n * m * 3), 3).setUsage(T.DynamicDrawUsage)); g.setIndex(idx); this.mesh = new T.Mesh(g, mat);
    // 곧게 선 모습으로 한 번 드리워 천 결 · 색의 자리를 정한다 — 그 뒤로 움직여도 무늬는 천에 붙어 있다
    const stand = (z: number): Leg => { const at = (y: number) => { const o = new T.Object3D(); o.position.set(0, y, z); return o; }; return { up: at(HIP_Y), low: at(HIP_Y - 0.44), end: at(HIP_Y - 0.86), l1: 0.44, l2: 0.42 }; }, body = new T.Object3D(); body.updateMatrix(); this.lay(body, [stand(0.088), stand(-0.088)], 0, 0, -9);
    const pos = g.attributes.position.array, v = new T.Vector3(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = (i * m + j) * 3; q.setHex(spec.tint(rows[i].k, v.set(pos[o], pos[o + 1], pos[o + 2]), this.ang[j])).multiplyScalar(1 + 13 * this.fold[i * m + j]).toArray(col, o); }
    g.setAttribute("color", new T.BufferAttribute(col, 3)); clad(g, spec.kind); g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 1.3); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.born = false;
  }
  /** 몸통과 두 다리가 놓인 뒤에 부른다(모두 같은 부모 좌표) */
  lay(body: T.Object3D, legs: readonly Leg[], time: number, dt: number, floor = FLOOR) {
    const { rows, folds } = this.spec, { n, m, cos, sin, out, top, fold, back, wave } = this, pa = this.mesh.geometry.attributes.position as T.BufferAttribute, na = this.mesh.geometry.attributes.normal as T.BufferAttribute, pos = pa.array as Float32Array, nor = na.array as Float32Array, e = body.matrix.elements, len = rows[n - 1].s, yaw = body.rotation.y;
    if (!this.born) { this.lag = yaw; this.born = true; } this.lag += (yaw - this.lag) * Math.min(1, dt * 4.5); const swirl = Math.max(-0.5, Math.min(0.5, this.lag - yaw)); Z0.set(e[8], e[9], e[10]);
    for (let i = 0; i < n; i++) {
      const R = rows[i], s = R.s, w0 = sm(0, 0.24, s), v = Math.max(0, s / len), v2 = v * v; for (let q = 0; q < 2; q++) { const l = legs[q]; along(l, s, P[q], D[q]); /* 뒤쪽 천은 굽은 무릎을 따라가지 않고 엉덩이에서 밑단까지 곧게 늘어진다 */ Q[q].subVectors(l.end.position, l.up.position).multiplyScalar(s / (l.l1 + l.l2)).add(l.up.position); }
      C.addVectors(P[0], P[1]).multiplyScalar(0.5); W.subVectors(P[0], P[1]).multiplyScalar(0.5); C2.addVectors(Q[0], Q[1]).multiplyScalar(0.5); W2.subVectors(Q[0], Q[1]).multiplyScalar(0.5); N.addVectors(D[0], D[1]).normalize(); Z.copy(Z0).addScaledVector(N, -Z0.dot(N)).normalize(); F.crossVectors(Z, N);
      const gx = v2 * 0.011 * Math.sin(time * 1.25 - s * 2.4), gz = v2 * 0.009 * Math.sin(time * 0.93 - s * 2.1 + 1); C.x += gx; C.z += gz; C2.x += gx; C2.z += gz; C2.sub(C); W2.sub(W); const wf = W.dot(F), wz = W.dot(Z), flat = Math.sqrt(Math.max(0, 1 - N.y * N.y)), drift = swirl * v + 0.1 * v * Math.sin(time * 0.8 - s * 3), /* 앉으면 허벅지 위의 천은 몸통이 아니라 허벅지를 따른다 */ wSit = sm(-0.05, 0.07, s) * sm(0.35, 0.8, flat), /* 짧은 치마는 앉으면 뒤도 허벅지를 따른다 — 긴 치마만 종아리 뒤로 곧게 내려온다 */ hang = len > 0.7 ? 1 : 1 - 0.9 * sm(0.3, 0.75, flat), fa = folds * drift + s * 0.9, fb = (folds + 4) * drift - s * 1.3, ca = Math.cos(fa), sa = Math.sin(fa), cb = Math.cos(fb), sb = Math.sin(fb);
      for (let j = 0; j < m; j++) {
        const o = (i * m + j) * 3, c = cos[j], z = sin[j], bk = back[j] * hang, q = j * 4, w = Math.max(w0, wSit * (1 - back[j])), h = wf * c + wz * z, side = h / Math.sqrt(h * h + 0.0016); fold[i * m + j] = R.f * (wave[q] * ca - wave[q + 1] * sa + wave[q + 2] * cb - wave[q + 3] * sb); const r = R.r + out[j] + fold[i * m + j];
        let x = C.x + C2.x * bk + (W.x + W2.x * bk) * side + r * (F.x * c + Z.x * z), y = C.y + C2.y * bk + (W.y + W2.y * bk) * side + r * (F.y * c + Z.y * z), zz = C.z + C2.z * bk + (W.z + W2.z * bk) * side + r * (F.z * c + Z.z * z);
        if (w < 1) { const tx = top[o], ty = top[o + 1], tz = top[o + 2], bx = e[0] * tx + e[4] * ty + e[8] * tz + e[12], by = e[1] * tx + e[5] * ty + e[9] * tz + e[13], bz = e[2] * tx + e[6] * ty + e[10] * tz + e[14]; x = bx + (x - bx) * w; y = by + (y - by) * w; zz = bz + (zz - bz) * w; }
        pos[o] = x; pos[o + 1] = y < floor ? floor : y; pos[o + 2] = zz;
      }
    }
    // 면의 방향 — 옆 점 · 아래 점과의 차이로
    const ring = !this.spec.lap; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const o = (i * m + j) * 3, l = (i * m + (j > 0 ? j - 1 : ring ? m - 2 : 0)) * 3, r = (i * m + (j < m - 1 ? j + 1 : ring ? 1 : m - 1)) * 3, u = (Math.max(0, i - 1) * m + j) * 3, d = (Math.min(n - 1, i + 1) * m + j) * 3, ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); nor[o] = x * k; nor[o + 1] = y * k; nor[o + 2] = z * k;
    }
    pa.needsUpdate = true; na.needsUpdate = true;
  }
}
/** 조절점 [길이, 반지름, 주름] 사이를 매끄럽게 나눈 줄들 */
export function drapeRows(pts: readonly (readonly [s: number, r: number, f: number])[], n: number, k = 0): DrapeRow[] {
  const c = pts.map(([s, r, f]) => new T.Vector3(s, r, f)), at = new T.Vector3(); return Array.from({ length: n + 1 }, (_, i) => { const s = c[0].x + (c[c.length - 1].x - c[0].x) * i / n; let q = 0; while (q < c.length - 2 && c[q + 1].x < s) q++; const t = (s - c[q].x) / (c[q + 1].x - c[q].x), A = c[Math.max(0, q - 1)], D1 = c[Math.min(c.length - 1, q + 2)], h = (key: "y" | "z") => T.MathUtils.clamp(0.5 * (2 * c[q][key] + (c[q + 1][key] - A[key]) * t + (2 * A[key] - 5 * c[q][key] + 4 * c[q + 1][key] - D1[key]) * t * t + (3 * c[q][key] - A[key] - 3 * c[q + 1][key] + D1[key]) * t ** 3), 0, 1); at.set(s, h("y"), h("z")); return { s, r: at.y, f: at.z, k }; });
}
/** 밑단 — 굵기 R 의 말이(털단 · 시접)와 안으로 접혀 올라가는 안감. 아래에서 올려다봐도 뚫려 보이지 않는다 */
export function drapeHem(main: readonly DrapeRow[], R: number, k: number, lining: number, n = 6): DrapeRow[] {
  const last = main[main.length - 1], up = main.reduce((a, b) => (Math.abs(b.s - last.s + 0.14) < Math.abs(a.s - last.s + 0.14) ? b : a));
  const roll = Array.from({ length: n + 1 }, (_, i) => { const a = -0.15 + i / n * (Math.PI + 0.3); return { s: last.s + R - R * Math.cos(a), r: last.r - R * 0.35 + R * Math.sin(a), f: last.f, k }; });
  return [...roll, { s: last.s - 0.01, r: last.r - R * 0.5 - 0.008, f: last.f, k: lining }, { s: up.s, r: up.r - 0.02, f: up.f, k: lining }];
}
