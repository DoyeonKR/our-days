/** 모래에 지는 진짜 그림자 (2026-12-31)
 *
 * 예전엔 뭍의 동물 밑에 둥근 얼룩 한 장뿐이라 배를 깐 몸 밑에 다 가려졌고, 몸이 모래에서 떠 보였다.
 * 해가 있는 쪽에서 동물만 흑백으로 한 번 그려 두고(SHADE_LAYER), 모래 셰이더가 제 자리를 그 그림에서 찾아 어두워진다 — 몸 윤곽 · 다리 · 꼬리가 그대로 모래에 눕는다.
 * 동물은 늘 모래 위에 있으니 깊이를 견줄 것이 없다(그림 한 장이면 된다). 뭍에 아무도 없거나 카메라가 물속이면 그리지 않는다. 셰이더 원문은 ASCII 만 */
import * as T from "three";

export const SHADE_LAYER = 4, SHADE_SIZE = 512;
/** 그림자를 지우는 해 — 해변 보기에서 왼쪽 위. 몸이 오른쪽으로 눕는다(실제 조명은 카메라 쪽이라 그림자가 몸 뒤에 숨는다) */
export const SHADE_SUN = new T.Vector3(-0.66, 0.66, -0.36).normalize();
export type LandShade = { map: { value: T.Texture | null }; mat: { value: T.Matrix4 }; on: { value: number } };
export const landShadeUniforms = (): LandShade => ({ map: { value: null }, mat: { value: new T.Matrix4() }, on: { value: 0 } });

/** 모래 셰이더에 넣는 식 — p(월드) 자리의 그림자 0 ~ 1. 아홉 번 읽어 가장자리를 푼다 */
export const LAND_SHADE_GLSL = `uniform sampler2D aquaShadeMap;uniform mat4 aquaShadeMat;uniform float aquaShadeOn;
float aquaShadeAt(vec3 p){vec2 u=(aquaShadeMat*vec4(p,1.)).xy;if(u.x<.01||u.x>.99||u.y<.01||u.y>.99)return 0.;vec2 r=vec2(1.6/${SHADE_SIZE}.,0.),d=vec2(2.3/${SHADE_SIZE}.);
float s=texture2D(aquaShadeMap,u).r*.20+(texture2D(aquaShadeMap,u+r.xy).r+texture2D(aquaShadeMap,u-r.xy).r+texture2D(aquaShadeMap,u+r.yx).r+texture2D(aquaShadeMap,u-r.yx).r)*.12;
return s+(texture2D(aquaShadeMap,u+d).r+texture2D(aquaShadeMap,u-d).r+texture2D(aquaShadeMap,u+vec2(d.x,-d.y)).r+texture2D(aquaShadeMap,u+vec2(-d.x,d.y)).r)*.08;}`;

export type LandShadow = { draw(scene: T.Scene, at: T.Vector3, reach: number, to: LandShade, k: number): void; dispose(): void };
export function makeLandShadow(renderer: T.WebGLRenderer): LandShadow {
  const target = new T.WebGLRenderTarget(SHADE_SIZE, SHADE_SIZE, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  const ink = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 200), keep = new T.Color(), black = new T.Color(0x000000);
  const half = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  cam.layers.set(SHADE_LAYER);
  return {
    draw(scene, at, reach, to, k) {
      if (cam.right !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.updateProjectionMatrix(); }
      cam.position.copy(SHADE_SUN).multiplyScalar(90).add(at); cam.lookAt(at); cam.updateMatrixWorld();
      const bg = scene.background, ov = scene.overrideMaterial, alpha = renderer.getClearAlpha(), was = renderer.getRenderTarget();
      renderer.getClearColor(keep);
      scene.background = null; scene.overrideMaterial = ink;
      renderer.setRenderTarget(target); renderer.setClearColor(black, 1); renderer.clear(); renderer.render(scene, cam);
      scene.background = bg; scene.overrideMaterial = ov; renderer.setClearColor(keep, alpha); renderer.setRenderTarget(was);
      to.mat.value.multiplyMatrices(half, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      to.map.value = target.texture; to.on.value = k;
    },
    dispose() { target.dispose(); ink.dispose(); },
  };
}
