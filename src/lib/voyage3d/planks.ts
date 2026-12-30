/* 부서진 널빤지(2026-12-30) — 배끼리 세게 부딪히면 튀어 올라 돌다가 물에 떨어져 잠깐 떠 있고 가라앉는다.
   한 번에 그리는 한 덩어리(InstancedMesh)라 조각이 몇이든 그리기는 한 번, 다 가라앉으면 0번. 프레임마다 새로 만드는 것은 없다 */
import * as T from "three";

const N = 18, WOOD = [0x8a5a32, 0x6e4526, 0xb07c48, 0xd8cfc0];
const Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), K = new T.Vector3(), M = new T.Matrix4(), TINT = new T.Color();

export class Planks {
  mesh: T.InstancedMesh; private i = 0;
  private life = new Float32Array(N); private p = new Float32Array(N * 3); private v = new Float32Array(N * 3); private r = new Float32Array(N * 3); private w = new Float32Array(N * 3); private k = new Float32Array(N); private wet = new Uint8Array(N);
  constructor() {
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(1, 0.08, 0.2), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), N);
    const c = new T.Color(); for (let i = 0; i < N; i++) { this.mesh.setColorAt(i, c.setHex(WOOD[i % WOOD.length])); this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); }
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = "planks";
  }
  /** (x, y, z) 에서 n 조각 — (nx, nz) 는 배가 밀리는 쪽. 조각은 이음매를 따라 양옆으로 갈라져 튄다 · power 0 ~ 1 */
  burst(x: number, y: number, z: number, nx: number, nz: number, n: number, power: number, w = 0.5, big = 0, tint?: readonly number[]) {
    /* 부서진 배의 색으로 — 겉칠과 속살을 섞는다 */ if (tint && n > 0) { for (let q = 1; q <= n; q++) this.mesh.setColorAt((this.i + q) % N, TINT.setHex(q % 5 === 0 ? 0x3a2c20 : tint[q % tint.length])); this.mesh.instanceColor!.needsUpdate = true; }
    for (; n > 0; n--) {
      const i = this.i = (this.i + 1) % N, j = i * 3, side = (n % 2 ? 1 : -1) * (0.4 + Math.random() * 0.8), back = Math.random() - 0.35, s = (2.6 + 3.4 * power) * (1 + big * 0.9);
      this.life[i] = 3.4 + Math.random() * 1.6; this.wet[i] = 0; this.k[i] = (0.45 + Math.random() * 0.75) * (1 + big * 0.9);
      this.p[j] = x - nz * side * w; this.p[j + 1] = y; this.p[j + 2] = z + nx * side * w;
      this.v[j] = (-nz * side + nx * back) * s; this.v[j + 1] = (4.2 + Math.random() * (2.2 + 3 * power)) * (1 + big * 0.75); this.v[j + 2] = (nx * side + nz * back) * s;
      for (let q = 0; q < 3; q++) { this.r[j + q] = Math.random() * 6.283; this.w[j + q] = (Math.random() - 0.5) * 13; }
    }
    this.mesh.visible = true;
  }
  step(dt: number, sea: (x: number, z: number) => number) {
    if (!this.mesh.visible) return; let on = false;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue; const j = i * 3; this.life[i] -= dt; const left = this.life[i];
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      const y = sea(this.p[j], this.p[j + 2]) + 0.03;
      if (!this.wet[i]) { this.v[j + 1] -= 13 * dt; if (this.v[j + 1] < 0 && this.p[j + 1] < y) this.wet[i] = 1; }
      // 물에 닿으면 — 물결을 타고 납작하게 눕는다(끝의 0.8초는 가라앉는다)
      if (this.wet[i]) { const f = Math.exp(-dt * 3); this.v[j] *= f; this.v[j + 1] = 0; this.v[j + 2] *= f; this.p[j + 1] = y - Math.max(0, 0.8 - left) * 0.6; this.r[j] = Math.atan2(Math.sin(this.r[j]), Math.cos(this.r[j])) * f; this.r[j + 2] = Math.atan2(Math.sin(this.r[j + 2]), Math.cos(this.r[j + 2])) * f; this.r[j + 1] += this.w[j + 1] * 0.05 * dt; }
      else for (let q = 0; q < 3; q++) this.r[j + q] += this.w[j + q] * dt;
      const k = left > 0 ? this.k[i] : 0; on ||= left > 0;
      this.mesh.setMatrixAt(i, M.compose(P.set(this.p[j], this.p[j + 1], this.p[j + 2]), Q.setFromEuler(E.set(this.r[j], this.r[j + 1], this.r[j + 2], "YXZ")), K.set(k, k ? 1 : 0, k ? 0.7 + k * 0.5 : 0)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (!on) this.mesh.visible = false;
  }
}
