/* 바다 — 카메라를 따라다니는 방사형 그물 한 장. 물결 표(voyage.WAVES)는 배의 뜸과 같은 값이다.
 * 물 깊이는 지도 전체를 한 번 구워 둔 그림에서 읽는다(여울 색 · 물가 거품 · 물가에서 잔 물결). */
import * as T from "three";
import { DEEP, PLACES, SURGE, WAVES, WORLD_R, placeHeight } from "../voyage.ts";
import { TROUGH } from "./surge.ts";
import { WIDE } from "./mirror.ts";
import { CLOUD_GLSL, SKY_GLSL, skyUniforms, type CloudMap, type Palette } from "./sky.ts";

const MAP = 1024, SPAN = (WORLD_R + 260) * 2;
/** 깊이 그림 — 높이 -24 ~ 8 을 0 ~ 1 로. 섬 둘레만 계산한다 */
export function bakeDepth(): T.DataTexture {
  const d = new Uint8Array(MAP * MAP), px = SPAN / MAP, enc = (h: number) => Math.max(0, Math.min(255, Math.round((h + 24) / 32 * 255)));
  d.fill(enc(DEEP));
  for (const p of PLACES) { const R = p.r * 2.1 + 34, i0 = Math.max(0, Math.floor((p.x - R + SPAN / 2) / px)), i1 = Math.min(MAP - 1, Math.ceil((p.x + R + SPAN / 2) / px)), j0 = Math.max(0, Math.floor((p.z - R + SPAN / 2) / px)), j1 = Math.min(MAP - 1, Math.ceil((p.z + R + SPAN / 2) / px)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = enc(placeHeight(p, (i + 0.5) * px - SPAN / 2, (j + 0.5) * px - SPAN / 2)), k = j * MAP + i; if (v > d[k]) d[k] = v; } }
  const t = new T.DataTexture(d, MAP, MAP, T.RedFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
function radial(rings: number, seg: number, far: number): T.BufferGeometry {
  const pos: number[] = [0, 0, 0], idx: number[] = []; for (let i = 1; i <= rings; i++) { const r = 0.9 * i + (far - 0.9 * rings) * (i / rings) ** 5.2; for (let k = 0; k < seg; k++) { const a = (k + (i % 2) * 0.5) / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let k = 0; k < seg; k++) idx.push(0, 1 + (k + 1) % seg, 1 + k);
  for (let i = 1; i < rings; i++) for (let k = 0; k < seg; k++) { const a = 1 + (i - 1) * seg + k, b = 1 + (i - 1) * seg + (k + 1) % seg, c = 1 + i * seg + k, d = 1 + i * seg + (k + 1) % seg; idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const f = (n: number) => n.toFixed(5);
const WAVE_GLSL = `uniform float uTime,uAmp; uniform sampler2D uDepth;
float depthAt(vec2 p){ return texture2D(uDepth,p/${f(SPAN)}+.5).r*32.-24.; }
float calm(float g){ return smoothstep(.2,-9.,g)*.85+.15; } float swell(vec2 p){ return .5+1.05*smoothstep(250.,1500.,length(p)); }
vec3 waveAt(vec2 p){ float y=0.; vec2 g=vec2(0.); float ph,k,c; ${WAVES.map(([x, z, l, a, s]) => { const k = 2 * Math.PI / l; return `ph=${f(k)}*(dot(p,vec2(${f(x)},${f(z)}))-uTime*${f(s)}); y+=${f(a)}*sin(ph); c=${f(a * k)}*cos(ph); g+=c*vec2(${f(x)},${f(z)});`; }).join(" ")} return vec3(y,g); }`;
/** 큰 파도 앞의 골(surge.ts 의 troughShape 와 같은 식 — 숫자는 TROUGH · SURGE.width) */
const TROUGH_GLSL = `float trough(vec2 p){ vec2 o=p-uSurge.xy; float u=dot(o,uSurge.zw), v=abs(-o.x*uSurge.w+o.y*uSurge.z); return smoothstep(${f(TROUGH.from)},${f(TROUGH.deep)},u)*(1.-smoothstep(${f(TROUGH.deep + 1.5)},${f(TROUGH.to)},u))*(1.-smoothstep(${f(SURGE.width * 0.33)},${f(SURGE.width * 0.5)},v)); }`;
export type OceanArt = { waves: T.Texture; foam: T.Texture; clouds: CloudMap };
export function makeOcean(p: Palette, quality: "high" | "low", art: OceanArt) {
  const depth = bakeDepth();
  const uniforms = { ...skyUniforms(p), ...art.clouds.uniforms, uCloud: { value: p.cloud }, uShade: { value: p.shade }, uTime: { value: 0 }, uAmp: { value: 0.6 }, uDepth: { value: depth }, uWaves: { value: art.waves }, uFoam: { value: art.foam }, uDeep: { value: p.deep }, uShoal: { value: p.shoal }, uLight: { value: p.light }, uLi: { value: 1 }, uGlow: { value: 0 }, uFar: { value: 1500 }, uHull: { value: new T.Vector4() }, uSurge: { value: new T.Vector4() }, uSurgeA: { value: 0 }, uBoat: { value: new T.Vector4(0, 0, 0, 0) }, uRain: { value: 0 }, uMirror: { value: null as T.Texture | null }, uMirOn: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uHaze: { value: 1700 } };
  const mat = new T.ShaderMaterial({ uniforms,
    vertexShader: `${WAVE_GLSL} uniform vec4 uSurge; uniform float uSurgeA; ${TROUGH_GLSL} varying vec3 vW; varying vec3 vG; varying float vA; void main(){ vec4 w=modelMatrix*vec4(position,1.); float far=length(w.xz-cameraPosition.xz); float a=uAmp*swell(w.xz)*calm(depthAt(w.xz))*(1.-smoothstep(500.,1400.,far)); vec3 q=waveAt(w.xz); w.y+=q.x*a; vec2 tg=vec2(0.); if(uSurgeA>.01){ float t0=trough(w.xz); tg=vec2(trough(w.xz+vec2(.5,0.))-t0,trough(w.xz+vec2(0.,.5))-t0)*2.*uSurgeA; w.y-=t0*uSurgeA; } vW=w.xyz; vG=vec3(q.yz*a-tg,q.x); vA=a; gl_Position=projectionMatrix*viewMatrix*w; if(gl_Position.w>0.) gl_Position.z=max(gl_Position.z,-gl_Position.w*.9999); }`, // 옷장은 난간을 자르려고 가까운 것을 안 그린다 — 바다까지 잘려 바닥이 드러나지 않게 붙든다
    fragmentShader: /* glsl */`precision highp float; ${SKY_GLSL} ${CLOUD_GLSL} uniform float uTime,uFar,uGlow,uRain,uAmp,uLi,uMirOn,uHaze; uniform vec2 uRes; uniform sampler2D uDepth,uWaves,uFoam,uMirror; uniform vec3 uDeep,uShoal,uLight; uniform vec4 uBoat,uHull; varying vec3 vW; varying vec3 vG; varying float vA;
float depthAt(vec2 p){ return texture2D(uDepth,p/${f(SPAN)}+.5).r*32.-24.; }
// slope of one drifting layer, turned so the layers never line up
vec3 layer(vec2 p,float len,vec2 cs,vec2 v){ vec2 q=vec2(p.x*cs.x+p.y*cs.y,-p.x*cs.y+p.y*cs.x); vec3 t=texture2D(uWaves,q/len+v*uTime).rgb; return vec3(t.x,t.y*cs.x-t.z*cs.y,t.y*cs.y+t.z*cs.x); }
void main(){ vec2 p=vW.xz; vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; float far=smoothstep(60.,700.,dist);
  float g0=depthAt(p); float shel=mix(.45,1.,smoothstep(-.5,-9.,g0)); float wind=(.55+.45*min(uAmp*(.5+1.05*smoothstep(250.,1500.,length(p))),1.6))*shel;
  vec3 a=layer(p,97.,vec2(.94,.34),vec2(.010,.004)), b=layer(p,31.,vec2(.62,-.78),vec2(-.019,.011)), c=layer(p,9.3,vec2(.3,.954),vec2(.048,.021)), e=layer(p,2.7,vec2(-.81,.586),vec2(.11,-.07));
  float gust=.62+.76*texture2D(uFoam,p*.0021+uTime*.0012).a; float nc=1.-smoothstep(30.,260.,dist),ne=1.-smoothstep(8.,70.,dist);
  vec2 sl=vG.xy*(1.-far*.4)+(a.yz*.052+b.yz*.072+c.yz*.085*nc*gust+e.yz*.075*ne*gust)*wind;
  if(uRain>.01){ sl+=layer(p,1.3,vec2(.5,.866),vec2(.7,.5)).yz*.09*uRain*ne; }
  float var=.0014+(.0072*(1.-nc)+.0056*(1.-ne))*gust*gust*wind*wind+.004*far+.006*uRain;
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); float g=depthAt(p+sl*2.5); float D=max(0.,-g)+.02;
  float nv=max(dot(N,V),.015); float sg=sqrt(var); float fr=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  // water colour: light scattered back from the column plus the bed seen through it
  float sunK=uLi*max(uDir.y,.08); vec3 ab=exp(-D*vec3(.46,.115,.085)); vec3 bed=mix(uShoal,vec3(.62,.55,.4)*(uLight*.5+uMid*.4),.35);
  vec3 body=mix(uDeep,uShoal*.55,exp(-D*.16)); body=mix(body,bed*ab,exp(-D*.33)*.85);
  float crest=clamp(vG.z*.5+.5,0.,1.); float back=pow(max(dot(-V,normalize(vec3(uDir.x,.12,uDir.z))),0.),3.); body+=uShoal*uLight*sunK*(crest*crest*(.03+.16*back)+max(0.,dot(sl,normalize(uDir.xz+1e-4)))*.10)*(1.-far*.7)*(1.-uCover*.5);
  // reflection
  vec3 R=reflect(-V,N); R.y=abs(R.y)+sg*.55; R=normalize(R); vec3 sky=skyAll(R,2.+3.*far+sg*12.);
  if(uMirOn>.5){ vec2 q2=gl_FragCoord.xy/uRes; vec2 sh=vec2(dot(sl,vec2(viewMatrix[0][0],viewMatrix[2][0])),dot(sl,vec2(viewMatrix[0][2],viewMatrix[2][2])))*clamp(7./dist,.08,.42)*vec2(.6,1.); vec2 u0=vec2(1.-q2.x,q2.y)-.5; vec4 m=texture2D(uMirror,clamp((u0+sh)*${WIDE.toFixed(2)}+.5,.002,.998))*.4+texture2D(uMirror,clamp((u0+sh*.45)*${WIDE.toFixed(2)}+.5,.002,.998))*.35+texture2D(uMirror,clamp((u0+sh*1.5)*${WIDE.toFixed(2)}+.5,.002,.998))*.25; sky=mix(sky,m.rgb/max(m.a,.01),m.a*.95); }
  vec3 col=mix(body,sky,fr);
  // sun glitter: the share of tiny facets that point the sun at the eye
  vec3 H=normalize(uDir+V); vec2 hs=-H.xz/max(H.y,.05)-(-N.xz/N.y); float v2=var*1.5; float Dm=exp(-dot(hs,hs)/(2.*v2))/(6.2832*v2); float fh=.02+.98*pow(1.-max(dot(V,H),0.),5.); float gl=Dm*fh/(4.*max(nv,.14)); float tw=mix(1.,.35+1.5*smoothstep(.3,1.2,e.x*1.6+c.x*.5),ne*.8); col+=uSun*uLi*min(gl*tw,14.)*.085*(1.-uCover*uCover*1.1)*(1.-uNight*.35);
  // foam: wind caps, then the lace that runs up and down the shore
  vec4 f1=texture2D(uFoam,p*.047+vec2(uTime*.006,0.)+sl*.05), f2=texture2D(uFoam,p*.19-vec2(0.,uTime*.012)+sl*.1); float lace=f1.r*.6+f2.r*.5; float cap=smoothstep(1.05,1.9,vG.z*vA+(f1.a-.5)*.9+(a.x+b.x)*.1)*smoothstep(.5,.85,f1.g*.5+f2.r*.6+(gust-1.)*.25);
  float run=sin(D*1.7+uTime*.8+f1.a*7.); float edge=smoothstep(3.2,.1,D); float shore=edge*smoothstep(.62-.25*edge,.95,lace+run*.2*edge)+smoothstep(.38,.02,D)*.8*smoothstep(.2,.6,lace+.25); shore*=1.-.82*smoothstep(120.,520.,dist); float foam=clamp(cap*.8+shore,0.,1.); vec3 fc=(uLight*sunK*.62*(1.-uCover*.45)+uMid*.42+uLow*.16)*(.78+.3*f2.b); col=mix(col,fc,foam*.88*(1.-far*.5));
  // hull contact: water laps at the boat's side (foam + a wet shadow), and the bow pushes a wave when moving
  if(uHull.z>.1){ vec2 o=p-uBoat.xy; vec2 q=vec2(dot(o,uHull.xy),dot(o,vec2(-uHull.y,uHull.x))); float rr=uHull.w*.95; vec2 dd=abs(q)-vec2(uHull.z-rr,uHull.w-rr); float sd=length(max(dd,0.))+min(max(dd.x,dd.y),0.)-rr;
    if(sd<6.){ float bow=smoothstep(0.,uHull.z,q.x)*uBoat.z; float lap=.5+.5*sin(uTime*2.1+q.x*.9-q.y*.4+f1.a*5.); float band=smoothstep(-.3,.02,sd)*smoothstep(.28+lap*.3+bow*2.,.0,sd);
      float hf=band*smoothstep(1.12-.3*band-bow*.35,1.45,lace+.18+lap*.18+f2.b*.2); col*=1.-.28*smoothstep(1.1,-.1,sd)*(1.-far); col=mix(col,fc,clamp(hf*(.7+bow*.3),0.,.85)*(1.-far)); } }
  if(uGlow>.01){ float bd=length(p-uBoat.xy); float sp=smoothstep(.78,1.25,f2.r*.5+f1.r*.45+f1.a*.4)*(1.-far); col+=vec3(.015,.3,.42)*uGlow*(sp*.45+exp(-bd*.14)*(.12+sp)*uBoat.z+cap*.5); }
  float hz=1.-exp(-pow(dist/uHaze,1.35)); hz=max(hz,smoothstep(.45,1.,dist/uFar)*.96); col=mix(col,skyBase(normalize(vec3(-V.x,.012,-V.z))),clamp(hz,0.,1.));
  gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>

}` });
  const mesh = new T.Mesh(radial(quality === "high" ? 150 : 96, quality === "high" ? 180 : 120, 2600), mat); mesh.frustumCulled = false; mesh.renderOrder = -5;
  return { mesh, uniforms, follow(x: number, z: number) { mesh.position.set(Math.round(x / 2) * 2, 0, Math.round(z / 2) * 2); }, dispose() { depth.dispose(); } };
}
