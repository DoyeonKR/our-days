/* 후처리 — 장면을 밝기 그대로(HDR) 그림판 한 장에 그린 뒤, 빛 번짐 · 해 쪽 공기빛 · 또렷하게 · 색 보정 · 가장자리 어둡게를 한 번에 입혀 화면으로 옮긴다.
 * 밝기 누르기(톤)는 여기서 한 번만 한다 — three 는 화면에 바로 그릴 때만 재질에 톤을 입히므로, 그림판에 그린 장면은 눌리기 전 값이다.
 * 이름표 · 말풍선 · 물결 고리처럼 톤을 입지 않던 것(toneMapped: false)은 OVERLAY 층에 두고, 화면으로 옮긴 뒤 깊이를 되살려 그 위에 따로 그린다 — 색이 예전 그대로다.
 * 셰이더 글은 ASCII 만 쓴다(주석 속 한글도 컴파일 오류로 보는 기기가 있다). */
import * as T from "three";
import { pass, type Baker } from "./bake.ts";

/** 톤을 입지 않는 것들의 층 — 후처리를 안 쓰면 여느 층과 함께 한 번에 그린다 */
export const OVERLAY = 3;
export const untoned = <O extends T.Object3D>(o: O): O => { o.layers.set(OVERLAY); return o; };
/** 모든 카메라가 이 층도 본다 — 후처리를 켠 동안만 scene.ts 가 층을 갈라 두 번 그린다 */
export const seesAll = <C extends T.Camera>(c: C): C => { c.layers.enable(OVERLAY); return c; };

const MIPS = 5;
const LUM = "float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }";
/* 밝은 곳만 골라 반 크기로 — 아주 밝은 한 점이 번쩍이지 않게 밝기로 나눠 섞는다 */
const PRE = /* glsl */`${LUM} uniform sampler2D tSrc; uniform vec2 uPx; uniform vec2 uCut;
vec3 pick(vec2 o){ return min(texture2D(tSrc,vUv+o*uPx).rgb,vec3(16.)); }
void main(){ vec3 a=pick(vec2(-1.,-1.)),b=pick(vec2(1.,-1.)),c=pick(vec2(-1.,1.)),d=pick(vec2(1.,1.));
 float wa=1./(1.+lum(a)),wb=1./(1.+lum(b)),wc=1./(1.+lum(c)),wd=1./(1.+lum(d));
 vec3 s=(a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd); float k=clamp((lum(s)-uCut.x)/uCut.y,0.,1.); k=k*k*(3.-2.*k);
 gl_FragColor=vec4(s*k,1.); }`;
const DOWN = /* glsl */`uniform sampler2D tSrc; uniform vec2 uPx;
void main(){ vec3 s=texture2D(tSrc,vUv).rgb*4.; s+=texture2D(tSrc,vUv+uPx*vec2(-1.,-1.)).rgb; s+=texture2D(tSrc,vUv+uPx*vec2(1.,-1.)).rgb; s+=texture2D(tSrc,vUv+uPx*vec2(-1.,1.)).rgb; s+=texture2D(tSrc,vUv+uPx*vec2(1.,1.)).rgb;
 gl_FragColor=vec4(s*.125,1.); }`;
const UP = /* glsl */`uniform sampler2D tSrc; uniform vec2 uPx;
void main(){ vec2 h=uPx; vec3 s=texture2D(tSrc,vUv+vec2(-h.x*2.,0.)).rgb+texture2D(tSrc,vUv+vec2(h.x*2.,0.)).rgb+texture2D(tSrc,vUv+vec2(0.,-h.y*2.)).rgb+texture2D(tSrc,vUv+vec2(0.,h.y*2.)).rgb;
 s+=(texture2D(tSrc,vUv+vec2(-h.x,h.y)).rgb+texture2D(tSrc,vUv+vec2(h.x,h.y)).rgb+texture2D(tSrc,vUv+vec2(-h.x,-h.y)).rgb+texture2D(tSrc,vUv+vec2(h.x,-h.y)).rgb)*2.;
 gl_FragColor=vec4(s/12.,1.); }`;
/* 구석 그늘 — 깊이만 보고 가까운 것(90m 안)의 틈 · 맞닿은 자리를 어둡게. 반 크기로 그리고 화면으로 옮길 때 부드럽게 편다 */
const AO = /* glsl */`uniform sampler2D tDepth; uniform mat4 uInvP; uniform mat4 uP;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 posAt(vec2 uv){ float z=texture2D(tDepth,uv).x; vec4 q=uInvP*vec4(uv*2.-1.,z*2.-1.,1.); return q.xyz/q.w; }
void main(){ float z=texture2D(tDepth,vUv).x; if(z>=.9999995){ gl_FragColor=vec4(1.); return; }
 vec3 p=posAt(vUv); float far=-p.z; if(far>90.){ gl_FragColor=vec4(1.); return; }
 vec3 n=normalize(cross(dFdx(p),dFdy(p))); float rad=mix(.35,1.1,clamp(far/40.,0.,1.)); float ang=hash(gl_FragCoord.xy)*6.2832; float occ=0.;
 for(int i=0;i<8;i++){ float fi=float(i)+.5; float r=sqrt(fi/8.)*rad; float a=ang+fi*2.399963; vec4 c=uP*vec4(p+vec3(cos(a),sin(a),0.)*r,1.); vec3 v=posAt(c.xy/c.w*.5+.5)-p; float d=length(v);
  occ+=max(dot(n,v)/max(d,1e-4)-.15,0.)*step(d,rad*1.8)/(1.+d*d*2.); }
 float ao=1.-clamp(occ*.3,0.,1.); gl_FragColor=vec4(mix(ao,1.,smoothstep(60.,90.,far))); }`;
