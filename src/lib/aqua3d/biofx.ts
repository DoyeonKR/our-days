/* 생물 광학 셰이더 계층 (2026-12-15) — 물고기 · 해파리 · 포유류에 표면하 산란(SSS)과 젖은 생체 광택을 더한다.
 *  - 재질마다 추가 텍스처나 렌더 패스를 늘리지 않고, 공유 유니폼(BIO_OPTICS) 몇 개로 실시간 튜닝한다(폰 프레임 유지).
 *  - 셰이더 원문은 GLSL ES 호환을 위해 반드시 ASCII 만 사용한다. */
import * as T from "three";

export const BIO_OPTICS_REVISION = "aqua-bio-v1";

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
}

/** GLSL 프래그먼트 선언부(ASCII 전용). */
export const BIO_OPTICS_UNIFORMS_GLSL =
  "uniform float aquaSssStrength;uniform float aquaWetSheen;uniform float aquaCausticBoost;uniform float aquaRimBoost;uniform float aquaAbsorbBoost;uniform vec3 aquaSssTint;";

/** 생물(rim=true) 전용 표면하 산란 + 젖은 생체 광택 GLSL(ASCII 전용).
 *  waterlight.ts 의 emissivemap_fragment 블록 안에서 aquaDepth, aquaUnder, aquaRim, vAquaUp, normal, vViewPosition 을 이어 받는다. */
export const BIO_OPTICS_FRAGMENT_GLSL = `vec3 aqViewDir=normalize(vViewPosition);
float aqNdotV=clamp(abs(dot(normal,aqViewDir)),0.,1.);
float aqSssWrap=pow(1.-aqNdotV,1.7)*(.35+.65*smoothstep(-.25,.75,vAquaUp));
vec3 aqSssCol=mix(aquaSssTint,diffuseColor.rgb,.55);
totalEmissiveRadiance+=aqSssCol*aqSssWrap*aquaSssStrength*(.45+.55*aquaDepth)*(0.35+0.65*aquaUnder);
float aqWetGraz=pow(1.-aqNdotV,4.2)*smoothstep(.0,.85,vAquaUp);
totalEmissiveRadiance+=mix(vec3(1.),aquaRimColor,.45)*aqWetGraz*aquaWetSheen*(.55+.45*aquaDepth);`;

/** CPU 참조 계산(회귀 테스트용): GLSL 의 SSS 계수 */
export function bioSssFactor(ndotv: number, up: number, depth: number, under: number, strength = BIO_OPTICS.aquaSssStrength.value): number {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const nv = clamp(Math.abs(ndotv), 0, 1);
  const wrap = Math.pow(1 - nv, 1.7) * (0.35 + 0.65 * smoothstep(-0.25, 0.75, up));
  return wrap * strength * (0.45 + 0.55 * depth) * (0.35 + 0.65 * under);
}

/** CPU 참조 계산(회귀 테스트용): GLSL 의 젖은 광택 계수 */
export function bioWetSheenFactor(ndotv: number, up: number, depth: number, sheen = BIO_OPTICS.aquaWetSheen.value): number {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const nv = clamp(Math.abs(ndotv), 0, 1);
  return Math.pow(1 - nv, 4.2) * smoothstep(0, 0.85, up) * sheen * (0.55 + 0.45 * depth);
}
