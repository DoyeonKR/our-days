/* 물속 빛 (2026-11-05) — 모래 · 장식 · 물고기가 같은 일렁이는 빛(caustics)을 받고, 물고기 가장자리는 물빛으로 테가 진다.
 * 예전엔 모래에만 일렁임이 있어서 바위 · 물고기가 물 밖에서 찍은 사진을 붙인 것처럼 떠 보였다.
 * 그림자 지도 · 후처리 없이 재질 셰이더에 몇 줄만 더한다(폰 프레임). 시간 · 색은 모듈 하나의 값을 모든 재질이 같이 본다. */
import * as T from "three";
import {modelColorMaterial} from './color-quality.ts';
import { BIO_OPTICS_FRAGMENT_GLSL, BIO_OPTICS_REVISION, BIO_OPTICS_UNIFORMS_GLSL, SKIN_RELIEF_GLSL, bindBioOptics } from "./biofx.ts";
import { CAUSTIC_TILE, WAVE_SIZE, WAVE_TILE, readTile, wavePixels } from "./waves.ts";

/** 한 번에 하나의 수조만 돈다 — 값 하나를 모든 재질이 참조한다(재질마다 시간을 올리지 않는다) */
export const WATER_LIGHT = {
  aquaTime: { value: 0 },
  /** 물고기 가장자리 테의 색(선형) — 수조 단계의 물빛을 따른다 */
  aquaRimColor: { value: new T.Color(0x3b8580) },
  /** 점 입자 크기 환산 — 그리는 버퍼 높이의 절반(three PointsMaterial 과 같은 정의) */
  aquaPointScale: { value: 400 },
  /** 물 맑기(0~1, 2026-11-12) — 물이 더러우면 장식 · 물고기 · 모래에 비치는 일렁임이 흐려진다(수조 scene 이 물 값으로 정한다).
   *  모든 재질이 같은 값을 본다 — 미리보기(decor-preview)도 쓰므로 기본은 1, 수조를 닫으면 1 로 되돌린다 */
  aquaClarity: { value: 1 },
  /** 수면 · 바닥의 월드 높이(2026-12-05) — 깊을수록 빛 그물이 흐려지고 푸르게. 장면이 수조 높이로 정한다(기본은 늘리지 않은 수조) */
  aquaTop: { value: 5.56 },
  aquaFloorY: { value: -5.3 },
};

/** 물결 그림(waves.ts)을 텍스처로 — 처음 쓸 때 한 번 만들고 모듈이 들고 있다(수조 · 상점 미리보기가 같이 쓴다).
 *  ⚠ 닫은 렌더러를 붙들지 않게 수조 · 미리보기를 닫을 때 releaseWaterMaps 로 dispose 를 쏜다(이벤트일 뿐 그림은 남는다 — 다음에 쓰면 다시 올린다) */