/* 화면으로 — uK: 번짐 세기 · 또렷하게 · 가장자리 · 잔 떨림 / uG: 대비 · 따뜻한 빛과 찬 그늘 / uSun: 보는 쪽에서 본 해 방향 + 공기빛 세기 */
const OUT = /* glsl */`${LUM} uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tDepth; uniform sampler2D tAo; uniform float uAo; uniform vec2 uPx; uniform vec4 uK; uniform vec2 uG; uniform vec4 uSun; uniform vec3 uSunC; uniform mat4 uInvP; uniform vec2 uNF;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c=texture2D(tScene,vUv).rgb;
 vec3 n=texture2D(tScene,vUv+vec2(uPx.x,0.)).rgb+texture2D(tScene,vUv-vec2(uPx.x,0.)).rgb+texture2D(tScene,vUv+vec2(0.,uPx.y)).rgb+texture2D(tScene,vUv-vec2(0.,uPx.y)).rgb;
 float lim=lum(c)*.3+.015; c=max(c+clamp((c-n*.25)*uK.y,-lim,lim),0.);
 float z=texture2D(tDepth,vUv).x;
 if(uAo>0.){ float ao=(texture2D(tAo,vUv+uPx*vec2(1.,1.)).r+texture2D(tAo,vUv+uPx*vec2(-1.,1.)).r+texture2D(tAo,vUv+uPx*vec2(1.,-1.)).r+texture2D(tAo,vUv+uPx*vec2(-1.,-1.)).r)*.25; c*=mix(1.,ao,uAo*(1.-smoothstep(.6,1.6,lum(c)))); }
 if(uSun.w>0.){ vec4 q=uInvP*vec4(vUv*2.-1.,1.,1.); vec3 ray=normalize(q.xyz/q.w); float ndc=z*2.-1.; float dist=2.*uNF.x*uNF.y/(uNF.y+uNF.x-ndc*(uNF.y-uNF.x));
  float air=z>=.9999995?.3:1.-exp(-dist*.0017); float f=max(dot(ray,uSun.xyz),0.); c+=uSunC*(pow(f,5.)*.5+pow(f,40.)*.8)*air*uSun.w; }
 c+=texture2D(tBloom,vUv).rgb*uK.x;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 vec3 o=clamp(gl_FragColor.rgb,0.,1.); float l=lum(o);
 { float sa=max(o.r,max(o.g,o.b))-min(o.r,min(o.g,o.b)); o=clamp(mix(vec3(l),o,1.+.3*(1.-sa)),0.,1.); } /* dull colours get lifted, vivid ones stay */ o=mix(o,o*o*(3.-2.*o),uG.x); o+=(vec3(.02,.007,-.022)*smoothstep(.45,1.,l)+vec3(-.014,0.,.022)*(1.-smoothstep(0.,.5,l)))*uG.y;
 vec2 v=vUv-.5; o*=1.-dot(v,v)*uK.z; o+=(hash(gl_FragCoord.xy)-.5)*uK.w;
 gl_FragColor=vec4(clamp(o,0.,1.),1.); gl_FragDepth=z; }`;

export type PostLook = { sun: T.Vector3; color: T.Color; /** 해 쪽 공기빛 세기(0 이면 끈다 — 화면을 둘로 나눈 동안) */ glow: number };

