/* 대결에서 던지는 것들의 몸 바꾸기(2026-12-29) — 릴을 휘감는 장어 · 부푸는 가시복. 뼈로는 몸을 고리로 말거나 공처럼 부풀릴 수 없어, 쉬는 자세의 점을 구워 두고 점마다 옮긴다.
 * 장면(duelstage — 사람 손에 붙은 것)과 릴 위 그림(design/aqua3d-review/tools/duelart 가 구운 public/aqua/duel)이 같은 코드라 두 곳의 생김새가 같다.
 * 모두 몸길이 1 · 머리 +x · 등 +y 로 맞춘 자리에서 계산한다. */
import * as T from "three";

export type Rest = { geo: T.BufferGeometry; mat: T.Material | T.Material[]; p: Float32Array; n: Float32Array };
const ss = (x: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** 뼈 달린 모델의 쉬는 자세를 점으로 굽는다(재질은 나눠 쓴다 — 지울 것은 geo 뿐) */
export function bakeRest(src: T.Object3D): Rest | null {
  let m: T.SkinnedMesh | null = null; src.updateMatrixWorld(true); src.traverse((o) => { const s = o as T.SkinnedMesh; if (s.isSkinnedMesh && (!m || s.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = s; }); if (!m) return null;
  const mesh = m as T.SkinnedMesh, g = mesh.geometry, N = g.attributes.position.count, p = new Float32Array(N * 3), n = new Float32Array(N * 3), v = new T.Vector3(), q = new T.Vector3(), nm = g.attributes.normal, b = new T.Box3();
  mesh.skeleton.update();
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(g.attributes.position, i); q.fromBufferAttribute(nm, i).multiplyScalar(0.01).add(v); mesh.applyBoneTransform(i, v); mesh.applyBoneTransform(i, q); v.applyMatrix4(mesh.matrixWorld); q.applyMatrix4(mesh.matrixWorld).sub(v).normalize(); v.toArray(p, i * 3); q.toArray(n, i * 3); b.expandByPoint(v); }
  const c = b.getCenter(new T.Vector3()), k = 1 / Math.max(1e-6, b.max.x - b.min.x); for (let i = 0; i < N; i++) { p[i * 3] = (p[i * 3] - c.x) * k; p[i * 3 + 1] = (p[i * 3 + 1] - c.y) * k; p[i * 3 + 2] = (p[i * 3 + 2] - c.z) * k; }
  const geo = new T.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) if (!/^(position|normal|skin)/.test(name)) geo.setAttribute(name, (a as T.BufferAttribute).clone()); if (g.index) geo.setIndex(g.index.clone());
  geo.setAttribute("position", new T.BufferAttribute(p.slice(), 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute("normal", new T.BufferAttribute(n.slice(), 3).setUsage(T.DynamicDrawUsage)); return { geo, mat: mesh.material, p, n };
}
const done = (r: Rest) => { r.geo.attributes.position.needsUpdate = true; r.geo.attributes.normal.needsUpdate = true; };

/** 휘감기 — z 축을 둘러 감는다. turns 바퀴 · R 반지름(머리 쪽) · grow 꼬리로 갈수록 벌어지는 몫 · pitch 한 바퀴에 앞뒤로 비키는 거리 · fat 굵기 · lift 머리를 드는 몫(0 ~ 1) · at 도는 각도 · wave 꿈틀거림 */
export type Coil = { turns: number; R: number; grow: number; pitch: number; fat: number; lift: number; at: number; wave: number };
export function coil(r: Rest, c: Coil) {
  const P = r.geo.attributes.position.array as Float32Array, N = r.geo.attributes.normal.array as Float32Array;
  for (let i = 0; i < P.length; i += 3) {
    const s = 0.5 - r.p[i], a = c.at - s * c.turns * Math.PI * 2, up = c.lift * (1 - ss(s, 0, 0.2)) ** 2, R = c.R * (1 + c.grow * s) + Math.sin(s * 19 + c.wave) * c.R * 0.035 + up * c.R * 0.5, C = Math.cos(a), S = Math.sin(a), y = r.p[i + 1] * c.fat, z = r.p[i + 2] * c.fat, m = R + y;
    P[i] = C * m; P[i + 1] = S * m; P[i + 2] = z - s * c.turns * c.pitch + up * c.R * 0.35; const nx = r.n[i], ny = r.n[i + 1]; N[i] = C * ny - S * nx; N[i + 1] = S * ny + C * nx; N[i + 2] = r.n[i + 2];
  }
  done(r);
}

/** 가시복의 몸통 — 이 안의 점만 공이 된다(주둥이 끝 · 꼬리 · 지느러미 막은 그대로). 값은 모델에서 쟀다 */
const BALL = { x: 0.09, r: 0.33, from: -0.27, to: 0.44 };
export type Puff = Rest & { prof: Float32Array; spikes: T.BufferGeometry; base: Int32Array };
const BINS = 24, bin = (x: number) => Math.max(0, Math.min(BINS - 1, ((x + 0.5) * BINS) | 0));
/** 가시복 준비 — 몸 굵기를 x 마다 재고(지느러미에 끌려가지 않게 아래에서 7할 자리), 가시 뿌리를 몸에 고르게 고른다 */
export function puffRest(r: Rest, spikes = 170): Puff {
  const lists: number[][] = Array.from({ length: BINS }, () => []), prof = new Float32Array(BINS); for (let i = 0; i < r.p.length; i += 3) lists[bin(r.p[i])].push(Math.hypot(r.p[i + 1], r.p[i + 2])); lists.forEach((l, i) => { l.sort((a, b) => a - b); prof[i] = l[(l.length * 0.7) | 0] ?? 0.02; });
  const base: number[] = [], M = r.p.length / 3; for (let k = 0; k < spikes * 40 && base.length < spikes; k++) { const i = (k * 7919 + 13) % M, x = r.p[i * 3], y = r.p[i * 3 + 1], z = r.p[i * 3 + 2], d = Math.hypot(y, z); if (x < BALL.from + 0.05 || x > 0.33 || d > prof[bin(x)] * 1.12 || d < prof[bin(x)] * 0.6) continue; if (base.some((j) => Math.hypot(r.p[j * 3] - x, r.p[j * 3 + 1] - y, r.p[j * 3 + 2] - z) < 0.042)) continue; base.push(i); }
  const geo = new T.BufferGeometry(), idx: number[] = []; geo.setAttribute("position", new T.BufferAttribute(new Float32Array(base.length * 12), 3).setUsage(T.DynamicDrawUsage)); for (let i = 0; i < base.length; i++) { const v = i * 4; idx.push(v, v + 1, v + 3, v + 1, v + 2, v + 3, v + 2, v, v + 3); } geo.setIndex(idx); geo.computeVertexNormals();
  return { ...r, prof, spikes: geo, base: Int32Array.from(base) };
}
/** 부풀리기 — k 0 쉬는 몸 ~ 1 공 */
export function puff(r: Puff, k: number) {
  const P = r.geo.attributes.position.array as Float32Array, N = r.geo.attributes.normal.array as Float32Array;
  for (let i = 0; i < P.length; i += 3) {
    const x = r.p[i], y = r.p[i + 1], z = r.p[i + 2], d = Math.hypot(y, z) || 1e-5, pr = r.prof[bin(x)], in0 = ss(x, BALL.from - 0.09, BALL.from + 0.06) * (1 - ss(x, BALL.to - 0.06, BALL.to + 0.05)), w = in0 * k, u = (x - BALL.x) / BALL.r;
    /* 배가 더 부푼다(진짜 복어도 물을 배에 채운다). 몸 밖으로 뻗은 지느러미는 늘어나지 않고 표면을 따라 밀려난다 */
    const ball = Math.sqrt(Math.max(0.08, 1 - u * u)) * BALL.r * (y < 0 ? 1.1 : 0.97), to = d <= pr ? (ball * d) / Math.max(0.01, pr) : ball + (d - pr), R = d + (Math.max(d, to) - d) * w; P[i] = x; P[i + 1] = (y / d) * R; P[i + 2] = (z / d) * R;
    const bx = u * 0.9, h = Math.hypot(bx, 1), nx = r.n[i] + (bx / h - r.n[i]) * w * 0.8, ny = r.n[i + 1] + (y / d / h - r.n[i + 1]) * w * 0.8, nz = r.n[i + 2] + (z / d / h - r.n[i + 2]) * w * 0.8, l = Math.hypot(nx, ny, nz) || 1; N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
  }
  done(r); const Q = r.spikes.attributes.position.array as Float32Array, stand = ss(k, 0.12, 0.75), len = 0.03 + 0.085 * stand, w = 0.0065 + 0.004 * stand;
  for (let j = 0; j < r.base.length; j++) {
    const i = r.base[j] * 3, x = P[i], y = P[i + 1], z = P[i + 2], nx = N[i], ny = N[i + 1], nz = N[i + 2]; /* 눕으면 꼬리 쪽으로, 서면 살갗에 곧게 */ let tx = nx * (0.25 + 0.75 * stand) - (1 - stand), ty = ny * (0.25 + 0.75 * stand), tz = nz * (0.25 + 0.75 * stand); const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let ax = -ny, ay = nx, az = 0; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax; az = 0;
    for (let q = 0; q < 3; q++) { const g = (q / 3) * Math.PI * 2, c = Math.cos(g) * w, s = Math.sin(g) * w, o = j * 12 + q * 3; Q[o] = x + ax * c + bx * s - nx * 0.004; Q[o + 1] = y + ay * c + by * s - ny * 0.004; Q[o + 2] = z + bz * s - nz * 0.004; }
    const o = j * 12 + 9; Q[o] = x + tx * len; Q[o + 1] = y + ty * len; Q[o + 2] = z + tz * len;
  }
  r.spikes.attributes.position.needsUpdate = true; r.spikes.computeVertexNormals();
}
