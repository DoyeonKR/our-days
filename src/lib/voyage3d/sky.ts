/* 하늘과 빛 — 섬 시간(2시간에 하루)과 날씨로 색을 정한다. palette 는 순수 계산, 돔은 한 장짜리 셰이더(구름 · 별 · 해 · 달) */
import * as T from "three";
import { cloudNoise, pass, type Baker } from "./bake.ts";
import { SEA_LOOP_S } from "../voyage.ts";
import { glslRate } from "./sealoop.ts";

type RGB = readonly [number, number, number];
type Key = { h: number; top: number; mid: number; low: number; sun: number; light: number; amb: number; ground: number; deep: number; shoal: number; cloud: number; shade: number; li: number; ai: number; star: number };
// 실제 하늘 사진의 밝기 비를 따른다 — 하늘은 위가 짙고 아래가 뿌옇다, 바다는 파랑이 아니라 어두운 청록이고 파란 기는 하늘이 비쳐서 난다
const KEYS: readonly Key[] = [
  // 밤(2026-12-27) — 달빛이 닿은 섬 · 배 · 물결이 읽히게 달빛 · 둘레 빛 · 물빛을 올렸다(예전엔 섬과 배가 검은 그림자였고 바다는 거의 검정이었다). 하늘은 그대로 어둡다
  { h: 0, top: 0x0a1526, mid: 0x1c3050, low: 0x3a5070, sun: 0xb9cdf0, light: 0x9db8e6, amb: 0x4f72ac, ground: 0x24364f, deep: 0x061826, shoal: 0x0f3442, cloud: 0x4c5f78, shade: 0x1d2a3c, li: 2.25, ai: 1.95, star: 1 },
  { h: 4.4, top: 0x0f1b33, mid: 0x2a3b58, low: 0x56616f, sun: 0xb9cdf0, light: 0x98b2de, amb: 0x52709f, ground: 0x263850, deep: 0x071a2a, shoal: 0x113642, cloud: 0x56657c, shade: 0x243144, li: 2.1, ai: 1.45, star: 0.6 },
  { h: 6, top: 0x27446f, mid: 0x7d8ea6, low: 0xe2a888, sun: 0xffb27a, light: 0xffac72, amb: 0x90a6cc, ground: 0x5f6670, deep: 0x0a2330, shoal: 0x2c6468, cloud: 0xffcba6, shade: 0x737a90, li: 2.8, ai: 0.95, star: 0.04 },
  { h: 8.2, top: 0x2d5c96, mid: 0x7ea4c8, low: 0xc6d5dc, sun: 0xffeecb, light: 0xffe7c6, amb: 0xaed4f2, ground: 0x7c8a7a, deep: 0x0a2a36, shoal: 0x2f7774, cloud: 0xfffaf0, shade: 0x8aa0ba, li: 4.8, ai: 0.95, star: 0 },
  { h: 12, top: 0x2a5893, mid: 0x76a0c8, low: 0xc3d4dd, sun: 0xfff6e2, light: 0xfff4e0, amb: 0xaed4f2, ground: 0x7c8a7a, deep: 0x082c3a, shoal: 0x317d7a, cloud: 0xffffff, shade: 0x8fa5c0, li: 5.4, ai: 1, star: 0 },
  { h: 15.5, top: 0x2c5a94, mid: 0x7ca2c6, low: 0xc6d4d9, sun: 0xfff0d0, light: 0xffe9c8, amb: 0xaad0f0, ground: 0x7c8a7a, deep: 0x0a2a36, shoal: 0x2f7774, cloud: 0xfffaf0, shade: 0x8a9fb9, li: 4.9, ai: 0.95, star: 0 },
  // 노을(2026-12-30) — 빛 · 그늘 · 바다가 모두 자줏빛 갈색으로 섞여 흙탕물처럼 보였다. 해 쪽은 금빛, 그늘과 바다는 푸른빛으로 갈라 둘이 맞부딪히게 한다
  { h: 17.6, top: 0x2458a0, mid: 0x86a6cf, low: 0xffbe7e, sun: 0xffc06a, light: 0xffb35e, amb: 0x86a2dc, ground: 0x5a6078, deep: 0x072a40, shoal: 0x2a6f78, cloud: 0xffd9a6, shade: 0x6f82ab, li: 4.3, ai: 0.95, star: 0 },
  { h: 18.9, top: 0x16357a, mid: 0x7f6ea6, low: 0xff8f4a, sun: 0xff9440, light: 0xff8f45, amb: 0x5f7fca, ground: 0x3d4468, deep: 0x06203a, shoal: 0x1c5264, cloud: 0xffa06a, shade: 0x46508a, li: 3.1, ai: 1, star: 0.12 },
  { h: 20.3, top: 0x0d1830, mid: 0x233350, low: 0x465a74, sun: 0xb9cdf0, light: 0x9db8e6, amb: 0x4d6ea8, ground: 0x24354f, deep: 0x071928, shoal: 0x103642, cloud: 0x4c5c74, shade: 0x1e2a3c, li: 2.15, ai: 1.8, star: 0.75 },
  { h: 24, top: 0x0a1526, mid: 0x1c3050, low: 0x3a5070, sun: 0xb9cdf0, light: 0x9db8e6, amb: 0x4f72ac, ground: 0x24364f, deep: 0x061826, shoal: 0x0f3442, cloud: 0x4c5f78, shade: 0x1d2a3c, li: 2.25, ai: 1.95, star: 1 },
];
export type Palette = Record<"top" | "mid" | "low" | "sun" | "light" | "amb" | "ground" | "deep" | "shoal" | "cloud" | "shade", T.Color> & { li: number; ai: number; star: number; dir: T.Vector3; night: number; cover: number };
export const makePalette = (): Palette => ({ top: new T.Color(), mid: new T.Color(), low: new T.Color(), sun: new T.Color(), light: new T.Color(), amb: new T.Color(), ground: new T.Color(), deep: new T.Color(), shoal: new T.Color(), cloud: new T.Color(), shade: new T.Color(), li: 1, ai: 1, star: 0, dir: new T.Vector3(0, 1, 0), night: 0, cover: 0.4 });
const B = new T.Color(), GREY = new T.Color();
const NAMES = ["top", "mid", "low", "sun", "light", "amb", "ground", "deep", "shoal", "cloud", "shade"] as const;
export function setPalette(out: Palette, hour: number, wx: "rain" | "snow" | "clear" | null): Palette {
  let i = 0; while (i < KEYS.length - 2 && hour >= KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = Math.max(0, Math.min(1, (hour - a.h) / (b.h - a.h)));
  for (const k of NAMES) out[k].setHex(a[k]).lerp(B.setHex(b[k]), t);
  out.li = a.li + (b.li - a.li) * t; out.ai = a.ai + (b.ai - a.ai) * t; out.star = a.star + (b.star - a.star) * t; out.cover = wx === "clear" ? 0.36 : wx === null ? 0.5 : 0.95;
  if (wx === "rain" || wx === "snow") { const g = wx === "rain" ? 0.72 : 0.6, nk = out.star; /* 밤인 정도(별 세기 — 아래에서 깎기 전 값) */ for (const k of ["top", "mid", "low", "cloud", "shade", "deep", "shoal", "light"] as const) { const l = out[k].r * 0.3 + out[k].g * 0.55 + out[k].b * 0.15; out[k].lerp(GREY.setRGB(l * 0.9, l * 0.98, l * 1.06), g); } /* 낮비는 해를 78% 가린다. 밤비는 이미 어두워 그만큼 또 깎고 잿빛으로 섞으면 바다 · 섬이 검정이 됐다 — 밤일수록 빛을 덜 깎고 물 · 수평선 빛을 되올린다 */ for (const k of ["deep", "shoal", "low", "mid"] as const) out[k].multiplyScalar(1 + nk * 0.75); /* 잿빛으로 섞은 물이 화면 보정을 지나면 보랏빛 갈색으로 떴다 — 비 · 눈 오는 바다는 청록 기를 지킨다(눈은 2026-12-31 — 빠져 있어 화천 · 세종기지 앞바다가 보랏빛이었다) */ for (const k of ["deep", "shoal"] as const) { out[k].r *= 0.5; out[k].g *= 1.12; out[k].b *= 1.14; } out.li = Math.max(out.li * 0.22, Math.min(out.li, 0.95 + nk * 0.6)); out.ai *= 0.9 + nk * 0.2; out.star *= 0.15; }
  // 해는 6 ~ 18.6시, 나머지는 달 — 너무 낮아지지 않게 해서 그림자가 길게 찢어지지 않는다
  const day = hour > 5.4 && hour < 19.3, u = day ? (hour - 5.4) / 13.9 : ((hour + 24 - 19.3) % 24) / 10.1, el = Math.sin(Math.PI * u);
  out.dir.set(Math.cos(Math.PI * u) * 0.9, 0.12 + el * 0.95, -0.42 + 0.2 * Math.cos(Math.PI * u)).normalize(); out.night = day ? Math.max(0, 1 - el * 4) * 0.5 : 1;
  return out;
}
/** 셰이더 공용 — 방향 → 하늘빛(안개 · 바다 반사도 같은 식). 밝기는 톤매핑 전의 값이다 */
export const SKY_GLSL = /* glsl */`
uniform vec3 uTop,uMid,uLow,uSun; uniform vec3 uDir; uniform float uNight,uCover;
vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uMid,uLow,exp(-y*9.)); c=mix(uTop,c,exp(-y*2.6)); float s=max(dot(d,uDir),0.),k=(1.-uNight*.9)*(1.-uCover*.75);
 float hz=exp(-y*5.); c+=uSun*(pow(s,3.)*.06*hz+pow(s,8.)*.14*hz+pow(s,28.)*.26+pow(s,220.)*.58)*k; return c; }`;
export const skyUniforms = (p: Palette) => ({ uTop: { value: p.top }, uMid: { value: p.mid }, uLow: { value: p.low }, uSun: { value: p.sun }, uDir: { value: p.dir }, uNight: { value: 0 }, uCover: { value: 0.4 } });
/** 구름 그림을 하늘색 위에 얹는 식 — 구름 그림엔 빛의 양만 있고 색은 지금 시각의 것을 쓴다 */
export const CLOUD_GLSL = /* glsl */`
uniform sampler2D uCloudA,uCloudB; uniform float uMix; uniform vec3 uCloud,uShade;
vec4 cloudAt(vec3 d,float lod){ float y=max(d.y,.0005); vec2 q=vec2(atan(d.z,d.x)*.15915494+.5,sqrt(y)); return mix(textureLod(uCloudA,q,lod),textureLod(uCloudB,q,lod),uMix); }
vec3 skyAll(vec3 d,float lod){ vec3 c=skyBase(d); vec4 k=cloudAt(d,max(lod,.8)); float a=k.a*smoothstep(.0,.035,d.y); vec3 cc=uCloud*k.r*k.r*4.+uShade*k.g; return mix(c,mix(c*k.a,cc,k.b)/max(k.a,.001),a); }`;

/* 구름 — 두께가 있는 구름을 광선으로 따라가며 해 쪽 그늘까지 잰다. 비싸서 화면이 아니라 하늘 전체를 펼친 그림 한 장(방위 × 높이)에
 * 조각조각 나눠 굽고, 다 구우면 앞 그림에서 새 그림으로 서서히 넘어간다. R 햇빛 · G 하늘빛 · B 공기 속 가까움 · A 가림 */
const MARCH = /* glsl */`uniform sampler3D uN; uniform vec3 uDir; uniform float uCover,uTime,uSteps;
const float R0=600000.,LO=1300.,HI=3500.;
float shell(vec3 d,float h){ float b=R0*d.y; return -b+sqrt(b*b+2.*R0*h+h*h); }
float dens(vec3 p,float alt,bool fine){ float h=(alt-LO)/(HI-LO); if(h<0.||h>1.) return 0.; vec2 w=p.xz+vec2(uTime*9.,uTime*4.);
 float slow=textureLod(uN,vec3(w/31000.,.37),0.).b; float big=textureLod(uN,vec3(w/12500.,.71),0.).b; float cov=clamp(uCover+(slow-.5)*1.1+(big-.5)*.7,0.,1.); if(cov<.03) return 0.;
 float top=.3+.7*cov; float pr=smoothstep(0.,.1,h)*smoothstep(top,top*.35,h); vec3 q=vec3(w.x,alt*1.25,w.y);
 float s=textureLod(uN,q/4700.,0.).r; float d=s*pr-(1.-cov)*.92; d=clamp(d/max(.1,cov*.85+.08),0.,1.); if(d<=0.||!fine) return d;
 vec3 e=textureLod(uN,q/1450.+vec3(uTime*.0006),0.).rga; d-=((1.-e.y)*.62+(1.-e.z)*.2)*(1.-d)*.8; return clamp(d*2.6,0.,1.); }
float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.25; }
void main(){ float az=(vUv.x-.5)*6.2831853,y=vUv.y*vUv.y; float r=sqrt(max(0.,1.-y*y)); vec3 d=vec3(cos(az)*r,y,sin(az)*r); float c=dot(d,uDir); float ph=mix(hg(c,.68),hg(c,-.15),.45)*2.1+.28;
 float t0=shell(d,LO),t1=min(shell(d,HI),t0+14000.); float n=uSteps,dt=(t1-t0)/n; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float t=t0+dt*(.25+.5*j); float T=1.,S=0.,A=0.,Z=0.,W=0.; float sy=max(uDir.y,.16); vec3 L=normalize(vec3(uDir.x,sy,uDir.z));
 for(int i=0;i<72;i++){ if(float(i)>=n||T<.02) break; vec3 p=d*t; float alt=length(p+vec3(0.,R0,0.))-R0; float q=dens(p,alt,true);
  if(q>.004){ float tau=0.,st=90.; vec3 lp=p; float la=alt; for(int k=0;k<5;k++){ lp+=L*st; la+=L.y*st; tau+=dens(lp,la,k<2)*st; st*=1.75; } tau*=.0052;
   float sun=(exp(-tau)*.82+exp(-tau*.28)*.26)*(1.-.55*exp(-q*9.)); float h=clamp((alt-LO)/(HI-LO),0.,1.); float amb=.42+.58*sqrt(h); float ex=exp(-q*dt*.0085),da=T*(1.-ex); S+=da*sun*ph; A+=da*amb; Z+=da*t; W+=da; T*=ex; }
  t+=dt; }
 float a=1.-T; float air=W>0.?exp(-Z/W/26000.):1.;
 float tc=shell(d,9000.); vec2 w=(d*tc).xz+uTime*22.; float c1=textureLod(uN,vec3(w.x/52000.,w.y/17000.,.2),0.).r,c2=textureLod(uN,vec3(w.x/13000.,w.y/6100.,.6),0.).r,cs=textureLod(uN,vec3(w/90000.,.9),0.).b; float ci=smoothstep(.36,.95,c1*.62+c2*.38)*smoothstep(.38,.7,cs)*.42*exp(-tc/150000.);
 S+=T*ci*(.5+ph*.35); A+=T*ci*.8; float a2=a+T*ci; air=a2>0.?(air*a+exp(-tc/90000.)*T*ci)/a2:1.; gl_FragColor=vec4(sqrt(clamp(S/4.,0.,1.)),A,air,a2); }`;
/** 고르기 — 광선마다 준 흔들림(띠가 안 지게)이 확대되면 구름 가장자리에 점으로 보인다. 다 구운 그림을 둘레 아홉 칸과 섞어 편다 */
const SMOOTH = /* glsl */`uniform sampler2D uRaw; uniform vec2 uPx; void main(){ vec4 c=vec4(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 o=vec2(float(i),float(j)); c+=texture2D(uRaw,vUv+o*uPx*1.15)*(i==0?2.:1.)*(j==0?2.:1.)/16.; } gl_FragColor=c; }`;
const COLS = 16, ROWS = 4, BAKE = COLS * ROWS, DONE = BAKE + 8, CLOUD_STEP = 10;
/* 칸은 바다 시계 한 바퀴(SEA_LOOP_S)에 EPOCHS 개 — 719 다음은 0 이다(2026-12-21). 예전엔 0 을 '건너뜀'으로 봐서 2시간마다 모든 폰이 같은 순간 두 장을 한꺼번에 구웠다(멈칫) */
const EPOCHS = Math.round(SEA_LOOP_S / CLOUD_STEP), nextEpoch = (e: number) => (e + 1) % EPOCHS;
/** 따라잡기 한 장에 쓰는 일의 수(느린 기기는 반) — 72 조각을 18 ~ 36 장에 나눠 굽는다 */
const CATCH = 4;
export class CloudMap {
  readonly uniforms: { uCloudA: { value: T.Texture | null }; uCloudB: { value: T.Texture | null }; uMix: { value: number } } = { uCloudA: { value: null }, uCloudB: { value: null }, uMix: { value: 0 } };
  private t: T.WebGLRenderTarget[]; private raw: T.WebGLRenderTarget; private even: T.ShaderMaterial; private mat: T.ShaderMaterial; private i = 0; private noise: T.WebGL3DRenderTarget; private bake: Baker; private steps: number; private w: number; private h: number; private clock = 0; private ready = false;
  constructor(bake: Baker, low: boolean) {
    this.bake = bake; this.w = low ? 1024 : 2048; this.h = low ? 384 : 768; this.steps = low ? 26 : 46; this.noise = cloudNoise(bake, low ? 48 : 64);
    this.t = [0, 1, 2].map(() => new T.WebGLRenderTarget(this.w, this.h, { depthBuffer: false, wrapS: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true }));
    for (const x of this.t) x.texture.mipmapsAutoUpdate = false;
    this.raw = new T.WebGLRenderTarget(this.w, this.h, { depthBuffer: false, wrapS: T.RepeatWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); this.even = pass(SMOOTH, { uRaw: { value: this.raw.texture }, uPx: { value: new T.Vector2(1 / this.w, 1 / this.h) } });
    this.mat = pass(MARCH, { uN: { value: this.noise.texture }, uDir: { value: new T.Vector3(0, 1, 0) }, uCover: { value: 0.4 }, uTime: { value: 0 }, uSteps: { value: this.steps } });
  }
  /** i 번째 일 — 앞 BAKE 번은 한 조각씩 굽고, 뒤 여덟 번은 세로 띠 하나씩 편다 */
  private work(t: T.WebGLRenderTarget, i: number) {
    if (i < BAKE) { const tw = this.w / COLS, th = this.h / ROWS; this.raw.scissorTest = true; this.raw.scissor.set((i % COLS) * tw, Math.floor(i / COLS) * th, tw, th); this.bake.draw(this.raw, this.mat); return; }
    const w = this.w / (DONE - BAKE); t.texture.mipmapsAutoUpdate = i === DONE - 1; t.scissorTest = true; t.scissor.set((i - BAKE) * w, 0, w, this.h); this.bake.draw(t, this.even);
  }
  private begin(p: Palette) { const u = this.mat.uniforms; (u.uDir.value as T.Vector3).copy(p.dir); u.uCover.value = p.cover; u.uTime.value = this.clock; }
  /* 구름은 바다 시계(seaT)로 정한다(2026-12-18 — 모든 폰이 같은 하늘) — CLOUD_STEP 초마다 한 장(그 칸의 구름 = 칸 번호 × 4).
     A = 지금 칸 · B = 다음 칸을 시각으로 섞고, 그다음 칸(C)을 뒤에서 한 조각씩 굽는다. 예전엔 굽기를 한 바퀴 끝낼 때마다 넘어가 폰(프레임률)마다 하늘이 달랐다 */
  private epoch = -9;
  /** 따라잡는 중인 칸(-1 = 아님)과 단계 — 0: 그 칸을 굽는다(옛 그림을 그대로 보여 준다) · 1: 다음 칸을 굽는다(그 칸만 보여 준다) */
  private goal = -1; private stage = 0;
  private bakeAll(t: T.WebGLRenderTarget, e: number, p: Palette) { this.clock = e * 4; this.begin(p); for (let i = 0; i < DONE; i++) this.work(t, i); }
  /** 처음 한 번 — 한 번에 다 굽는다(아직 보여 줄 그림이 없다) */
  fill(p: Palette, e = 0) { const [a, b] = this.t; this.bakeAll(a, e, p); this.bakeAll(b, nextEpoch(e), p); this.uniforms.uCloudA.value = a.texture; this.uniforms.uCloudB.value = b.texture; this.epoch = e; this.ready = true; this.goal = -1; this.i = 0; this.clock = nextEpoch(nextEpoch(e)) * 4; this.begin(p); }
  /* 칸을 건너뛰었을 때(앱 복귀 · 멈춘 탭) — 예전엔 fill() 로 두 장을 한 그림 안에 구워 복귀마다 멈칫했다(2026-12-21).
     옛 그림을 보여 주는 동안 새 칸을 몇 장에 나눠 굽고(0), 다 되면 그 칸만 보여 주며 다음 칸을 굽는다(1) */
  private chase(p: Palette, e: number, every: number, u: number) {
    if (this.goal < 0 || (this.stage === 0 ? e !== this.goal : e !== this.epoch)) { this.goal = e; this.stage = 0; this.i = 0; this.clock = e * 4; this.begin(p); }
    const t = this.t[this.stage === 0 ? 2 : 1];
    for (let n = every > 1 ? CATCH / 2 : CATCH; n > 0 && this.i < DONE; n--) this.work(t, this.i++);
    if (this.stage === 1) this.uniforms.uMix.value = u;
    if (this.i < DONE) return;
    if (this.stage === 0) { const [a, b, c] = this.t; this.t = [c, a, b]; this.uniforms.uCloudA.value = c.texture; this.uniforms.uCloudB.value = c.texture; this.epoch = this.goal; this.stage = 1; this.i = 0; this.clock = nextEpoch(this.epoch) * 4; this.begin(p); return; }
    this.uniforms.uCloudB.value = this.t[1].texture; this.goal = -1; this.i = 0; this.clock = nextEpoch(nextEpoch(this.epoch)) * 4; this.begin(p);
  }
  /** 매 그림 한 조각씩(every = 몇 장에 한 번 굽나 — 느린 기기는 드물게, 칸이 끝나 가면 매 장). sea = 바다 시계(초) */
  step(p: Palette, frame: number, every: number, sea = 0) {
    const e = Math.floor(sea / CLOUD_STEP), u = sea / CLOUD_STEP - e;
    if (!this.ready) { this.fill(p, e); this.uniforms.uMix.value = u; return; }
    if (this.goal >= 0 || (e !== this.epoch && e !== nextEpoch(this.epoch))) { this.chase(p, e, every, u); return; }
    if (e === nextEpoch(this.epoch)) {
      const [a, b, c] = this.t; this.t = [b, c, a];
      // 다음 칸(C)이 덜 됐으면(따라잡기가 칸 끝에 끝났을 때) 한 그림에 몰아 굽지 않고 따라잡기 1단계로 넘긴다 — 그 칸만 보여 주며 나머지를 나눠 굽는다(2026-12-21)
      if (DONE - this.i > CATCH) { this.uniforms.uCloudA.value = b.texture; this.uniforms.uCloudB.value = b.texture; this.epoch = e; this.goal = e; this.stage = 1; this.chase(p, e, every, u); return; }
      while (this.i < DONE) this.work(c, this.i++); this.uniforms.uCloudA.value = b.texture; this.uniforms.uCloudB.value = c.texture; this.epoch = e; this.i = 0; this.clock = nextEpoch(nextEpoch(e)) * 4; this.begin(p);
    }
    this.uniforms.uMix.value = u;
    if (this.i < DONE && (frame % every === 0 || u > 0.6)) this.work(this.t[2], this.i++);
  }
  dispose() { for (const x of this.t) x.dispose(); this.raw.dispose(); this.even.dispose(); this.noise.dispose(); this.mat.dispose(); }
}
export function makeSky(p: Palette, clouds: CloudMap, grain: T.Texture) {
  const uniforms = { ...skyUniforms(p), ...clouds.uniforms, uCloud: { value: p.cloud }, uShade: { value: p.shade }, uStar: { value: 0 }, uTime: { value: 0 }, uDeep: { value: p.deep }, uGrain: { value: grain } };
  const make = (env: boolean) => new T.ShaderMaterial({ uniforms, side: T.BackSide, depthWrite: false, fog: false, defines: env ? { ENV: 1 } : {},
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=q.xyww; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vD; uniform vec3 uDeep; uniform float uStar,uTime; uniform sampler2D uGrain; ${SKY_GLSL} ${CLOUD_GLSL}
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec3 d=normalize(vD); float s=dot(d,uDir);
#ifdef ENV
 vec3 c=d.y>0.?skyAll(d,3.):mix(uDeep*1.6+skyBase(vec3(d.x,.12,d.z))*.22,skyBase(vec3(d.x,.01,d.z)),exp(d.y*14.)); c=min(c,vec3(6.));
#else
 vec3 c=skyBase(d); vec4 k=cloudAt(d,0.); vec2 gq=vec2(atan(d.z,d.x)*9.,sqrt(max(d.y,0.))*11.); float gn=texture2D(uGrain,gq*.16).g*.6+texture2D(uGrain,gq*.42).g*.4; float ka=clamp(k.a+(gn-.5)*2.2*k.a*(1.-k.a),0.,1.); k.rgb*=.92+.16*gn; k.rg*=ka/max(k.a,.02); k.a=ka; float a=k.a*smoothstep(0.,.035,d.y);
 if(uStar>.01&&d.y>0.){ vec2 g=vec2(atan(d.z,d.x)*80.,asin(d.y)*80.); vec2 i=floor(g); float r=h2(i); vec2 o=fract(g)-.5-vec2(h2(i+7.)-.5,h2(i+3.)-.5)*.7; float tw=.65+.35*sin(uTime*${glslRate(1.7)}+r*60.); float m=pow(h2(i+11.),5.)*1.4+.16; c+=mix(vec3(.75,.85,1.),vec3(1.,.88,.72),h2(i+5.))*step(.9,r)*smoothstep(.075,.0,length(o))*tw*m*uStar*smoothstep(.02,.3,d.y); }
 float disc=smoothstep(.99990,.99996,s); c+=mix(uSun*9.,vec3(1.5,1.5,1.42),uNight)*disc; if(uNight>.5) c+=vec3(.35,.42,.55)*pow(max(s,0.),900.)*.35;
 vec3 cc=uCloud*k.r*k.r*4.+uShade*k.g; c=mix(c,mix(skyBase(d)*k.a,cc,k.b)/max(k.a,.001),a);
 c+=(h2(gl_FragCoord.xy*.013+uTime*.01)-.5)*.006;
#endif
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>

}` });
  const geo = new T.SphereGeometry(1, 48, 24), mesh = new T.Mesh(geo, make(false)); mesh.frustumCulled = false; mesh.renderOrder = 7; // 섬 · 배 · 바다를 먼저 그리고 남은 하늘 자리만 칠한다(오버드로우 절약)
  const env = new T.Scene(); env.add(new T.Mesh(geo, make(true))); env.children[0].frustumCulled = false;
  return { mesh, uniforms, env };
}
export const asRGB = (c: T.Color): RGB => [c.r, c.g, c.b];
