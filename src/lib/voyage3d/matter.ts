/* 재질 — 나무 · 칠 · 쇠 · 바위 · 회벽 · 기와 · 천 · 살결 · 유리를 한 셰이더에서 가른다(그리기 호출이 늘지 않게). 무늬는 bake.matterTile 한 장, 어느 재질인지는 꼭짓점(aM.w)이 안다.
   멀수록 하늘빛으로 바래는 것도 여기서 한다 — 바다와 같은 식이라 물과 섬이 같은 공기 속에 있는 것으로 보인다. */
import * as T from "three";
import { LAYER, PHOTO_GLSL } from "./photo.ts";
import { SKY_GLSL } from "./sky.ts";
import { glslRate } from "./sealoop.ts";

export const KIND = { paint: 0, wood: 1, metal: 2, rock: 3, plaster: 4, tile: 5, leaf: 6, cloth: 7, skin: 8, window: 9, hair: 10, rubber: 11 } as const;
const PANES = new Set([0xffd58a, 0xffcf85, 0xffe2a0, 0xffe0a0, 0xfff0b8, 0x9fd4ea, 0xa9dcf0]), HSL = { h: 0, s: 0, l: 0 };
/** 색만 보고 재질을 짐작한다 — 갈색은 나무, 어두운 무채색은 쇠, 나머지는 칠 */
export function kindOf(c: T.Color, hex?: number): number { if (hex !== undefined && PANES.has(hex)) return KIND.window; c.getHSL(HSL, T.SRGBColorSpace); const h = HSL.h * 360; if (h > 15 && h < 46 && HSL.s > 0.18 && HSL.s < 0.72 && HSL.l > 0.16 && HSL.l < 0.8) return KIND.wood; if (HSL.s < 0.16 && HSL.l < 0.45) return KIND.metal; return KIND.paint; }

/** 장면이 정해 주는 것(하늘 · 안개 · 무늬 그림) — 재질을 처음 그리기 전에 채운다 */
export const stage: { uniforms: Record<string, T.IUniform> } = { uniforms: {} };
/* 먼 섬의 공기 — 하늘빛으로 다 칠하지 않는다(2026-12-31). 예전엔 1.5km 에서 96% 가 수평선 하늘빛이라, 20 ~ 60% 만 흐린 뒤쪽 먼 산(farland)에
   섬 모양의 허연 구멍이 뚫려 보였다. 맑은 날엔 섬이 먼 산보다 흐려지지 않고, 물에 닿는 밑동만 옅어진다. 비 오는 날은 예전처럼 묻히되, 묻히는 색을 먼 산과 같게(하늘빛 62% · uMid 38%) 해 산 앞에 밝은 섬이 떠 보이지 않는다. 사라지는 일은 수평선이 맡는다(islands 의 horizon) */
