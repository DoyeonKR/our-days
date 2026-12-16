/* 생물 광학 셰이더 계층 (2026-12-15) — 물고기 · 해파리 · 포유류에 표면하 산란(SSS)과 젖은 생체 광택을 더한다.
 *  - 재질마다 추가 텍스처나 렌더 패스를 늘리지 않고, 공유 유니폼(BIO_OPTICS) 몇 개로 실시간 튜닝한다(폰 프레임 유지).
 *  - 셰이더 원문은 GLSL ES 호환을 위해 반드시 ASCII 만 사용한다. */
import * as T from "three";

// v2(2026-12-16) — v1 은 빛 방향을 안 보고 가장자리를 늘 밝혀서(이미 있는 물빛 테와 같은 일) 켜고 꺼도 평균 1.5 ~ 3 / 255 차이였다.
//   이제 해를 마주 볼 때(역광) 살갗 가장자리로 빛이 배어 나오고, 젖은 광택은 물 밖(해변 · 수면 위)에서 번들거리고 물속에선 옅다. 탁한 물에선 준다.
//   지느러미 막의 투과는 glb.ts 의 FIN_LIGHT(막 정점을 아는 곳)가 맡는다.
export const BIO_OPTICS_REVISION = "aqua-bio-v2";

/** 전역 생물 광학 파라미터 — 수조와 Aqua 3D 스튜디오가 같은 값을 참조한다. */
export const BIO_OPTICS = {
  /** 표면하 산란(SSS · 역광 빛 투과) 강도 — 지느러미와 얇은 조직에 따뜻한 빛이 배어 나온다 */
  aquaSssStrength: { value: 0.26 },
  /** 젖은 생체 광택(Fresnel grazing sheen) 강도 — 비늘 · 고래 피부에 물속 반사 입체감 */
  aquaWetSheen: { value: 0.22 },
  /** 코스틱(바닥·등 빛 그물) 배율 — 스튜디오 실시간 튜닝 및 수조 계단 조절 */
  aquaCausticBoost: { value: 1.0 },
  /** 물빛 림라이트 배율 */
  aquaRimBoost: { value: 1.0 },
  /** 수심 색 흡수 배율 */
  aquaAbsorbBoost: { value: 1.0 },
  /** 생물 내부 산란광 기본 틴트(선형) — 물빛과 섞여 자연스러운 생체 투과색을 만든다 */
  aquaSssTint: { value: new T.Color(0x9be2d8) },
};

/** 기본값으로 되돌린다(수조 닫을 때 · 테스트 정리용). */
export function resetBioOptics(): void {
  BIO_OPTICS.aquaSssStrength.value = 0.26;
  BIO_OPTICS.aquaWetSheen.value = 0.22;
  BIO_OPTICS.aquaCausticBoost.value = 1.0;
  BIO_OPTICS.aquaRimBoost.value = 1.0;
  BIO_OPTICS.aquaAbsorbBoost.value = 1.0;
  BIO_OPTICS.aquaSssTint.value.setHex(0x9be2d8);
}

/** BIO_OPTICS 유니폼을 셰이더에 묶는다. */
export function bindBioOptics(uniforms: Record<string, T.IUniform>): void {
  uniforms.aquaSssStrength = BIO_OPTICS.aquaSssStrength;
  uniforms.aquaWetSheen = BIO_OPTICS.aquaWetSheen;
  uniforms.aquaCausticBoost = BIO_OPTICS.aquaCausticBoost;
  uniforms.aquaRimBoost = BIO_OPTICS.aquaRimBoost;
  uniforms.aquaAbsorbBoost = BIO_OPTICS.aquaAbsorbBoost;
  uniforms.aquaSssTint = BIO_OPTICS.aquaSssTint;
  uniforms.aquaBioSun = BIO_SUN;
  uniforms.aquaRelief = SKIN_RELIEF;
}
/** 빛이 오는 쪽(수면의 해 — waterlight.SUN_DIR 와 같은 벡터를 waterlight 가 넣는다. 서로 부르는 고리를 만들지 않으려고 자리만 둔다) */
export const BIO_SUN = { value: new T.Vector3(-0.42, 0.62, -0.66).normalize() };

/** GLSL 프래그먼트 선언부(ASCII 전용). */
export const BIO_OPTICS_UNIFORMS_GLSL =
  "uniform float aquaSssStrength;uniform float aquaWetSheen;uniform float aquaCausticBoost;uniform float aquaRimBoost;uniform float aquaAbsorbBoost;uniform vec3 aquaSssTint;uniform vec3 aquaBioSun;uniform float aquaRelief;";

/** 생물(rim=true) 전용 표면하 산란 + 젖은 생체 광택 GLSL(ASCII 전용).
 *  waterlight.ts 의 emissivemap_fragment 블록 안에서 aquaDepth, aquaUnder, aquaRim, vAquaUp, normal, vViewPosition 을 이어 받는다. */