export class Post {
  /** 장면을 그릴 그림판 — 밝기 그대로(16비트) · 깊이 함께 */
  readonly target: T.WebGLRenderTarget;
  private baker: Baker; private mips: T.WebGLRenderTarget[] = []; private w = 0; private h = 0;
  private pre = pass(PRE, { tSrc: { value: null }, uPx: { value: new T.Vector2() }, uCut: { value: new T.Vector2(0.92, 0.75) } });
  private down = pass(DOWN, { tSrc: { value: null }, uPx: { value: new T.Vector2() } });
  private up = pass(UP, { tSrc: { value: null }, uPx: { value: new T.Vector2() } }, { blending: T.AdditiveBlending });
  private out = pass(OUT, { tScene: { value: null }, tBloom: { value: null }, tDepth: { value: null }, tAo: { value: null }, uAo: { value: 0 }, uPx: { value: new T.Vector2() }, uK: { value: new T.Vector4(0.055, 0.45, 0.32, 1 / 255) }, uG: { value: new T.Vector2(0.09, 1) }, uSun: { value: new T.Vector4() }, uSunC: { value: new T.Color() }, uInvP: { value: new T.Matrix4() }, uNF: { value: new T.Vector2(0.1, 1000) } }, { toneMapped: true, depthTest: true, depthFunc: T.AlwaysDepth, depthWrite: true });
  private ao = pass(AO, { tDepth: { value: null }, uInvP: { value: new T.Matrix4() }, uP: { value: new T.Matrix4() } }); private aoPad = new T.WebGLRenderTarget(2, 2, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  private v = new T.Vector3();

  /** 16비트 그림판에 그릴 수 있는 기기인가 */
  static can(r: T.WebGLRenderer) { return r.capabilities.isWebGL2 && (r.extensions.has("EXT_color_buffer_float") || r.extensions.has("EXT_color_buffer_half_float")); }

  /** 이 기기에서 실제로 그려지는 그림판으로 만든다 — 여러 점 부드럽게(4) → 없이 → 그래도 안 되면 null(예전처럼 화면에 바로 그린다).
   *  16비트 그림판을 쓸 수 있다고 답해도 여러 점 · 깊이 그림과 묶으면 안 되는 기기가 있다 — 검은 화면 대신 물러선다 */
  static make(baker: Baker): Post | null {
    const r = baker.renderer; if (!Post.can(r)) return null; const gl = r.getContext();
    for (const samples of [4, 0]) { const p = new Post(baker, samples); p.size(8, 8); const was = r.getRenderTarget(); r.setRenderTarget(p.target); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; r.setRenderTarget(was); if (ok) return p; p.dispose(); }
    return null;
  }
  constructor(baker: Baker, samples: number) {
    this.baker = baker;
    this.target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    for (let i = 0; i < MIPS; i++) this.mips.push(new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }));
  }
  /** 그리는 칸 크기(픽셀)에 맞춘다 */
  size(w: number, h: number) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.target.setSize(w, h);
    this.aoPad.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); let mw = w, mh = h; for (const m of this.mips) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); m.setSize(mw, mh); }
  }
  /** 그림판 전체를 다시 쓴다(둘로 나눠 그린 뒤) */
  whole() { const t = this.target; t.viewport.set(0, 0, this.w, this.h); t.scissor.set(0, 0, this.w, this.h); t.scissorTest = false; }
  /** 그림판의 한 칸만 — 화면을 둘로 나눌 때(값은 픽셀) */
  part(x: number, y: number, w: number, h: number) { const t = this.target; t.viewport.set(x, y, w, h); t.scissor.set(x, y, w, h); t.scissorTest = true; }
  /** 그림판 → 화면. lean 이면 번짐을 한 단 덜 내고 구석 그늘을 뺀다(느린 기기). 화면을 둘로 나눈 동안(glow 0)도 그늘은 뺀다 — 카메라가 둘이다 */
  finish(cam: T.PerspectiveCamera, look: PostLook, lean: boolean) {
    const b = this.baker, src = this.target.texture, n = lean ? MIPS - 2 : MIPS, m = this.mips;
    this.pre.uniforms.tSrc.value = src; this.pre.uniforms.uPx.value.set(1 / this.w, 1 / this.h); b.draw(m[0], this.pre);
    for (let i = 1; i < n; i++) { this.down.uniforms.tSrc.value = m[i - 1].texture; this.down.uniforms.uPx.value.set(1 / m[i - 1].width, 1 / m[i - 1].height); b.draw(m[i], this.down); }
    for (let i = n - 1; i > 0; i--) { this.up.uniforms.tSrc.value = m[i].texture; this.up.uniforms.uPx.value.set(0.5 / m[i].width, 0.5 / m[i].height); b.draw(m[i - 1], this.up); }
    const shade = !lean && look.glow > 0; if (shade) { const a = this.ao.uniforms; a.tDepth.value = this.target.depthTexture; a.uInvP.value.copy(cam.projectionMatrixInverse); a.uP.value.copy(cam.projectionMatrix); b.draw(this.aoPad, this.ao); }
    const u = this.out.uniforms; u.tAo.value = this.aoPad.texture; u.uAo.value = shade ? 0.75 : 0; u.tScene.value = src; u.tBloom.value = m[0].texture; u.tDepth.value = this.target.depthTexture; u.uPx.value.set(1 / this.w, 1 / this.h); u.uInvP.value.copy(cam.projectionMatrixInverse); u.uNF.value.set(cam.near, cam.far);
    this.v.copy(look.sun).transformDirection(cam.matrixWorldInverse); u.uSun.value.set(this.v.x, this.v.y, this.v.z, look.glow); u.uSunC.value.copy(look.color);
    b.draw(null, this.out);
  }
  dispose() { this.target.depthTexture?.dispose(); this.target.dispose(); for (const m of this.mips) m.dispose(); this.ao.dispose(); this.aoPad.dispose(); this.pre.dispose(); this.down.dispose(); this.up.dispose(); this.out.dispose(); }
}
