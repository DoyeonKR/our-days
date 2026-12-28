/** 살갗의 한 점(2026-12-28, 빨판상어) — 모델 겉면에서 '몸 앞뒤 어디 · 배에서 옆으로 몇 도' 자리의 꼭짓점 하나를 골라 두고, 프레임마다 뼈가 움직인 뒤의 그 점을 돌려준다.
 *  몸이 휘거나 꼬리를 쳐도 붙은 자리가 살갗에서 뜨거나 파묻히지 않는다. 고르기는 붙을 때 한 번(꼭짓점 많아야 6천 개), 그 뒤로는 한 점만 계산한다. */
import * as T from "three";

export type Grip = { mesh: T.Mesh; index: number; top: T.Object3D };
const V = new T.Vector3(), INV = new T.Matrix4(), M = new T.Matrix4(), ONE = new T.Vector3(1, 1, 1), P = new T.Vector3(), Q = new T.Quaternion();
const MAX = 6000;

const N = new T.Vector3();
/** 몸통 뼈(spine · tail · neck)에 달린 살갗인가. 헤엄칠 때 처지거나 저은 가슴지느러미 · 앞발 · 날개가 '배' '옆구리' 자리로 들어와도 걸러진다.
 *  좌표가 아니라 뼈 이름으로 가르는 까닭: 모델의 꼭짓점은 정수로 눌러 담겨 있어(KHR_mesh_quantization) 쉬는 자세를 바로 읽을 수 없다 */
const onTrunk = (mesh: T.Mesh, i: number) => {
  const { skinIndex: si, skinWeight: sw } = mesh.geometry.attributes, bones = (mesh as T.SkinnedMesh).skeleton?.bones; if (!si || !sw || !bones) return true;
  let b = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, b)) b = k;
  const n = bones[si.getComponent(i, b)]?.name; return !n || /^(spine|tail|neck|head|body|root)/i.test(n);
};
/** 그 살갗이 a 쪽(바깥)을 보나 — 몸통 뼈에 달린 배지느러미 · 뒷지느러미의 옆면을 거른다 */
const faces = (mesh: T.Mesh, i: number, inv: T.Matrix4, a: number) => {
  const n = mesh.geometry.attributes.normal; if (!n) return true;
  N.fromBufferAttribute(n, i).transformDirection(M.multiplyMatrices(inv, mesh.matrixWorld)); return N.z * Math.sin(a) - N.y * Math.cos(a) > 0.5;
};
const biggest = (root: T.Object3D): T.Mesh | null => {
  let best: T.Mesh | null = null, n = 0;
  root.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || !m.geometry?.attributes.position || (m as unknown as T.InstancedMesh).isInstancedMesh) return; const c = m.geometry.attributes.position.count; if (c > n) { n = c; best = m; } });
  return best;
};
const poseOf = (mesh: T.Mesh, i: number, out: T.Vector3) => { mesh.getVertexPosition(i, out); return out.applyMatrix4(mesh.matrixWorld); };
/** 모델의 뿌리에서 크기를 뺀 좌표(앞 x · 위 y · 옆 z, 월드 길이) */
const inverse = (root: T.Object3D) => { root.matrixWorld.decompose(P, Q, V); return INV.copy(M.compose(P, Q, ONE)).invert(); };

/** x = 몸 가운데에서 앞으로(몸길이 배) · a = 배(0)에서 옆으로 돈 각(rad, π = 등) 자리의 살갗. L = 그려지는 몸길이. 못 찾으면 null */
export function findSkin(root: T.Object3D, x: number, a: number, L: number): Grip | null {
  root.updateWorldMatrix(true, true);
  const mesh = biggest(root); if (!mesh) return null;
  const inv = inverse(root).clone(), count = mesh.geometry.attributes.position.count, step = Math.max(1, Math.ceil(count / MAX));
  const pts: number[] = [];
  for (let i = 0; i < count; i += step) { if (!onTrunk(mesh, i)) continue; poseOf(mesh, i, V).applyMatrix4(inv); if (Math.abs(V.x / L - x) < 0.09) pts.push(i, V.x / L, V.y / L, V.z / L); }
  if (!pts.length) return null;
  for (const [dx, da] of [[0.03, 0.3], [0.05, 0.5], [0.09, 0.9]] as const) {
    // 그 단면의 몸 가운데 높이 — 지느러미 끝에 끌려가지 않게 가운데 80% 로
    const ys: number[] = []; for (let i = 0; i < pts.length; i += 4) if (Math.abs(pts[i + 1] - x) < dx) ys.push(pts[i + 2]);
    if (ys.length < 6) continue;
    ys.sort((p, q) => p - q); const yc = (ys[Math.floor(ys.length * 0.1)] + ys[Math.floor(ys.length * 0.9)]) / 2;
    const found: { i: number; r: number }[] = [];
    for (let i = 0; i < pts.length; i += 4) {
      if (Math.abs(pts[i + 1] - x) >= dx) continue;
      const y = pts[i + 2] - yc, z = pts[i + 3]; let d = Math.atan2(z, -y) - a; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < da && faces(mesh, pts[i], inv, a)) found.push({ i: pts[i], r: Math.hypot(y, z) });
    }
    // 가운데쯤의 반지름 — 겉으로 뻗은 지느러미도, 안쪽 면도 아닌 몸통 벽
    if (found.length >= 3) { found.sort((p, q) => p.r - q.r); let top: T.Object3D = mesh; while (top.parent && top.parent !== root) top = top.parent; return { mesh, index: found[Math.floor(found.length * 0.6)].i, top }; }
  }
  return null;
}
/** 지금 그 살갗의 월드 자리. 부르기 전에 root.updateWorldMatrix(true, true) 를 한 번 한다 */
export const skinAt = (g: Grip, out: T.Vector3) => poseOf(g.mesh, g.index, out);
/** 붙을 때 잡은 모델이 아직 그 몸에 달려 있나(모델이 늦게 와서 바뀌면 다시 잡는다) */
export const gripAlive = (g: Grip, root: T.Object3D) => g.top === root || g.top.parent === root;
/** 살갗 점을 몸 기준 좌표로(몸길이 배) — 빨판이 머리 위 어디인지 잴 때 */
export function skinLocal(g: Grip, root: T.Object3D, L: number, out: T.Vector3) { root.updateWorldMatrix(true, true); return skinAt(g, out).applyMatrix4(inverse(root)).divideScalar(L); }
