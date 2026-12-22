/* 물에 비친 모습 — 물 아래에서 올려다본 그림을 작게 한 장 더 그려 바다가 읽는다. 섬 · 배 · 사람만 담고 하늘은 바다가 직접 계산한다 */
import * as T from "three";
import { seesAll } from "./post.ts";
/** 프레임마다 새로 만들지 않는 값(2026-12-18 리뷰) — 넓히는 투영 칸 · 물낯 위 방향 */
const WIDE_AT = [0, 5, 8, 9] as const, UP_N = new T.Vector3(0, 1, 0);

/** 반사 그림이 화면보다 넓은 몫(작을수록 넓다) — 바다의 읽는 자리와 짝 */
export const WIDE = 0.86;
export class Mirror {
  private rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); private cam = seesAll(new T.PerspectiveCamera()); private F = new T.Matrix4().makeScale(-1, 1, 1); private V = new T.Matrix4(); private up = new T.Matrix4().makeScale(1, -1, 1); private pl = new T.Plane(); private c = new T.Vector4(); private q = new T.Vector4(); private clear = new T.Color();
  size(v: T.Vector2) { this.rt.setSize(Math.max(4, Math.round(v.x * 0.45)), Math.max(4, Math.round(v.y * 0.45))); }
  /** 비친 모습용 셰이더도 미리 — 비치는 판은 그림 칸이 달라(반정밀 · 톤 매핑 없음) 화면용과 따로 짜인다 */
  warm(r: T.WebGLRenderer, scene: T.Scene, o: T.Object3D) { const was = r.getRenderTarget(); r.setRenderTarget(this.rt); r.compile(o, this.cam, scene); r.setRenderTarget(was); }
  /** 같은 일을 기다리며 — 셰이더를 고르는 일은 지금 끝나고(그래서 판을 잠깐 바꿨다 되돌려도 된다), 짜는 일은 병렬 컴파일 확장이 있으면 뒤에서 */
  warmAsync(r: T.WebGLRenderer, scene: T.Scene, o: T.Object3D): Promise<unknown> { const was = r.getRenderTarget(); r.setRenderTarget(this.rt); const p = r.compileAsync(o, this.cam, scene); r.setRenderTarget(was); return p; }
  render(r: T.WebGLRenderer, scene: T.Scene, from: T.PerspectiveCamera, only: readonly T.Object3D[]): T.Texture {
    const cam = this.cam; from.updateMatrixWorld(); cam.near = from.near; cam.far = from.far;
    // 물낯에 대고 뒤집은 눈 — 좌우를 한 번 더 뒤집어 면의 안팎이 안 바뀌게 한다(읽을 때 좌우를 되돌린다)
    this.V.copy(this.F).multiply(from.matrixWorldInverse).multiply(this.up); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false; cam.matrixWorldInverse.copy(this.V); cam.matrixWorld.copy(this.V).invert(); cam.matrix.copy(cam.matrixWorld);
    const P = cam.projectionMatrix.copy(from.projectionMatrix); P.elements[8] *= -1; for (const i of WIDE_AT) P.elements[i] *= WIDE; // 화면보다 조금 넓게 — 물결에 밀려 화면 밖을 읽어도 빈 띠가 안 생긴다
    // 물 아래는 잘라 낸다 — 가까운 면을 물낯에 맞춘다
    this.pl.set(UP_N, 0.06).applyMatrix4(cam.matrixWorldInverse); const c = this.c.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), q = this.q, m = P.elements; q.x = (Math.sign(c.x) + m[8]) / m[0]; q.y = (Math.sign(c.y) + m[9]) / m[5]; q.z = -1; q.w = (1 + m[10]) / m[14]; c.multiplyScalar(2 / c.dot(q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w; cam.projectionMatrixInverse.copy(P).invert();
    const hid: T.Object3D[] = []; for (const o of scene.children) if (o.visible && !only.includes(o) && !(o as T.Light).isLight) { o.visible = false; hid.push(o); }
    const was = r.getRenderTarget(), a = r.getClearAlpha(); r.getClearColor(this.clear); r.setClearColor(0x000000, 0); r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(was); r.setClearColor(this.clear, a); for (const o of hid) o.visible = true; return this.rt.texture;
  }
  dispose() { this.rt.dispose(); }
}