const AIR = /* glsl */`
{ vec3 air=vWp-cameraPosition; float ad=length(air); float af=1.-exp(-pow(ad/uHaze,1.35)); float wet=smoothstep(.5,.95,uCover),out1=smoothstep(.45,1.,ad/uFar); af*=1.-(1.-wet)*.55*af; af+=(1.-af)*out1*(mix(.08,.88,wet)+mix(.55,.08,wet)*exp(-max(vWp.y,0.)/12.)); air/=max(ad,.001); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(skyBase(normalize(vec3(air.x,mix(max(air.y,.012),.05+max(air.y,0.),out1),air.z))),uMid,.38*out1),clamp(af,0.,1.)); }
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
  s.fragmentShader = swap(swap(s.fragmentShader, "#include <common>", `#include <common>\nvarying vec4 vM; varying vec3 vWp; uniform sampler2D uMatter; uniform float uHaze,uFar; ${SKY_GLSL} ${PHOTO_GLSL} ${head}`), "#include <tonemapping_fragment>", AIR);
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
 else if(kd==5){ float row=vWp.y*1.8/.34,ri=floor(row),rf=row-ri; float co=g.x/.27+mod(ri,2.)*.5,ci=floor(co),cf=co-ci; float cq=cf*2.-1.; float cy=sqrt(max(0.,1.-cq*cq)); float far=smoothstep(60.,220.,length(vViewPosition)); float v=fract(sin(ri*12.9+ci*78.2)*43758.5); c*=mix((.5+.55*cy)*(.74+.34*smoothstep(0.,.35,rf))*(.82+.34*v),.86,far)*(.88+.22*m.g); mR=.74; mH=(cy*.045+rf*.02)*(1.-far); }
 else if(kd==7){ c*=(.8+.24*m.b)*(.93+.12*m.g); mR=.95; mH=m.b*.0007; }
 else if(kd==8){ c*=.965+.06*m.g; mR=.5+.12*m.g; mH=m.g*.0003; }
 else if(kd==9){ vec3 ve=normalize(vWp-cameraPosition); vec3 wn=cross(dFdx(vWp),dFdy(vWp)); float wl=length(wn); wn=wl>1e-8?wn/wl:-ve; if(dot(wn,ve)>0.)wn=-wn; float fr=pow(1.-clamp(dot(-ve,wn),0.,1.),3.2); vec3 rf=reflect(ve,wn); vec3 skyC=skyBase(vec3(rf.x,max(rf.y,.02),rf.z)); vec3 room=vec3(.07,.1,.13)*(.85+.3*m.g); c=mix(mix(room,skyC*.78,fr*.85+.12),c*.85,uNight*.9); mM=.18*(1.-uNight*.9); mR=.05+.04*m.g; }
 else if(kd==10){ c*=.62+.7*m.r; mR=.48; mH=m.r*.004; }
 else if(kd==11){ c*=.85+.25*m.g; mR=.68; mH=m.g*.0008; }
 else { c=mix(vec3(lum),c,.9)*(.9+.13*m.g); c*=1.-.14*smoothstep(.55,.95,m.a)*smoothstep(.5,.8,m.g); mR=.3+.26*m.g; mH=m.g*.0007; }
 if(kd<=5||kd==7){ float ws=kd==3||kd==4?1.:0.; vec3 q=mix(g,vWp,ws); vec3 qx=dFdx(q),qy=dFdy(q); if(uPho>0.){ vec3 v=abs(cross(qx,qy))+1e-9; v/=max(v.x,max(v.y,v.z)); v=pow(v,vec3(6.)); v/=v.x+v.y+v.z;
  vec3 b0=diffuseColor.rgb; float bl=dot(b0,vec3(.3,.6,.1)),sat=(max(b0.r,max(b0.g,b0.b))-min(b0.r,min(b0.g,b0.b)))/(bl+.02); int L=kd==1?${LAYER.wood}:kd==3?${LAYER.cliff}:kd==4?${LAYER.plaster}:kd==5?(sat<.55?${LAYER.shingle}:${LAYER.tile}):kd==7?${LAYER.denim}:${LAYER.paint};
  float jean=step(.34,(b0.b-b0.r)/(bl+.02))*step(sat,.62)*step(bl,.55),worn=kd==0||kd==2?smoothstep(.5,.78,texture2D(uMatter,q.xy*.19+q.z*vec2(.13,.17)).g):1.; float z=kd==1?.8:kd==3?.3:kd==4?.42:kd==5?.25:kd==7?mix(5.2,2.4,jean):.42,k=kd==1?.85:kd==3?1.15:kd==4?.65:kd==5?.9:kd==7?mix(.2,.68,jean):.25+.6*worn; vec4 C=vec4(0.); vec2 D=vec2(0.);
  phot(L,q.xy*z,qx.xy*z,qy.xy*z,z,v.z,k,C,D); phot(L,q.xz*z,qx.xz*z,qy.xz*z,z,v.y,k,C,D); phot(L,q.zy*z,qx.zy*z,qy.zy*z,z,v.x,k,C,D);
  vec3 pc; float pr; if(kd==1){ pc=b0*1.08*tone(C.rgb,.34,1.08)*(.88+.24*m.g); pr=.6+.3*C.a; } else if(kd==3){ pc=b0*tone(C.rgb,.45,1.12)*(.76+.46*texture2D(uMatter,q.xz*.05+q.y*.03).g); pr=.9; } else if(kd==4){ pc=b0*tone(C.rgb,.42,1.08); pr=.9; } else if(kd==5){ pc=b0*1.12*tone(C.rgb,.6,.92); pr=.8; } else if(kd==7){ pc=b0*tone(C.rgb,.12,mix(1.,.55,smoothstep(.35,.7,bl))*mix(.45,1.,jean)); pr=.94; } else if(kd==2){ pc=b0*mix(vec3(1.),tone(C.rgb,.12,1.),.2+.65*worn); pr=.44; } else { pc=b0*1.02*mix(vec3(1.),tone(C.rgb,.14,1.),.16+.55*worn); pr=.26+.22*C.a+.1*m.g; }
  c=mix(c,pc,uPho); mR=mix(mR,pr,uPho); mD=D*uPho; mH*=1.-uPho; } }
 float wet=(kd<=4?1.:0.)*(1.-smoothstep(.02,.36,vWp.y)); c*=1.-.34*wet; mR*=1.-.45*wet; diffuseColor.rgb=c; }`;
/** 재질을 입힌다. extra 는 그 재질만의 덧손질(밤 불빛 등) — id 가 다르면 다른 프로그램이다 */
export function dress(mat: T.MeshStandardMaterial, id: string, extra?: (s: Shader) => void): T.MeshStandardMaterial {
  mat.fog = false; mat.customProgramCacheKey = () => `voy-${id}`;
  mat.onBeforeCompile = (s) => { frame(s, `float mH=0.,mR=.8,mM=0.; vec2 mD=vec2(0.); ${BUMP}`); let f = swap(s.fragmentShader, "#include <color_fragment>", MATTER); f = swap(f, "#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mR;"); f = swap(f, "#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=mM;"); f = swap(f, "#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=bumped(normal,mH,1.-smoothstep(25.,170.,length(vViewPosition)));\nif(uPho>0.)normal=bump2(normal,mD,1.-.7*smoothstep(60.,400.,length(vViewPosition)));"); s.fragmentShader = swap(f, "#include <lights_fragment_end>", `#include <lights_fragment_end>
{ float coat=step(vM.w,.5)*(1.-smoothstep(.26,.68,roughnessFactor))*(1.-uNight*.72); if(coat>.01){ vec3 ve=normalize(vWp-cameraPosition); vec3 wn=normalize(normal*mat3(viewMatrix)); float fr=pow(1.-clamp(dot(-ve,wn),0.,1.),4.2); vec3 rf=reflect(ve,wn); vec3 sc=skyBase(vec3(rf.x,max(rf.y,.02),rf.z)); float sp=pow(max(dot(rf,uDir),0.),48.)*(1.-uCover*.75); reflectedLight.indirectSpecular+=(sc*(.16+.72*fr)+uSun*sp*.42)*coat*(.24+.76*fr); } }`); extra?.(s); };
  return mat;
}
/** 투명 유리(보트 앞유리 · 크루즈 난간 · 온실 돔) — 각도에 따라 하늘을 비추고 섬 · 바다와 같은 공기 안개를 쓴다 */
export function glassMat(opts: T.MeshStandardMaterialParameters, id: string): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ roughness: 0.04, metalness: 0.1, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false, ...opts });
  m.customProgramCacheKey = () => `voy-${id}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, stage.uniforms);
    s.vertexShader = swap(swap(s.vertexShader, "#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;"), "#include <project_vertex>", `#include <project_vertex>
{ vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
#endif
 vWp=(modelMatrix*wp).xyz; vWn=normalize(mat3(modelMatrix)*wn); }`);
    let f = swap(s.fragmentShader, "#include <common>", `#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uHaze,uFar; ${SKY_GLSL}`);
    f = swap(f, "#include <color_fragment>", `#include <color_fragment>
{ vec3 ve=normalize(vWp-cameraPosition); vec3 wn=normalize(vWn); if(dot(wn,ve)>0.)wn=-wn; float fr=.08+.92*pow(1.-clamp(dot(-ve,wn),0.,1.),3.6); vec3 rf=reflect(ve,wn); vec3 sc=skyBase(vec3(rf.x,max(rf.y,.02),rf.z)); float sp=pow(max(dot(rf,uDir),0.),96.)*(1.-uNight*.85)*(1.-uCover*.7); diffuseColor.rgb=mix(diffuseColor.rgb*.55,sc*.9,fr*.82)+uSun*sp*1.35; diffuseColor.a=clamp(mix(diffuseColor.a,.9,fr*.82),0.,.96); }`);
    s.fragmentShader = swap(f, "#include <tonemapping_fragment>", AIR);
  };
  return m;
}
/** 불빛 — 칠한 색으로 빛난다. warm 이면 밤에 노란 불빛 쪽으로 */
export const lit = (warm: number) => (s: Shader) => { s.fragmentShader = swap(s.fragmentShader, "#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n{ vec3 lc=vColor.rgb; float hi=max(lc.r,max(lc.g,lc.b)),lo=min(lc.r,min(lc.g,lc.b)); /* coloured glass (red, green, blue) keeps its own colour, plain lamps turn warm */ float hue=step(.75*hi,hi-lo)*max(step(lc.r*1.2,max(lc.g,lc.b)),step(lc.g,lc.r*.12)); totalEmissiveRadiance*=mix(lc,vec3(1.,.62,.2),${warm.toFixed(2)}*(1.-hue)); }\ntotalEmissiveRadiance*=(vM.w>8.5&&vM.w<9.5?uNight:1.);`); };
/** 땅 — 풀 · 바위 · 모래를 기울기로 가르고 두 크기의 결을 겹친다. 절벽은 벽면을 따라 칠한다(바닥 좌표로 칠하면 세로로 늘어진다) */
export function groundMat(crag = false): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, fog: false }); m.customProgramCacheKey = () => (crag ? "voy-crag" : "voy-ground");
  m.onBeforeCompile = (s) => { frame(s, `varying vec3 vWn; float mH=0.,mR=.95; vec2 mD=vec2(0.); ${BUMP}`); s.vertexShader = swap(swap(s.vertexShader, "varying vec3 vWp;", "varying vec3 vWp; varying vec3 vWn;"), "#include <begin_vertex>", "#include <begin_vertex>\nvWn=normalize(mat3(modelMatrix)*normal);");
    let f = swap(s.fragmentShader, "#include <color_fragment>", /* glsl */`
#include <color_fragment>
{ vec3 n=abs(vWn); float st=1.-smoothstep(.6,.82,vWn.y); float wz=smoothstep(.3,.7,n.z/(n.x+n.z+.001)); vec3 c=diffuseColor.rgb; float dist=length(vViewPosition),nr=1.-smoothstep(40.,180.,dist);
 vec4 a=texture2D(uMatter,vWp.xz*.031),b=texture2D(uMatter,vWp.xz*.21+.3); float grass=clamp((c.g-max(c.r,c.b))*14.+.25,0.,1.);
 float flatc=mix(.72+.5*a.g,(.5+.5*a.g+.32*a.a)*mix(1.,.5+.95*b.g,nr),grass); vec3 fc=c*flatc; fc=mix(fc,fc*vec3(1.25,1.05,.72),smoothstep(.5,.8,a.a)*.5*grass); float fh=b.g*.1*grass+b.g*.02;
 vec3 cc=c; float ch=0.; if(st>.01){ vec2 q0=vWp.zy,q1=vWp.xy+31.; vec4 l=mix(texture2D(uMatter,q0*vec2(.018,.026)),texture2D(uMatter,q1*vec2(.018,.026)),wz),h=mix(texture2D(uMatter,q0*.085),texture2D(uMatter,q1*.085),wz),d=mix(texture2D(uMatter,q0*.36),texture2D(uMatter,q1*.36),wz); float str=.5+.5*sin(vWp.y*1.35+l.g*9.); float r=l.a*.42+h.a*.4+mix(.45,d.a,nr)*.26; cc=c*(.2+1.02*r+.12*str); cc=mix(cc,vec3(.07,.085,.035)*(.6+.8*h.g),smoothstep(.52,.74,l.g+vWn.y*.35)*.55*grass); ch=r*1.1; }
 c=mix(fc,cc,st); mH=mix(fh,ch,st);
 vec3 gx=dFdx(vWp),gy=dFdy(vWp); if(uPho>0.){ vec3 b0=diffuseColor.rgb; float ice=smoothstep(-.02,.05,b0.b-b0.r)*smoothstep(.3,.6,b0.g),edge=clamp(st+(a.a-.5)*.9*st*(1.-st)*4.,0.,1.); vec4 F=vec4(0.),R=vec4(0.); vec2 fd=vec2(0.),rd=vec2(0.); vec3 pf=b0,pk=b0;
  if(edge<.98){ float mo=smoothstep(.35,.62,a.g)*grass,rn=texture2D(uMatter,vWp.xz*.0083+.2).g; vec2 z=vec2(.115,.052); roam(${LAYER.sand},vWp.xz*z.x,gx.xz*z.x,gy.xz*z.x,z.x,1.-grass,.8,rn,F,fd); roam(${LAYER.moss},vWp.xz*z.x,gx.xz*z.x,gy.xz*z.x,z.x,grass*mo,1.,rn,F,fd); roam(${LAYER.grass},vWp.xz*z.y+.4,gx.xz*z.y,gy.xz*z.y,z.y,grass*(1.-mo),1.4,rn,F,fd);
   pf=b0*tone(F.rgb,mix(.35,.5,grass),1.)*(.74+.5*a.g)*mix(1.,.72+.5*b.g,nr*.6); }
  if(edge>.02){ vec2 q0=vWp.zy,q1=vWp.xy+vec2(31.,3.7); float rn=texture2D(uMatter,vec2(vWp.x-vWp.z,vWp.y*1.6)*.0127).g; vec2 x0=gx.zy,y0=gy.zy,x1=gx.xy,y1=gy.xy; float z=.085,Z=.0231; roam(${LAYER.cliff},q0*z,x0*z,y0*z,z,(1.-wz)*.68,1.7,rn,R,rd); roam(${LAYER.cliff},q1*z,x1*z,y1*z,z,wz*.68,1.7,rn,R,rd); phot(${LAYER.cliff},q0*Z+.37,x0*Z,y0*Z,Z,(1.-wz)*.32,2.6,R,rd); phot(${LAYER.cliff},q1*Z+.37,x1*Z,y1*Z,Z,wz*.32,2.6,R,rd);
   if(nr>.03){ float N=.43; vec4 Q=vec4(0.); vec2 qd=vec2(0.); phot(${LAYER.cliff},q0*N,x0*N,y0*N,N,1.-wz,1.,Q,qd); phot(${LAYER.cliff},q1*N,x1*N,y1*N,N,wz,1.,Q,qd); R.rgb*=mix(vec3(1.),.45+.55*Q.rgb,nr*.8); rd+=qd*nr*.6; }
   float big=texture2D(uMatter,vec2(vWp.x+vWp.z,vWp.y*1.7)*.011).g; pk=b0*1.08*tone(R.rgb,.34,1.7)*(.62+.8*big); pk=mix(pk,pk*vec3(.62,.8,.4),smoothstep(.5,.72,big+vWn.y*.4)*.6*(1.-ice)); }
  vec3 pc=mix(pf,pk,edge); pc=mix(pc,b0*mix(1.,dot(pc/max(b0,vec3(.01)),vec3(.33)),.35),ice); c=mix(c,pc,uPho); mD=mix(fd,rd,edge)*uPho*(1.-.5*ice); mH*=1.-uPho; }
 { vec3 o=diffuseColor.rgb; float icy=smoothstep(-.02,.05,o.b-o.r)*smoothstep(.3,.6,o.g); float mac=texture2D(uMatter,vWp.xz*.0047+.61).g,mac2=texture2D(uMatter,vWp.xz*.013+.17).a;
  float meadow=grass*(1.-st)*(1.-icy); c*=mix(vec3(1.),mix(vec3(1.1,1.04,.78),vec3(.74,.88,.84),smoothstep(.3,.7,mac))*(.9+.2*mac2),meadow*.85);
  float bank=st*(1.-smoothstep(1.4,3.4,vWp.y))*(1.-grass)*(1.-icy); float lum=dot(c,vec3(.299,.587,.114)); vec3 stone=lum*vec3(.86,.84,.78)*(.62+.5*mac2); c=mix(c,stone,bank*.75);
  float dk=st*(1.-grass)*(1.-icy)*(1.-smoothstep(.055,.11,dot(o,vec3(.3,.6,.1))))*(1.-smoothstep(1.3,1.6,o.b/(o.r+.002)))*(1.-smoothstep(1.35,1.7,(o.r+.002)/(o.b+.002)))*${crag ? "0." : "1."};
  if(dk>.01){ float y=vWp.y; vec2 q0=vWp.zy,q1=vWp.xy+vec2(17.,0.);
   vec4 gu=mix(texture2D(uMatter,q0*vec2(.041,.006)+.2),texture2D(uMatter,q1*vec2(.041,.006)+.2),wz),la=mix(texture2D(uMatter,q0*vec2(.0031,.047)),texture2D(uMatter,q1*vec2(.0031,.047)),wz),fi=mix(texture2D(uMatter,q0*vec2(.011,.17)+.7),texture2D(uMatter,q1*vec2(.011,.17)+.7),wz);
   float ban=smoothstep(.36,.6,la.g*.6+fi.g*.4),gul=smoothstep(.26,.62,gu.g); vec3 rk=mix(vec3(2.6,2.35,2.15),vec3(6.2,4.1,2.7),ban)*mix(.34,1.15,gul);
   float gua=smoothstep(.56,.72,gu.a)*smoothstep(3.,10.,y)*(.35+.65*fi.a); c=mix(c,c*rk,dk); c=mix(c,vec3(.34,.32,.28),gua*dk*.5); mH+=dk*(gu.g*1.8+fi.g*.4); }
  float lip=st*smoothstep(.2,.9,grass+.4)*(1.-smoothstep(.0,.9,vWn.y)); c*=1.-.25*lip*(1.-icy);
  float shore=1.-smoothstep(.35,2.4,vWp.y+(mac-.5)*1.1+(a.a-.5)*.6); float wrack=smoothstep(.42,.74,b.a)*shore*(1.-st)*(1.-icy); c*=mix(1.,.78+.3*mac2,wrack*.65); }
 float wet=1.-smoothstep(.12,1.45,vWp.y+(b.g-.5)*.65+(a.a-.5)*.45); c*=1.-.52*wet; mR=.95-.56*wet; diffuseColor.rgb=c; }`);
    f = swap(f, "#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mR;"); s.fragmentShader = swap(f, "#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${crag ? "{ vec3 cut=cross(dFdx(vViewPosition),dFdy(vViewPosition)); float cl=length(cut); if(cl>1e-9)normal=normalize(mix(normal,cut/cl,.72)); }" : ""}\nnormal=bumped(normal,mH,1.-smoothstep(45.,260.,length(vViewPosition)));\nif(uPho>0.)normal=bump2(normal,mD,1.-.6*smoothstep(150.,700.,length(vViewPosition)));`); };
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
 transformed.xz+=vec2(sin(uTime*${glslRate(1.6)}+ph),cos(uTime*${glslRate(1.25)}+ph*1.3))*.028*min(position.y,4.); }`); let f = swap(s.fragmentShader, "#include <color_fragment>", /* glsl */`
#include <color_fragment>
{ vec4 l=texture2D(uLeaf,vM.xy,-1.); vec2 dx=dFdx(vM.xy)*1024.,dy=dFdy(vM.xy)*1024.; float lv=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float a=l.a*(1.+max(0.,lv-1.)*.16);
${soft ? " a=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.); if(a<.02)discard; diffuseColor.a=a;" : " diffuseColor.a=a;"}
 /* clumps of leaves catch the light differently: three crossed waves about a metre long */ float cl=sin(vWp.x*3.1+vWp.z*2.3)*sin(vWp.y*4.3+vWp.x*1.7)+.6*sin(vWp.z*5.7-vWp.y*6.1+vWp.x*3.3); mS=l.r; diffuseColor.rgb*=(.24+1.4*l.r)*mix(.6,1.14,clamp(vM.z,0.,1.))*(1.+.2*cl); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.1,.6),l.g*.55); }`);
    f = swap(f, "#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal=normalize(vNormal);"); s.fragmentShader = swap(f, "#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ vec3 e=normalize(vWp-cameraPosition); totalEmissiveRadiance+=diffuseColor.rgb*uSun*vec3(.92,1.,.42)*(1.-uNight)*(1.-uCover*.68)*(.09+.68*pow(max(dot(e,uDir),0.),2.6))*mS*vM.z; }"); };
  return m;
}
