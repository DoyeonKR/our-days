/* 재질 — 나무 · 칠 · 쇠 · 바위 · 회벽 · 기와 · 천 · 살결 · 유리를 한 셰이더에서 가른다(그리기 호출이 늘지 않게). 무늬는 bake.matterTile 한 장, 어느 재질인지는 꼭짓점(aM.w)이 안다.
   멀수록 하늘빛으로 바래는 것도 여기서 한다 — 바다와 같은 식이라 물과 섬이 같은 공기 속에 있는 것으로 보인다. */
import * as T from "three";
import { SKY_GLSL } from "./sky.ts";

export const KIND = { paint: 0, wood: 1, metal: 2, rock: 3, plaster: 4, tile: 5, leaf: 6, cloth: 7, skin: 8, window: 9, hair: 10, rubber: 11 } as const;
const PANES = new Set([0xffd58a, 0xffcf85, 0xffe2a0, 0xffe0a0, 0xfff0b8, 0x9fd4ea, 0xa9dcf0]), HSL = { h: 0, s: 0, l: 0 };
/** 색만 보고 재질을 짐작한다 — 갈색은 나무, 어두운 무채색은 쇠, 나머지는 칠 */
export function kindOf(c: T.Color, hex?: number): number { if (hex !== undefined && PANES.has(hex)) return KIND.window; c.getHSL(HSL, T.SRGBColorSpace); const h = HSL.h * 360; if (h > 15 && h < 46 && HSL.s > 0.18 && HSL.s < 0.72 && HSL.l > 0.16 && HSL.l < 0.8) return KIND.wood; if (HSL.s < 0.16 && HSL.l < 0.45) return KIND.metal; return KIND.paint; }

/** 장면이 정해 주는 것(하늘 · 안개 · 무늬 그림) — 재질을 처음 그리기 전에 채운다 */
export const stage: { uniforms: Record<string, T.IUniform> } = { uniforms: {} };
const AIR = /* glsl */`
{ vec3 air=vWp-cameraPosition; float ad=length(air); float af=1.-exp(-pow(ad/uHaze,1.35)); af=max(af,smoothstep(.45,1.,ad/uFar)*.96); air/=max(ad,.001); gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(normalize(vec3(air.x,max(air.y,.012),air.z))),clamp(af,0.,1.)); }
#include <tonemapping_fragment>`;
const BUMP = /* glsl */`
vec3 bumped(vec3 n,float h,float far){ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec3 r1=cross(py,n),r2=cross(n,px); float det=dot(px,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(mix(n,normalize(abs(det)*n-g),far)); }`;
type Shader = { uniforms: Record<string, T.IUniform>; vertexShader: string; fragmentShader: string };
const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error(`voyage matter: ${a}`); return s.replace(a, () => b); };
/** 공통 뼈대 — 세계 좌표 · 공기 · 무늬 그림 */
function frame(s: Shader, head: string) {
  Object.assign(s.uniforms, stage.uniforms);
  s.vertexShader = swap(swap(s.vertexShader, "#include <common>", "#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec3 vWp;"), "#include <project_vertex>", `#include <project_vertex>
vM=aM; { vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp;
#endif
 vWp=(modelMatrix*wp).xyz; }`);
  s.fragmentShader = swap(swap(s.fragmentShader, "#include <common>", `#include <common>\nvarying vec4 vM; varying vec3 vWp; uniform sampler2D uMatter; uniform float uHaze,uFar; ${SKY_GLSL} ${head}`), "#include <tonemapping_fragment>", AIR);
}
const MATTER = /* glsl */`
#include <color_fragment>
{ int kd=int(vM.w+.5); vec3 g=vM.xyz; vec3 w=abs(cross(dFdx(g),dFdy(g)))+1e-9; w/=max(w.x,max(w.y,w.z)); w=pow(w,vec3(5.)); w/=w.x+w.y+w.z;
 float s=kd==1?.62:kd==3?.16:kd==4?.3:kd==7?1.9:kd==8?2.4:kd==10?1.6:.45;
 vec4 m=texture2D(uMatter,g.xy*s)*w.z+texture2D(uMatter,g.xz*s)*w.y+texture2D(uMatter,g.yz*s)*w.x; vec3 c=diffuseColor.rgb; float lum=dot(c,vec3(.3,.6,.1));
 if(kd==1){ c=mix(vec3(lum),c,.82)*mix(.5,1.28,m.r)*mix(.86,1.12,m.g); mR=.82-.2*m.r; mH=m.r*.006; }
 else if(kd==2){ c*=.78+.4*m.g; mR=.36+.34*m.g; mH=m.g*.0008; mM=.45; }
 else if(kd==3){ c*=.42+.92*m.a; mR=.93; mH=m.a*.16; }
 else if(kd==4){ float st=smoothstep(.45,.9,m.a*.6+texture2D(uMatter,vWp.xy*vec2(.21,.05)+vWp.zz*.17).g*.6); c=mix(vec3(lum),c,.8)*(.84+.2*m.g)*(1.-.2*st); mR=.92; mH=m.g*.006; }
 else if(kd==5){ float row=vWp.y*1.8/.34,ri=floor(row),rf=row-ri; float co=g.x/.27+mod(ri,2.)*.5,ci=floor(co),cf=co-ci; float cy=sqrt(max(0.,1.-pow(cf*2.-1.,2.))); float far=smoothstep(60.,220.,length(vViewPosition)); float v=fract(sin(ri*12.9+ci*78.2)*43758.5); c*=mix((.5+.55*cy)*(.74+.34*smoothstep(0.,.35,rf))*(.82+.34*v),.86,far)*(.88+.22*m.g); mR=.74; mH=(cy*.045+rf*.02)*(1.-far); }
 else if(kd==7){ c*=(.8+.24*m.b)*(.93+.12*m.g); mR=.95; mH=m.b*.0007; }
 else if(kd==8){ c*=.965+.06*m.g; mR=.5+.12*m.g; mH=m.g*.0003; }
 else if(kd==9){ c=mix(vec3(.34,.4,.44)*(.9+.2*m.g),c*.8,uNight*.9); mM=.72*(1.-uNight*.9); mR=.06+.05*m.g; }
 else if(kd==10){ c*=.62+.7*m.r; mR=.48; mH=m.r*.004; }
 else if(kd==11){ c*=.85+.25*m.g; mR=.68; mH=m.g*.0008; }
 else { c=mix(vec3(lum),c,.9)*(.9+.13*m.g); c*=1.-.14*smoothstep(.55,.95,m.a)*smoothstep(.5,.8,m.g); mR=.3+.26*m.g; mH=m.g*.0007; }
 float wet=1.-smoothstep(.02,.42,vWp.y); c*=1.-.34*wet; mR*=1.-.45*wet; diffuseColor.rgb=c; }`;