export const BIO_OPTICS_FRAGMENT_GLSL = `vec3 aqViewDir=normalize(vViewPosition);
float aqNdotV=clamp(abs(dot(normal,aqViewDir)),0.,1.);
vec3 aqSun=normalize((viewMatrix*vec4(aquaBioSun,0.)).xyz);
float aqThru=pow(clamp(dot(aqViewDir,-aqSun),0.,1.),1.5);
float aqSssWrap=pow(1.-aqNdotV,1.7)*(.35+.65*smoothstep(-.25,.75,vAquaUp))*(.3+1.4*aqThru)*aquaClarity;
vec3 aqSssCol=mix(aquaSssTint,diffuseColor.rgb,.55);
totalEmissiveRadiance+=aqSssCol*aqSssWrap*aquaSssStrength*(.45+.55*aquaDepth)*(0.35+0.65*aquaUnder);
float aqWetGraz=pow(1.-aqNdotV,4.2)*smoothstep(.0,.85,vAquaUp);
totalEmissiveRadiance+=mix(vec3(1.),aquaRimColor,.45)*aqWetGraz*aquaWetSheen*(.55+.45*aquaDepth)*(1.9-1.5*aquaUnder);`;

/** 살갗 굴곡(2026-12-16) [사용자: "모델들 퀄리티가 업그레이드 된건 아니야 ?"] — 물고기 모델은 그림을 입힌 매끈한 몸이라, 가까이 보면 비늘이 인쇄된 것처럼 납작했다.
 *  모델을 다시 굽지 않고, 그 모델의 그림에서 밝고 어두운 잔결을 높낮이로 읽어 법선을 기울인다 — 비늘 · 주름 · 지느러미 살이 빛에 따라 번들거린다(669개 전부에 듣는다).
 *  큰 무늬(흰동가리의 띠)의 경계가 턱처럼 솟지 않게 기울기를 눌러 쓰고, 멀어서 잔결이 한 픽셀보다 작아지면 끈다(반짝이 잡음 방지). 그림을 세 번 읽는다.
 *  요철 지도(normal map)를 가진 모델은 그 지도가 이미 진짜 높낮이라 이 흉내를 겹치지 않는다(2026-12-16 비단잉어 시범판). */
export const SKIN_RELIEF = { value: 1 };
export const SKIN_RELIEF_GLSL = `#include <normal_fragment_maps>
#if defined(USE_MAP) && !defined(USE_NORMALMAP_TANGENTSPACE)
{
  vec2 rU=vMapUv,rX=dFdx(rU),rY=dFdy(rU);vec2 rS=vec2(textureSize(map,0));float rT=sqrt(max(dot(rX*rS,rX*rS),dot(rY*rS,rY*rS)));
  float rK=aquaRelief*(1.-smoothstep(.9,2.6,rT));
  if(rK>.01){
    vec3 rW=vec3(.3,.59,.11);vec2 rO=1.15/rS;
    float h0=dot(texture2D(map,rU).rgb,rW),hu=dot(texture2D(map,rU+vec2(rO.x,0.)).rgb,rW)-h0,hv=dot(texture2D(map,rU+vec2(0.,rO.y)).rgb,rW)-h0;
    vec2 rG=vec2(hu,hv);rG*=9./(1.+22.*length(rG));
    vec2 dH=vec2(dot(rG,rX*rS),dot(rG,rY*rS));
    vec3 rP=-vViewPosition,sX=dFdx(rP),sY=dFdy(rP);float rL=length(sX)+length(sY);
    vec3 r1=cross(sY,normal),r2=cross(normal,sX);float rD=dot(sX,r1);
    vec3 rN=sign(rD)*(dH.x*r1+dH.y*r2)*rL*.5;
    normal=normalize(abs(rD)*normal-rN*rK*.9);
  }
}
#endif`;

/** CPU 참조 계산(회귀 테스트용): GLSL 의 SSS 계수 */
export function bioSssFactor(ndotv: number, up: number, depth: number, under: number, strength = BIO_OPTICS.aquaSssStrength.value, thru = 0.5): number {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const nv = clamp(Math.abs(ndotv), 0, 1);
  const wrap = Math.pow(1 - nv, 1.7) * (0.35 + 0.65 * smoothstep(-0.25, 0.75, up)) * (0.3 + 1.4 * thru);
  return wrap * strength * (0.45 + 0.55 * depth) * (0.35 + 0.65 * under);
}

/** CPU 참조 계산(회귀 테스트용): GLSL 의 젖은 광택 계수 */
export function bioWetSheenFactor(ndotv: number, up: number, depth: number, sheen = BIO_OPTICS.aquaWetSheen.value, under = 1): number {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const nv = clamp(Math.abs(ndotv), 0, 1);
  return Math.pow(1 - nv, 4.2) * smoothstep(0, 0.85, up) * sheen * (0.55 + 0.45 * depth) * (1.9 - 1.5 * under);
}