let maps: { wave: T.DataTexture; caustic: T.DataTexture } | null = null;
export function waterMaps(): { wave: T.DataTexture; caustic: T.DataTexture } {
  if (maps) return maps;
  const px = wavePixels(), make = (data: Uint8Array, name: string) => {
    const t = new T.DataTexture(data, WAVE_SIZE, WAVE_SIZE);
    t.name = name; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  return (maps = { wave: make(px.wave, "aqua-wave"), caustic: make(px.caustic, "aqua-caustic") });
}
export function releaseWaterMaps(): void { maps?.wave.dispose(); maps?.caustic.dispose(); }
/** CAUSTIC_GLSL 을 쓰는 셰이더마다 부른다 — 그림 둘 · 수면 높이를 묶는다(안 묶으면 0 을 읽어 일렁임이 꺼진다) */
export function bindWater(uniforms: Record<string, T.IUniform>): void {
  uniforms.aquaCausticMap = { value: waterMaps().caustic }; uniforms.aquaWaveMap = { value: waterMaps().wave };
  uniforms.aquaTop = WATER_LIGHT.aquaTop; uniforms.aquaFloorY = WATER_LIGHT.aquaFloorY;
}

/** 일렁이는 빛(caustics) — world 좌표, 0~1 남짓.
 *  2026-12-05 [사용자: "물 하고 해변쪽 훨씬 더 진짜처럼"] — 예전엔 sin 몇 개를 곱한 식이라 끊긴 빛줄기 · 점으로 보였고, 절벽에선 빨강 · 초록 · 파랑이 크게 어긋나 무지개 얼룩이 졌다.
 *  이제 파도가 실제로 빛을 모으는 자리를 구운 그림(waves.ts) 두 장을 크기 · 방향을 달리해 흘리고, 수면 그림의 기울기로 조금씩 밀어(w) 그물이 출렁인다.
 *   · 두 그물이 다 보이고(더하기) 겹치는 자리는 더 밝다(곱하기) — 수영장 바닥이 이렇다
 *   · 색 갈라짐은 그림에 들어 있다(물에서 파란빛이 조금 더 꺾이는 만큼 — 밝은 줄 가장자리에만 아주 얇게)
 *   · blur — 깊을수록 흐린 단계의 그림을 읽는다(빛이 퍼진다)
 *   · aquaDrop — 햇빛이 비스듬히 들어와서 같은 빛줄기가 깊이마다 옆으로 간 자리에 닿는다. 벽에 비친 무늬가 세로로 늘어진 줄이 아니라 비스듬히 흐르는 그물이 된다
 *  셰이더 원문은 ASCII 만(설명은 여기 TS 주석에). 픽셀당 그림 셋 — 예전 sin 열여섯 번보다 가볍다 */
const C2 = CAUSTIC_TILE * 0.78;
export const CAUSTIC_GLSL = `uniform sampler2D aquaCausticMap;uniform sampler2D aquaWaveMap;uniform float aquaTop;uniform float aquaFloorY;
vec3 aquaCaustic3(vec2 xz,float t,float blur){vec2 w=texture2D(aquaWaveMap,xz*.061+vec2(.013,-.009)*t).rg-.5;
vec3 c1=texture2D(aquaCausticMap,xz/${CAUSTIC_TILE.toFixed(2)}+w*.17+vec2(.011,.007)*t,blur).rgb;
vec3 c2=texture2D(aquaCausticMap,mat2(.8,.6,-.6,.8)*xz/${C2.toFixed(2)}+vec2(-w.y,w.x)*.21+vec2(-.012,.015)*t,blur).rgb;
return (c1+c2)*.27+c1*c2*.9;}
float aquaCaustic(vec2 xz,float t){vec3 c=aquaCaustic3(xz,t,0.);return (c.r+c.g+c.b)*.3333;}
float aquaDepth01(float y){return clamp((aquaTop-y)/max(1.,aquaTop-aquaFloorY),0.,1.);}
vec2 aquaDrop(vec3 p){return p.xz+vec2(.34,-.22)*(aquaTop-p.y);}`;
/** CPU 에서 같은 식(시험 · 밝기 재기용) — CAUSTIC_GLSL 과 맞춘다(흐림 0) */
export function causticAt(x: number, z: number, t: number): number {
  const px = wavePixels(), S = px.size, wu = x * 0.061 + 0.013 * t, wv = z * 0.061 - 0.009 * t, B = +C2.toFixed(2);
  const wx = readTile(px.wave, S, wu, wv, 0) - 0.5, wz = readTile(px.wave, S, wu, wv, 1) - 0.5;
  let sum = 0;
  for (let c = 0; c < 3; c++) {
    const a = readTile(px.caustic, S, x / CAUSTIC_TILE + wx * 0.17 + 0.011 * t, z / CAUSTIC_TILE + wz * 0.17 + 0.007 * t, c);
    // GLSL mat2 는 열 우선 — mat2(.8,.6,-.6,.8)*v = (.8x - .6z, .6x + .8z)
    const b = readTile(px.caustic, S, (0.8 * x - 0.6 * z) / B - wz * 0.21 - 0.012 * t, (0.6 * x + 0.8 * z) / B + wx * 0.21 + 0.015 * t, c);
    sum += (a + b) * 0.27 + a * b * 0.9;
  }
  return sum / 3;
}

/** 하늘의 해 — 수면에 비치는 빛길 · 하늘빛이 쓴다. 장면의 조명(scene 의 sun)은 물고기 앞면이 보이게 앞에서 비추지만,
 *  수면의 빛길은 해가 맞은편(뒤쪽)에 있어야 보는 쪽으로 온다 */
export const SUN_DIR = new T.Vector3(-0.42, 0.62, -0.66).normalize();
/** 수면 — 물결의 기울기와 거기 비치는 하늘. 수면 아래에서 보는 면(habitat) · 위에서 보는 면(post) · 수조 밖 바다(habitat)가 같은 식을 써야 이어진 한 바다로 보인다.
 *  aquaFoam: 물가 — 물 깊이(dep, 월드)만 보고 그린다. 얕아질수록 밀려오는 물마루(cr)와 모래에 닿는 가장자리, 거품은 둥근 빈 칸이 뚫린 그물(waves.ts 의 a) · aquaGlint: 해가 부서지는 빛길
 *  aquaSlope: 큰 너울 · 중간 · 잔물결 세 겹을 다른 쪽으로 흘린다. far(0~1)면 잔물결부터 사라진다(멀리서 반짝이 잡음이 되지 않게) */
export const WAVE_GLSL = `vec2 aquaSlope(sampler2D m,vec2 p,float t,float far){vec2 a=texture2D(m,p/${(WAVE_TILE * 2.7).toFixed(2)}+vec2(.011,.006)*t).rg-.5;vec2 b=texture2D(m,vec2(p.y,-p.x)/${WAVE_TILE.toFixed(2)}+vec2(-.022,.017)*t).rg-.5;vec2 c=texture2D(m,p/${(WAVE_TILE * 0.36).toFixed(2)}+vec2(.051,-.043)*t).rg-.5;
return a*.34+vec2(-b.y,b.x)*.30*(1.-far*.6)+c*.20*(1.-far);}
vec3 aquaSkyLight(vec3 r,vec3 sun){float h=clamp(r.y,0.,1.);vec3 c=mix(vec3(.70,.86,.96),vec3(.14,.41,.77),pow(h,.52));float d=max(dot(r,sun),0.);return c+vec3(1.,.92,.78)*(pow(d,8.)*.18+pow(d,64.)*.5);}
vec3 aquaGlint(vec3 r,vec3 sun){float d=max(dot(r,sun),0.);return vec3(1.,.94,.82)*(pow(d,420.)*5.+pow(d,90.)*.35);}
float aquaFoam(sampler2D m,vec2 p,vec2 s,float dep,float t){float nz=texture2D(m,p*.052+vec2(.006,-.004)*t).b;float lace=texture2D(m,p*.23+s*.12+vec2(.01,.004)*t).a*.65+texture2D(m,p.yx*.51-s*.1).a*.35;
float cr=fract(dep*1.9+t*.16+nz*1.7);float crest=smoothstep(0.,.10,cr)*(1.-smoothstep(.10,.46,cr))*smoothstep(1.25,.25,dep);
return clamp(crest*smoothstep(.30,.75,lace+crest*.35)*.8+(1.-smoothstep(0.,.10+.12*nz,dep))*(.35+.65*lace),0.,1.);}`;

const KEY = "aqua-water-light-v3";

/** 표준 재질 하나에 물속 빛을 단다. 이미 달린 재질(나눠 쓰는 GLB · 키트 재질)은 건너뛴다.
 *  rim: 물고기만 — 장식에까지 테를 두르면 돌이 유리처럼 보인다. */
export function waterLit(material: T.Material, rim: boolean): void {
  modelColorMaterial(material);
  if (!(material instanceof T.MeshStandardMaterial) || material.userData.aquaLit) return;
  material.userData.aquaLit = rim ? "rim" : "caustic";
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.aquaTime = WATER_LIGHT.aquaTime;
    shader.uniforms.aquaRimColor = WATER_LIGHT.aquaRimColor;
    shader.uniforms.aquaClarity = WATER_LIGHT.aquaClarity;
    bindWater(shader.uniforms as Record<string, T.IUniform>);
    bindBioOptics(shader.uniforms as Record<string, T.IUniform>);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAquaWorld;\nvarying float vAquaUp;")
      .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\nvAquaUp=(vec4(transformedNormal,0.)*viewMatrix).y;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 aquaW=vec4(transformed,1.);
        #ifdef USE_BATCHING
        aquaW=batchingMatrix*aquaW;
        #endif
        #ifdef USE_INSTANCING
        aquaW=instanceMatrix*aquaW;
        #endif
        vAquaWorld=(modelMatrix*aquaW).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAquaWorld;\nvarying float vAquaUp;\nuniform float aquaTime;\nuniform vec3 aquaRimColor;\nuniform float aquaClarity;\n${BIO_OPTICS_UNIFORMS_GLSL}\n${CAUSTIC_GLSL}`)
      // 위를 보는 면만 빛을 받는다 — 옆면 · 밑면까지 일렁이면 빛이 어디서 오는지 흐려진다.
      //   (이 설명은 셰이더 원문 밖에 둔다 — 2026-11-12 전엔 GLSL 주석으로 들어가 있었다. GLSL ES 는 주석 속 한글도 컴파일 오류로 보는 기기가 있다)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float aquaD=aquaDepth01(vAquaWorld.y);float aquaDepth=1.-aquaD;
        float aquaUnder=smoothstep(.02,-.12,vAquaWorld.y-aquaTop);float aquaSand=smoothstep(.0,.25,vAquaWorld.y-aquaTop);
        vec3 aquaC=aquaCaustic3(aquaDrop(vAquaWorld),aquaTime,aquaD*2.4)*smoothstep(.15,.85,vAquaUp)*aquaClarity*aquaUnder*aquaCausticBoost;
        totalEmissiveRadiance+=diffuseColor.rgb*aquaC*vec3(1.05,1.12,1.08)*(.5+.75*aquaDepth);
        float aquaAbsorb=clamp(aquaD*.12*aquaAbsorbBoost,0.,.65);
        diffuseColor.rgb*=vec3(1.-aquaAbsorb,1.-aquaAbsorb*.32,1.);
        ${rim ? `float aquaRim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.7);
        totalEmissiveRadiance+=aquaRimColor*aquaRim*(1.-.85*aquaSand)*(.46+.22*aquaDepth)*(vec3(.28)+diffuseColor.rgb*.72)*aquaRimBoost;
        ${BIO_OPTICS_FRAGMENT_GLSL}` : ""}`);
    if (rim) shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", SKIN_RELIEF_GLSL)
      // 뭍에 오른 몸(2026-12-31) — 둘레빛 그림이 물속 것이라 배 밑이 푸르게 비쳐 모래에서 떠 보였다. 물 위에서는 아래를 보는 면이 모래에서 튀어 오른 따뜻한 빛을 받는다
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        { vec3 aquaWarm=mix(vec3(1.),vec3(1.34,1.04,.66),aquaSand*smoothstep(.35,-.55,vAquaUp));reflectedLight.indirectDiffuse*=aquaWarm;reflectedLight.indirectSpecular*=aquaWarm; }`);
  };
  material.customProgramCacheKey = () => `${previousKey}|${KEY}|${BIO_OPTICS_REVISION}|${rim ? 1 : 0}`;
  material.needsUpdate = true;
}

/** 한 모델 안의 모든 표준 재질 */
export function waterLitTree(root: T.Object3D, rim: boolean): void {
  root.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) waterLit(m, rim);
  });
}