/** 재질을 입힌다. extra 는 그 재질만의 덧손질(밤 불빛 등) — id 가 다르면 다른 프로그램이다 */
export function dress(mat: T.MeshStandardMaterial, id: string, extra?: (s: Shader) => void): T.MeshStandardMaterial {
  mat.fog = false; mat.customProgramCacheKey = () => `voy-${id}`;
  mat.onBeforeCompile = (s) => { frame(s, `float mH=0.,mR=.8,mM=0.; ${BUMP}`); let f = swap(s.fragmentShader, "#include <color_fragment>", MATTER); f = swap(f, "#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mR;"); f = swap(f, "#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=mM;"); s.fragmentShader = swap(f, "#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=bumped(normal,mH,1.-smoothstep(25.,170.,length(vViewPosition)));"); extra?.(s); };
  return mat;
}
/** 불빛 — 칠한 색으로 빛난다. warm 이면 밤에 노란 불빛 쪽으로 */
export const lit = (warm: number) => (s: Shader) => { s.fragmentShader = swap(s.fragmentShader, "#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance*=mix(vColor.rgb,vec3(1.,.62,.2),${warm.toFixed(2)})*(vM.w>8.5&&vM.w<9.5?uNight:1.);`); };
/** 땅 — 풀 · 바위 · 모래를 기울기로 가르고 두 크기의 결을 겹친다. 절벽은 벽면을 따라 칠한다(바닥 좌표로 칠하면 세로로 늘어진다) */
export function groundMat(): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, fog: false }); m.customProgramCacheKey = () => "voy-ground";
  m.onBeforeCompile = (s) => { frame(s, `varying vec3 vWn; float mH=0.,mR=.95; ${BUMP}`); s.vertexShader = swap(swap(s.vertexShader, "varying vec3 vWp;", "varying vec3 vWp; varying vec3 vWn;"), "#include <begin_vertex>", "#include <begin_vertex>\nvWn=normalize(mat3(modelMatrix)*normal);");
    let f = swap(s.fragmentShader, "#include <color_fragment>", /* glsl */`
#include <color_fragment>
{ vec3 n=abs(vWn); float st=1.-smoothstep(.6,.82,vWn.y); float wz=smoothstep(.3,.7,n.z/(n.x+n.z+.001)); vec3 c=diffuseColor.rgb; float dist=length(vViewPosition),nr=1.-smoothstep(40.,180.,dist);
 vec4 a=texture2D(uMatter,vWp.xz*.031),b=texture2D(uMatter,vWp.xz*.21+.3); float grass=clamp((c.g-max(c.r,c.b))*14.+.25,0.,1.);
 float flatc=mix(.72+.5*a.g,(.5+.5*a.g+.32*a.a)*mix(1.,.5+.95*b.g,nr),grass); vec3 fc=c*flatc; fc=mix(fc,fc*vec3(1.25,1.05,.72),smoothstep(.5,.8,a.a)*.5*grass); float fh=b.g*.1*grass+b.g*.02;
 vec3 cc=c; float ch=0.; if(st>.01){ vec2 q0=vWp.zy,q1=vWp.xy+31.; vec4 l=mix(texture2D(uMatter,q0*vec2(.018,.026)),texture2D(uMatter,q1*vec2(.018,.026)),wz),h=mix(texture2D(uMatter,q0*.085),texture2D(uMatter,q1*.085),wz),d=mix(texture2D(uMatter,q0*.36),texture2D(uMatter,q1*.36),wz); float str=.5+.5*sin(vWp.y*1.35+l.g*9.); float r=l.a*.42+h.a*.4+mix(.45,d.a,nr)*.26; cc=c*(.2+1.02*r+.12*str); cc=mix(cc,vec3(.07,.085,.035)*(.6+.8*h.g),smoothstep(.52,.74,l.g+vWn.y*.35)*.55*grass); ch=r*1.1; }
 c=mix(fc,cc,st); mH=mix(fh,ch,st); float wet=1.-smoothstep(.15,.95,vWp.y+(b.g-.5)*.5); c*=1.-.5*wet; mR=.95-.5*wet; diffuseColor.rgb=c; }`);
    f = swap(f, "#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mR;"); s.fragmentShader = swap(f, "#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=bumped(normal,mH,1.-smoothstep(45.,260.,length(vViewPosition)));"); };
  return m;
}
/** 잎 — 잎 다발 그림을 붙인 카드. 잎 사이로 비치는 햇빛을 더한다 */
export function leafMat(soft: boolean): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: T.DoubleSide, fog: false, alphaToCoverage: soft, alphaTest: soft ? 0 : 0.5 }); m.customProgramCacheKey = () => `voy-leaf${soft ? 1 : 0}`;
  m.onBeforeCompile = (s) => { frame(s, "uniform sampler2D uLeaf; float mS=1.;"); s.vertexShader = swap(swap(s.vertexShader, "attribute vec4 aM;", "attribute vec4 aM; uniform float uTime;"), "#include <begin_vertex>", `#include <begin_vertex>
{ float ph=position.x*1.3+position.z*1.7;
#ifdef USE_INSTANCING
 ph+=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;
#endif
 transformed.xz+=vec2(sin(uTime*1.6+ph),cos(uTime*1.25+ph*1.3))*.028*min(position.y,4.); }`); let f = swap(s.fragmentShader, "#include <color_fragment>", /* glsl */`
#include <color_fragment>
{ vec4 l=texture2D(uLeaf,vM.xy); vec2 dx=dFdx(vM.xy)*1024.,dy=dFdy(vM.xy)*1024.; float lv=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float a=l.a*(1.+lv*.22);
${soft ? " a=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.); if(a<.02)discard; diffuseColor.a=a;" : " diffuseColor.a=a;"}
 mS=l.r; diffuseColor.rgb*=(.42+1.05*l.r)*vM.z; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.1,.6),l.g*.55); }`);
    f = swap(f, "#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal=normalize(vNormal);"); s.fragmentShader = swap(f, "#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ vec3 e=normalize(vWp-cameraPosition); totalEmissiveRadiance+=diffuseColor.rgb*uSun*vec3(.9,1.,.4)*(1.-uNight)*(1.-uCover*.7)*(.06+.5*pow(max(dot(e,uDir),0.),3.))*mS*vM.z; }"); };
  return m;
}
