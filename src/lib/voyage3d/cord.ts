/* 낚싯줄(2026-12-30, README 10.131) — 1픽셀 선이라 폰에서는 거의 안 보였다. 카메라를 보는 얇은 띠로 그려서 멀어도 가까워도 화면에서 같은 굵기다.
   띠를 넓히는 일은 꼭짓점 셰이더가 한다 — 대결은 한 장면을 두 카메라로 그려서, 한쪽 카메라에 맞춰 펴 두면 다른 쪽에선 옆으로 서서 안 보인다.
   버퍼는 한 번만 만들고 매 프레임 제자리에 덮어쓴다(새로 만드는 것 없음). */
import * as T from "three";

/** 화면 높이(CSS 픽셀) — 장면이 크기를 바꿀 때 적는다. 모든 줄이 같이 본다 */
export const cordView = { value: 844 };
/** 띠의 가장 넓은 폭(m) — 먼 배의 줄이 밧줄만 해지지 않게 */
const WIDEST = 0.07;

export function cordMaterial(color: number, opacity: number, px: number) {
  const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, side: T.DoubleSide, forceSinglePass: true, depthWrite: false }), uPx = { value: px }; m.userData.px = uPx;
  m.onBeforeCompile = (s) => {
    s.uniforms.uCordPx = uPx; s.uniforms.uCordH = cordView;
    s.vertexShader = `attribute vec3 aDir; attribute float aSide; uniform float uCordPx, uCordH;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      { vec3 cd = (modelViewMatrix * vec4(aDir, 0.)).xyz, cs = cross(cd, mvPosition.xyz); float cl = length(cs);
        mvPosition.xyz += (cl > 1e-6 ? cs / cl : vec3(1., 0., 0.)) * aSide * .5 * min(${WIDEST.toFixed(3)}, uCordPx * 2. * -mvPosition.z / (uCordH * projectionMatrix[1][1]));
        gl_Position = projectionMatrix * mvPosition; }`);
  };
  m.customProgramCacheKey = () => "cord1"; return m;
}

export class Cord {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  readonly n: number; private p: Float32Array; private pos: T.BufferAttribute; private dir: T.BufferAttribute;
  constructor(n: number, mat: T.MeshBasicMaterial) {
    this.n = n;
    this.p = new Float32Array(n * 3); this.pos = new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage) as T.BufferAttribute; this.dir = new T.BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage) as T.BufferAttribute;
    const idx: number[] = [], side = new Float32Array(n * 2); for (let i = 0; i < n; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", this.pos); g.setAttribute("aDir", this.dir); g.setAttribute("aSide", new T.BufferAttribute(side, 1)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  set(i: number, x: number, y: number, z: number) { const j = i * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; }
  /** 두 점 사이를 늘어뜨려 잇는다 — sag 는 가운데가 처지는 높이(m), floor 아래로는 안 내려간다 */
  hang(ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag = 0, floor = -1e9) {
    for (let i = 0; i < this.n; i++) { const u = i / (this.n - 1); this.set(i, ax + (bx - ax) * u, Math.max(ay + (by - ay) * u - Math.sin(u * Math.PI) * sag, Math.min(floor, ay, by)), az + (bz - az) * u); }
    this.lay();
  }
  /** set 으로 적은 점들을 띠 버퍼로 옮긴다 */
  lay() {
    const p = this.p, P = this.pos.array as Float32Array, D = this.dir.array as Float32Array, n = this.n;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3; for (let k = 0; k < 3; k++) { const v = p[i * 3 + k], d = p[b + k] - p[a + k], j = i * 6 + k; P[j] = P[j + 3] = v; D[j] = D[j + 3] = d; } }
    this.pos.needsUpdate = this.dir.needsUpdate = true;
  }
}
