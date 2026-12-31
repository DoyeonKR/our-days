/* 물보라 · 항적 · 갈매기 · 비 — 전부 한 장면에 몇 번의 그리기로 끝나는 것들 */
import * as T from "three";
import { cordView } from "./cord.ts";
import { untoned } from "./post.ts";
import { dress } from "./matter.ts";
import { Kit, solid } from "./kit.ts";
import { glslRate } from "./sealoop.ts";

const N = 1600;
/* 물보라의 큰 알갱이(2026-12-30, README 10.131) — 거품 그림을 문턱으로 잘라 가장자리가 단단한 흰 덩어리(팝콘)로 보였다. 한 장 안에 옅은 물안개 + 위로 길쭉한 물방울 수십 개를 그린다(drops — 칸마다 하나, 이웃을 안 봐서 싸다) */
/** 알갱이 한 통 — 물보라(0) · 연기(1) · 반짝임(2) */
export class Spray {
  points: T.Points; private p = new Float32Array(N * 3); private v = new Float32Array(N * 3); private d = new Float32Array(N * 4); private c = new Float32Array(N * 3); private life = new Float32Array(N); private max = new Float32Array(N).fill(1); private grav = new Float32Array(N); private den = new Float32Array(N).fill(0.45); private i = 0; private geo = new T.BufferGeometry(); uniforms = { uPx: { value: 800 }, uTint: { value: new T.Color(1, 1, 1) }, uFoam: { value: null as T.Texture | null } };
  constructor(foam: T.Texture) { this.uniforms.uFoam.value = foam;
    this.geo.setAttribute("position", new T.BufferAttribute(this.p, 3)); this.geo.setAttribute("aD", new T.BufferAttribute(this.d, 4)); this.geo.setAttribute("aC", new T.BufferAttribute(this.c, 3));
    this.points = new T.Points(this.geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uniforms, vertexShader: `attribute vec4 aD; attribute vec3 aC; varying vec4 vD; varying vec3 vC; varying vec2 vH; uniform float uPx; void main(){ vD=aD; vC=aC; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=aD.y<=0.?0.:clamp(aD.x*uPx/-q.z,1.6,aD.z>1.5?120.:aD.z>.5?190.:150.); vH=vec2(position.y,gl_PointSize*-q.z/uPx); if(aD.z<-.5&&aD.y>0.){ vec2 v=(modelViewMatrix*vec4(aC,0.)).xy; float l=length(v),k=min(l*.05,.34); gl_PointSize=clamp((aD.x+k)*uPx/-q.z,2.,150.); vC=vec3(v/max(l,.001)*vec2(1.,-1.),k/(aD.x+k)); } }`, fragmentShader: `varying vec4 vD; varying vec3 vC; varying vec2 vH; uniform vec3 uTint; uniform sampler2D uFoam;
 float drops(vec2 g,float keep){ vec2 id=floor(g),f=fract(g)-.5; vec3 h=fract(id.xyx*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); h=fract((h.xxy+h.yzz)*h.zyx); float rad=mix(.1,.42,h.z*h.z); return step(h.y,keep*1.25)*smoothstep(1.,.5,length(f-(h.xy-.5)*(1.-2.*rad))/rad); }
 void main(){ vec2 u=gl_PointCoord-.5; float r=length(u)*2.; float a; vec3 c=vC;
 if(vD.z<-.5){ vec2 w=u*2.; float al=dot(w,vC.xy),ac=dot(w,vec2(-vC.y,vC.x)),th=max(1.-vC.z,.05)*mix(.35,1.,clamp(al*.5+.5,0.,1.)); a=smoothstep(1.,.35,length(vec2(max(0.,abs(al)-vC.z),ac))/th)*vD.y*.8; c=uTint*mix(vec3(.80,.92,.97),vec3(1.15),clamp(al*.5+.5,0.,1.)); }
 else if(vD.z>1.5){ float fx=max(0.,1.-abs(u.x)*22.),fy=max(0.,1.-abs(u.y)*22.),fall=max(0.,1.-r); float s=(fx*fx+fy*fy)*fall*fall; float core=smoothstep(.22,0.,r),halo=fall*fall*.22; a=clamp(s+core+halo*1.4,0.,1.)*vD.y; c*=1.6+core*.8; }
 else if(vD.x<.11){ a=smoothstep(1.,.5,r)*vD.y*.85; c*=uTint*(1.15-u.y*.7); }
 else if(vD.z<.5){ float q=vD.w*40.,an=(vD.w-.5)*1.5,cs=cos(an),sn=sin(an),fall=1.-r; vec2 w=mat2(cs,sn,-sn,cs)*u; vec4 t=texture2D(uFoam,w*.42+vec2(q*.37,q*.71)); float mist=fall*smoothstep(.12,.7,t.g*.6+t.r*.4)*.5*vD.y,dr=drops(w*vec2(8.,4.6)+q,fall)*.95; dr=max(dr,drops(w*vec2(15.,9.)+q*1.7,fall*.9)*.8); a=max(mist,dr*min(1.,vD.y*1.7))*smoothstep(-.1,.1+.45*vH.y,vH.x-u.y*vH.y+(t.g-.5)*.4*vH.y); c*=uTint*mix(vec3(.80,.92,.96),vec3(1.12),max(dr,.35-u.y*.7)); }
 else { float q=vD.w*40.; float cs=cos(q),sn=sin(q); vec2 w=mat2(cs,sn,-sn,cs)*u; vec4 t=texture2D(uFoam,w*.16+vec2(q*.37,q*.71)),t2=texture2D(uFoam,w*.5+q); float n=t.g*.55+t2.b*.3+t.r*.25; a=smoothstep(1.,.15,r)*smoothstep(.95-.75*vD.y,1.35-.75*vD.y,n+(1.-r)*.55)*(vD.z>.5?.5+.45*smoothstep(.45,.95,vD.y):.42)*min(1.,vD.y*1.6)*smoothstep(-.1,.1+.45*vH.y,vH.x-u.y*vH.y+(n-.5)*.4*vH.y); c*=uTint*(.86-u.y*.42+(n-.5)*.3); }
 if(a<.01)discard; gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>

}` })); this.points.frustumCulled = false; this.points.renderOrder = 20;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, kind: 0 | 1 | 2 = 0, color = 0xffffff, /** 연기(kind 1)의 짙기 — 0.45 가 여느 연기, 1 이 가장 짙다 */ dense = 0.45) { const i = this.i = (this.i + 1) % N, j = i * 3, q = i * 4; this.den[i] = dense; /* 알갱이마다 배열을 만들지 않고 바로 쓴다(2026-12-21) */ this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.d[q] = size; this.d[q + 1] = 1; this.d[q + 2] = kind; this.d[q + 3] = Math.random(); C.setHex(color).toArray(this.c, i * 3); this.life[i] = this.max[i] = life; this.grav[i] = kind === 0 ? 9 : kind === 1 ? -0.4 : 0.6; }
  /** 물보라 한 움큼 — 뿌연 물안개 하나에 낱알 물방울이 따라 튄다 */
  splash(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) { this.emit(x, y, z, vx, vy, vz, size, life); for (let i = 0; i < 2; i++) this.emit(x, y, z, vx * (0.8 + Math.random() * 0.7), vy * (1 + Math.random() * 0.7) + 0.5, vz * (0.8 + Math.random() * 0.7), 0.025 + Math.random() * 0.045, life * 1.3); }
  burst(x: number, y: number, z: number, n: number, power: number, size = 0.5, color = 0xffffff) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = power * (0.35 + Math.random() * 0.75); this.emit(x + Math.cos(a) * 0.25, y, z + Math.sin(a) * 0.25, Math.cos(a) * s * 0.55, s * (0.75 + Math.random() * 0.6), Math.sin(a) * s * 0.55, i % 3 ? 0.03 + Math.random() * 0.06 : size * (0.5 + Math.random()), 0.45 + Math.random() * 0.6, 0, color); } }
  /** 꼬리가 물을 친 자리(2026-12-30) — 덩어리 대신 물줄기 몇 가닥이 부채꼴로 솟는다. 한 가닥은 같은 쪽으로 빠르기만 다른 물방울이라 실처럼 이어져 보이고, 사이가 비어 물고기를 안 가린다. (dx, dz) 는 물이 날아갈 쪽, L 은 몸길이, k 는 세기 0 ~ 1 */
  thrash(x: number, y: number, z: number, dx: number, dz: number, L: number, k: number) {
    const n = 3 + Math.round(k * 5), a0 = Math.atan2(dz, dx), big = 1 + L * 0.3;
    for (let s = 0; s < n; s++) { const a = a0 + (Math.random() - 0.5) * 2.5, sp = (1 + L * 0.8) * (0.5 + Math.random() * 0.8) * (0.5 + k * 0.5), up = (1.9 + L * 0.95) * (0.6 + Math.random() * 0.6) * (0.5 + k * 0.5), ca = Math.cos(a), sa = Math.sin(a);
      for (let i = 1; i <= 7; i++) { const u = i / 7; this.emit(x + ca * u * 0.12, y, z + sa * u * 0.12, ca * sp * (0.4 + u * 0.8) + (Math.random() - 0.5) * 0.25, up * (0.42 + u * 0.68), sa * sp * (0.4 + u * 0.8) + (Math.random() - 0.5) * 0.25, Math.min(0.098, (0.04 + Math.random() * 0.03) * big * (1.2 - u * 0.5)), 0.6 + u * 0.4); } }
    if (k > 0.5) for (let i = 0; i < 2; i++) this.emit(x, y, z, dx * 0.6, 0.8 + Math.random() * 0.5, dz * 0.6, 0.2 + L * 0.06, 0.32);
  }
  /** 선체끼리 박은 물(2026-12-30, README 10.135) — 이음매 (ax, az) 를 따라 부채처럼 솟는 물줄기와 그 밑을 채우는 흰 물살. w 이음매의 반 폭(m) · h 솟는 높이(m) · n 줄기 수. 바깥 줄기일수록 옆으로 눕는다 — 큰 배에서도 뱃전 양옆으로 삐져나와 보인다 */
  crown(x: number, z: number, ax: number, az: number, w: number, h: number, n: number) {
    const v0 = Math.sqrt(18 * h), big = Math.min(1, h / 12);
    for (let s = 0; s < n; s++) { const u = ((s + Math.random()) / n) * 2 - 1, e = Math.abs(u), px = x + ax * u * w, pz = z + az * u * w, up = v0 * (0.5 + Math.random() * 0.5) * (1 - 0.3 * e), out = v0 * u * (0.25 + 0.4 * Math.random()), cr = (Math.random() - 0.5) * v0 * 0.3;
      for (let i = 1; i <= 6; i++) { const q = i / 6, r = 0.45 + q * 0.6; this.emit(px, 0.15 + q * 0.3, pz, (ax * out - az * cr) * r + (Math.random() - 0.5) * 0.5, up * r, (az * out + ax * cr) * r + (Math.random() - 0.5) * 0.5, big > 0.6 && i % 2 ? 0.5 + big * (0.4 + Math.random() * 0.5) : (0.05 + Math.random() * 0.045) * (1.12 - q * 0.3), 0.6 + q * 0.45 + big * 0.7); }
      if (s % 3 !== 2) { this.emit(px, 0.2, pz, (ax * out - az * cr) * 0.55, up * (0.3 + Math.random() * 0.3), (az * out + ax * cr) * 0.55, (0.9 + Math.random() * 0.8) * (1 + big * 1.6), 0.6 + Math.random() * 0.4 + big * 0.6, 1, 0xf4f9fc, 0.95); this.grav[this.i] = 6.5; } }
  }
  /** 날아가는 쪽으로 길쭉한 물방울(2026-12-30, README 10.136) — 빛깔 칸(aC)에 빠르기를 담아 셰이더가 그만큼 늘여 그린다. 동그란 점은 구슬처럼 보였다 */
  private streak(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) { this.emit(x, y, z, vx, vy, vz, size, life); const i = this.i, j = i * 3; this.d[i * 4 + 2] = -1; this.c[j] = vx; this.c[j + 1] = vy; this.c[j + 2] = vz; }
  /** 찌 · 물고기가 물을 친 자리(README 10.136) — 왕관처럼 둘레로 벌어지는 얇은 물줄기 + 가운데 솟는 기둥 + 수면에 붙은 낮은 흰 물살. burst 는 큰 알갱이가 낱개로 떠서 민들레 씨앗처럼 보였다. h 솟는 높이(m) · n 줄기 수 */
  pop(x: number, z: number, h: number, n: number, y = 0.04) {
    const v0 = Math.sqrt(18 * h), a0 = Math.random() * 6.283, r0 = 0.08 + h * 0.07, fat = 0.8 + Math.min(1, h * 0.3);
    for (let s = 0; s < n; s++) { const a = a0 + ((s + Math.random() * 0.7) / n) * 6.283, ca = Math.cos(a), sa = Math.sin(a), up = v0 * (0.42 + Math.random() * 0.4), out = v0 * (0.16 + Math.random() * 0.2);
      for (let i = 1; i <= 6; i++) { const q = i / 6, r = 0.3 + q * 0.7; this.streak(x + ca * r0, y, z + sa * r0, ca * out * r + (Math.random() - 0.5) * 0.3, up * r * (0.9 + Math.random() * 0.2), sa * out * r + (Math.random() - 0.5) * 0.3, (0.022 + Math.random() * Math.random() * 0.05) * fat * (1.25 - q * 0.5), 0.35 + q * 0.5 + h * 0.08); } }
    const m = 6 + Math.round(h * 4); for (let i = 1; i <= m; i++) { const q = i / m; this.streak(x, y, z, (Math.random() - 0.5) * 0.7, v0 * (0.3 + q * 0.7), (Math.random() - 0.5) * 0.7, (0.03 + Math.random() * 0.035) * fat * (1.3 - q * 0.6), 0.4 + q * 0.5 + h * 0.08); }
    for (let i = 0; i < 6; i++) { const a = a0 + i * 1.047, o = 0.6 + h * 0.4; this.emit(x + Math.cos(a) * r0, y, z + Math.sin(a) * r0, Math.cos(a) * o, 0.4 + h * 0.25, Math.sin(a) * o, 0.26 + h * 0.12, 0.3 + h * 0.06, 1, 0xf4f9fc, 0.8); this.grav[this.i] = 5; }
  }
  /** 큰 몸이 물을 뚫거나 떨어진 자리(2026-12-31, README 10.149) — 몸 둘레(진행 쪽으로 긴 타원)를 따라 실처럼 이어진 물줄기가 벌어지고, 밑동은 낮은 흰 물살이 채운다.
   *  burst 는 지름 2m 짜리 동그란 알갱이 안에 흰 점이 박혀 팝콘 봉지처럼 보였고, 정작 몸을 가렸다. (dx, dz) 진행 쪽(길이 1) · L 몸길이(m) · k 세기(나올 때 0.7 · 떨어질 때 1) */
  breach(x: number, z: number, dx: number, dz: number, L: number, k: number, y = 0.05) {
    const h = Math.min(7, 0.8 + L * 0.42) * k, v0 = Math.sqrt(18 * h), n = Math.round(Math.min(36, 13 + L * 1.8) * Math.min(1.1, 0.7 + k * 0.3)), a = L * 0.3, b = L * 0.1 + 0.15, fat = 1 + Math.min(0.7, L * 0.09), long = 0.35 + h * 0.07;
    for (let s = 0; s < n; s++) { const cw = ((s + Math.random() * 0.8) / n) * 2 - 1, sw = (s % 2 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - cw * cw)), /* 몸 길이를 따라 고르게, 양옆 번갈아 — 각도로 고르게 나누면 긴 타원의 양 끝에 몰렸다 */ px = x + dx * cw * a - dz * sw * b, pz = z + dz * cw * a + dx * sw * b, ox = dx * cw * 0.7 - dz * sw, oz = dz * cw * 0.7 + dx * sw, tall = Math.random(), up = v0 * (0.34 + tall * tall * 0.62), out = v0 * (0.14 + Math.random() * 0.26);
      for (let i = 1; i <= 7; i++) { const q = i / 7, r = 0.28 + q * 0.72; this.streak(px, y, pz, ox * out * r + (Math.random() - 0.5) * 0.45, up * r * (0.9 + Math.random() * 0.2), oz * out * r + (Math.random() - 0.5) * 0.45, (0.026 + Math.random() * Math.random() * 0.07) * fat * (1.3 - q * 0.55), long + q * 0.55); } }
    const m = 8 + Math.round(L); for (let i = 0; i < m; i++) { const cw = ((i + Math.random() * 0.6) / m) * 2 - 1, sw = (i % 2 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - cw * cw)), o = 0.7 + h * 0.35; this.emit(x + dx * cw * a - dz * sw * b, y, z + dz * cw * a + dx * sw * b, (dx * cw - dz * sw) * o, 0.7 + (i % 3 ? h * 0.4 : v0 * 0.6) * Math.random(), (dz * cw + dx * sw) * o, 0.4 + L * 0.075, 0.45 + h * 0.07, 1, 0xf4f9fc, i % 3 ? 0.85 : 0.55); this.grav[this.i] = 5.5; }
  }
  /** 물 밖에 나온 몸에서 흘러 떨어지는 물 — 굵기 · 간격이 제각각인 방울 한두 개(똑같은 간격으로 셋을 이으면 점선으로 보였다) */
  drip(x: number, y: number, z: number, size = 0.03) { const n = Math.random() < 0.35 ? 2 : 1; for (let i = 0; i < n; i++) this.streak(x + (Math.random() - 0.5) * 0.16, y - Math.random() * 0.3, z + (Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.8, -0.3 - Math.random() * 1.6, (Math.random() - 0.5) * 0.8, size * (0.35 + Math.random() * 0.8), 0.9); }
  /** 고래가 뿜는 숨 — 한 번에 안개 한 줌(위로 갈수록 퍼진다)과 그 안을 솟는 물방울 하나 */
  spout(x: number, y: number, z: number) { const a = Math.random() * 6.283, o = Math.random() * 0.9, up = 6 + Math.random() * 5; this.emit(x, y, z, Math.cos(a) * o, up, Math.sin(a) * o, 0.55 + Math.random() * 0.5, 1.1 + Math.random() * 0.5, 1, 0xf6fafc, 0.5); this.grav[this.i] = 5; this.streak(x, y, z, Math.cos(a) * o * 1.5, up * (0.8 + Math.random() * 0.5), Math.sin(a) * o * 1.5, 0.03 + Math.random() * 0.035, 1.5); }
  /** 등이 물을 가르는 자리의 낮은 흰 물살 한 줌 */
  wash(x: number, z: number, size = 0.7) { const a = Math.random() * 6.283; this.emit(x, 0.1, z, Math.cos(a) * 1.4, 0.7 + Math.random() * 0.9, Math.sin(a) * 1.4, size * (0.6 + Math.random() * 0.6), 0.6 + Math.random() * 0.3, 1, 0xf4f9fc, 0.8); this.grav[this.i] = 5; }
  sparkle(x: number, y: number, z: number, n: number, color = 0xffe07a, spread = 1.6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = spread * (0.4 + Math.random()); this.emit(x, y, z, Math.cos(a) * s, (Math.random() - 0.2) * spread * 1.5, Math.sin(a) * s, 0.5 + Math.random() * 0.5, 0.6 + Math.random() * 0.5, 2, color); } }
  /** 연기 뭉치(2026-12-23) — 가라앉지 않고 천천히 퍼지며 떠오른다. 포연 · 맞은 자리의 검은 연기 · 다친 배 */
  puff(x: number, y: number, z: number, n: number, spread: number, size: number, life: number, color = 0x6a6a70, up = 0.8, dense = 0.45) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = spread * (0.3 + Math.random() * 0.9); this.emit(x + Math.cos(a) * 0.2, y + Math.random() * 0.3, z + Math.sin(a) * 0.2, Math.cos(a) * s, up * (0.5 + Math.random()), Math.sin(a) * s, size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.6), 1, color, dense); } }
  /** 한쪽으로 뿜기 — (dx, dy, dz) 쪽으로 cone 만큼 퍼지며. 포구 불꽃(kind 2) · 포연(kind 1) */
  jet(x: number, y: number, z: number, dx: number, dy: number, dz: number, n: number, speed: number, cone: number, size: number, life: number, kind: 0 | 1 | 2, color: number, dense = 0.45) { for (let i = 0; i < n; i++) { const s = speed * (0.35 + Math.random() * 0.9); this.emit(x, y, z, (dx + (Math.random() - 0.5) * cone) * s, (dy + (Math.random() - 0.5) * cone) * s, (dz + (Math.random() - 0.5) * cone) * s, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.8), kind, color, dense); } }
  /** 물기둥 — 빗나간 포탄이 떨어진 자리. h 미터쯤 솟았다 무너진다(가운데는 높이, 가장자리는 낮고 넓게) */
  column(x: number, z: number, h: number, n: number) { const v0 = Math.sqrt(18 * h); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(), mist = i % 4 === 0; this.emit(x + Math.cos(a) * 0.5 * r, 0.1, z + Math.sin(a) * 0.5 * r, Math.cos(a) * (0.3 + r * 1.9), v0 * (1 - r * 0.6) * (0.55 + Math.random() * 0.5), Math.sin(a) * (0.3 + r * 1.9), mist ? 0.7 + Math.random() * 1 : 0.04 + Math.random() * 0.07, 0.9 + Math.random() * 0.8); } }
  update(dt: number) { for (let i = 0; i < N; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const j = i * 3, k = Math.max(0, this.life[i] / this.max[i]), kind = this.d[i * 4 + 2]; this.v[j + 1] -= this.grav[i] * dt; const drag = kind === 1 ? 0.7 : 1.1; this.v[j] *= 1 - drag * dt; this.v[j + 2] *= 1 - drag * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.d[i * 4] += dt * (kind === 1 ? 0.8 : kind === 0 ? (this.d[i * 4] < 0.1 ? 0 : 0.9) : kind < 0 ? 0 : -0.2); this.d[i * 4 + 1] = this.life[i] <= 0 || (kind === 0 && this.p[j + 1] < -0.9) || (kind < 0 && this.p[j + 1] < -0.12) ? 0 : kind === 1 ? k * this.den[i] : Math.min(1, k * 2.2) * (kind === 0 ? 0.8 : 1); if (this.d[i * 4 + 1] === 0) this.life[i] = 0; if (kind < 0) { this.c[j] = this.v[j]; this.c[j + 1] = this.v[j + 1]; this.c[j + 2] = this.v[j + 2]; } } for (const a of ["position", "aD", "aC"]) this.geo.attributes[a].needsUpdate = true; }
  dispose() { this.geo.dispose(); (this.points.material as T.Material).dispose(); }
}
const C = new T.Color();
/** 물결 자국 한 줄의 네 점(가로 자리) — 프레임마다 배열을 새로 만들지 않게(2026-12-18 리뷰) */
const WAKE_U = [-1, -0.42, 0.42, 1] as const;
/** 항적 — 꽁무니 자리를 이어 붙인 띠. 오래될수록 넓고 옅다 */
export class Wake {
  mesh: T.Mesh; private n: number; private pts: { x: number; z: number; nx: number; nz: number; w: number; age: number; a: number }[] = []; private geo = new T.BufferGeometry(); private pos: Float32Array; private att: Float32Array; uniforms: { uTint: { value: T.Color }; uRipple: { value: T.Texture }; uNet: { value: T.Texture }; uTime: { value: number }; uGlow: { value: number } }; private last = { x: 1e9, z: 1e9 };
  /** 지금 꽁무니 자리(띠의 첫 줄) — 매 프레임 새 객체 · 배열을 만들지 않게 하나를 고쳐 쓴다(2026-12-21) */ private head = { x: 0, z: 0, nx: 0, nz: 0, w: 0, age: 0, a: 0 };
  constructor(ripple: T.Texture, lace: T.Texture, n = 90) { this.n = n; this.pos = new Float32Array(n * 4 * 3); this.att = new Float32Array(n * 4 * 3); const idx: number[] = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } this.geo.setAttribute("position", new T.BufferAttribute(this.pos, 3)); this.geo.setAttribute("aA", new T.BufferAttribute(this.att, 3)); this.geo.setIndex(idx); this.uniforms = { uTint: { value: new T.Color(1, 1, 1) }, uRipple: { value: ripple }, uNet: { value: lace }, uTime: { value: 0 }, uGlow: { value: 0 } };
    this.mesh = new T.Mesh(this.geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.uniforms, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: `attribute vec3 aA; varying vec3 vA; varying vec2 vP; void main(){ vA=aA; vP=position.xz; vec4 q=modelViewMatrix*vec4(position,1.); q.xyz*=1.-.45/max(1.,length(q.xyz)); gl_Position=projectionMatrix*q; }`, fragmentShader: `varying vec3 vA; varying vec2 vP; uniform vec3 uTint; uniform sampler2D uRipple,uNet; uniform float uTime,uGlow; void main(){ vec4 f1=texture2D(uRipple,vP*.11),f2=texture2D(uRipple,vP*.37+uTime*${glslRate(0.004, 1)}); float x=abs(vA.x)+(f1.g-.5)*.8+(f2.g-.5)*.3,old=vA.z; float net=texture2D(uNet,vP*.27+f1.a*.3+uTime*${glslRate(0.004, 1)}).b;
 float w=smoothstep(.95,.1,x),k=w*pow(1.-old,4.2); float th=mix(1.02,.34,k)-(f1.a-.5)*.3; float fo=clamp(smoothstep(th,th+.4,net)*(.3+.62*k),0.,1.)*vA.y;
 float air=w*w*pow(1.-old,1.7)*(.08+.34*f1.g*f2.g+.14*net)*vA.y; float a=clamp(fo+air*(1.-fo),0.,1.)*smoothstep(1.,.8,abs(vA.x)); if(a<.01)discard; vec3 c=mix(uTint*vec3(.2,.5,.5),uTint*(.82+.25*f2.b),fo/max(a,.01)); gl_FragColor=vec4(mix(c,vec3(.04,.6,.75)*(.3+net),uGlow*.75),a*.92);
#include <tonemapping_fragment>
#include <colorspace_fragment>

}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; }
  /** 순간 이동했을 때 */
  clear() { this.pts = []; this.last.x = this.last.z = 1e9; }
  update(x: number, z: number, heading: number, beam: number, strength: number, dt: number, y: (x: number, z: number) => number) {
    for (const p of this.pts) p.age += dt; const step = Math.max(0.5, beam * 0.3); if (Math.hypot(x - this.last.x, z - this.last.z) > step) { this.last.x = x; this.last.z = z; this.pts.unshift({ x, z, nx: -Math.sin(heading), nz: Math.cos(heading), w: beam * 0.42, age: 0, a: strength }); if (this.pts.length > this.n - 1) this.pts.pop(); }
    const h = this.head, pts = this.pts, len = pts.length + 1; h.x = x; h.z = z; h.nx = -Math.sin(heading); h.nz = Math.cos(heading); h.w = beam * 0.42; h.a = strength; for (let i = 0; i < this.n; i++) { const m = Math.min(i, len - 1), p = m === 0 ? h : pts[m - 1], k = Math.min(1, p.age / 6), w = p.w + p.age * (0.3 + beam * 0.08) * (0.4 + p.a), a = i >= len ? 0 : p.a * (1 - k) ** 1.3; for (let j = 0; j < 4; j++) { const u = WAKE_U[j], q = (i * 4 + j) * 3, px = p.x + p.nx * u * w, pz = p.z + p.nz * u * w; this.pos[q] = px; this.pos[q + 1] = y(px, pz) + 0.05; this.pos[q + 2] = pz; this.att[q] = u; this.att[q + 1] = a; this.att[q + 2] = k; } }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aA.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as T.Material).dispose(); }
}
/** 갈매기 날개의 옆 길이마다: [바깥쪽 z, 앞전 x, 뒷전 x, 높이]. 안쪽은 앞으로 나오고 바깥쪽은 뒤로 젖는다 */
const WING = [[0.035, 0.14, -0.13, 0.015], [0.2, 0.19, -0.115, 0.045], [0.4, 0.195, -0.08, 0.06], [0.58, 0.12, -0.085, 0.052], [0.72, 0.02, -0.13, 0.036], [0.9, -0.19, -0.215, 0.01]] as const;
/** 갈매기 떼 — 날갯짓은 셰이더에서(aW 가 0 몸통 → 2 날개 끝). 2026-12-31 다시 그림: 납작한 삼각형 여섯 장이라 가까이 오면 종이비행기였다 */
export function makeGulls(n: number) {
  const g = new T.BufferGeometry(), P: number[] = [], Cc: number[] = [], W: number[] = []; const tri = (a: readonly number[], b: readonly number[], c: readonly number[], col: number, w: readonly number[]) => { P.push(...a, ...b, ...c); C.setHex(col); for (let i = 0; i < 3; i++) Cc.push(C.r, C.g, C.b); W.push(...w); };
  /* 날개 — 등은 회색 · 배는 흰색 · 끝은 검다. 한 겹은 위를, 한 겹은 아래를 본다 */
  for (const s of [-1, 1]) for (let i = 0; i < WING.length - 1; i++) for (const up of [1, -1]) {
    const [z0, f0, b0, y0] = WING[i], [z1, f1, b1, y1] = WING[i + 1], h = up * 0.006, a = [f0, y0 + h, z0 * s], b = [b0, y0 + h - 0.012, z0 * s], c = [f1, y1 + h, z1 * s], d = [b1, y1 + h - 0.012, z1 * s], w0 = z0 / 0.45, w1 = z1 / 0.45, col = i === 4 ? (up > 0 ? 0x23272d : 0x4a5159) : up > 0 ? (i === 0 ? 0xa9b5c1 : 0x97a4b1) : 0xf3f6f8;
    if (up * s > 0) { tri(a, b, c, col, [w0, w0, w1]); tri(b, d, c, col, [w0, w1, w1]); } else { tri(a, c, b, col, [w0, w1, w0]); tri(b, c, d, col, [w0, w1, w1]); }
  }
  /* 몸통 — 앞(+x)부터 [x, 굵기, 높이]. 머리 · 목 · 가슴 · 배 · 허리 */
  const BODY = [[0.315, 0.012, 0.03], [0.275, 0.043, 0.033], [0.215, 0.05, 0.028], [0.15, 0.052, 0.012], [0.03, 0.078, 0], [-0.1, 0.066, 0.004], [-0.23, 0.028, 0.012]] as const, ringAt = (k: number, q: number) => { const [x, r, y] = BODY[k], a = q / 7 * Math.PI * 2; return [x, y + Math.sin(a) * r, Math.cos(a) * r]; };
  for (let k = 0; k < BODY.length - 1; k++) for (let q = 0; q < 7; q++) { const a = ringAt(k, q), b = ringAt(k, q + 1), c = ringAt(k + 1, q), d = ringAt(k + 1, q + 1), col = k > 2 && q > 0 && q < 3 ? 0xb9c3cc : 0xffffff; tri(a, b, c, col, [0, 0, 0]); tri(b, d, c, col, [0, 0, 0]); }
  for (let q = 0; q < 4; q++) { const a = q / 4 * Math.PI * 2, b = (q + 1) / 4 * Math.PI * 2; tri([0.4, 0.016, 0], [0.305, 0.03 + Math.sin(b) * 0.017, Math.cos(b) * 0.013], [0.305, 0.03 + Math.sin(a) * 0.017, Math.cos(a) * 0.013], 0xe9a92f, [0, 0, 0]); }
  for (const up of [0.004, -0.004]) for (const [z0, z1] of [[-0.09, -0.032], [-0.032, 0.032], [0.032, 0.09]]) { const a = [-0.19, 0.014 + up, z0 * 0.3], b = [-0.19, 0.014 + up, z1 * 0.3], c = [-0.4 + Math.abs(z0) * 0.35, 0.008 + up, z0], d = [-0.4 + Math.abs(z1) * 0.35, 0.008 + up, z1]; if (up > 0) { tri(a, c, b, 0xf7f9fb, [0, 0, 0]); tri(b, c, d, 0xf7f9fb, [0, 0, 0]); } else { tri(a, b, c, 0xe6ebf0, [0, 0, 0]); tri(b, d, c, 0xe6ebf0, [0, 0, 0]); } }
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(Cc, 3)); g.setAttribute("aW", new T.Float32BufferAttribute(W, 1)); g.computeVertexNormals(); const time = { value: 0 }, m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x8899aa, emissiveIntensity: 0.35 }); m.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aW; uniform float uT;").replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat fl=sin(uT*7.+float(gl_InstanceID)*2.1)*smoothstep(-.3,.6,sin(uT*.6+float(gl_InstanceID)*1.3)); transformed.y+=fl*(aW*.16+aW*aW*.07)+aW*.03;"); };
  const mesh = new T.InstancedMesh(g, m, n), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(1.25, 1.25, 1.25); mesh.frustumCulled = false;
  return { mesh, tint(c: T.Color) { m.emissive.copy(c); }, update(t: number, spots: readonly { x: number; y: number; z: number; r: number }[]) { time.value = t; for (let i = 0; i < n; i++) { const c = spots[i % spots.length], r = c.r * (0.5 + (i * 37 % 10) / 14), w = (0.35 + (i * 13 % 7) * 0.03) * (i % 2 ? 1 : -1), a = t * w + i * 2.4; /* 도는 안쪽으로 몸을 기울인다 */ e.set((w > 0 ? 1 : -1) * (0.3 + Math.sin(t * 0.5 + i * 1.7) * 0.14), -a - (w > 0 ? Math.PI / 2 : -Math.PI / 2), 0, "YXZ"); q.setFromEuler(e); M.compose(v.set(c.x + Math.cos(a) * r, c.y + Math.sin(t * 0.7 + i) * 1.4 + (i % 4), c.z + Math.sin(a) * r), q, s); mesh.setMatrixAt(i, M); } mesh.instanceMatrix.needsUpdate = true; }, dispose() { g.dispose(); m.dispose(); mesh.dispose(); } };
}
/** 비 · 눈 — 카메라 둘레에서 되풀이(2026-12-30 다시 그림). 예전엔 기기 1픽셀 선이라 비는 실오라기 몇 가닥, 눈은 거의 안 보였다.
 *  한 알이 카메라를 보는 네모 하나다 — 비는 화면 기준 굵기의 띠, 눈은 가장자리가 부드러운 둥근 송이. 셋 중 하나는 가까운 작은 상자에서 돌아 크고 빠르게 지나가고, 나머지는 멀리서 잘게 내린다(깊이가 보인다).
 *  상자는 카메라 '앞'에 둔다 — 둘레에 두면 열에 아홉이 화면 밖이라 눈 오는 날도 드문드문했다. 그리는 카메라마다 자리를 다시 잡는다(대결은 한 장면을 두 카메라로 그린다). */
export function makeRain(n = 1500) {
  const p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random();
  const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute("aP", new T.InstancedBufferAttribute(p, 3)); g.instanceCount = n;
  const uniforms = { uT: { value: 0 }, uC: { value: new T.Vector3() }, uF: { value: new T.Vector3(0, 0, -1) }, uSnow: { value: 0 }, uA: { value: 0 }, uH: cordView, uCol: { value: new T.Color(0.86, 0.93, 1) } };
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms, vertexShader: `attribute vec3 aP; uniform float uT,uSnow,uH; uniform vec3 uC,uF; varying float vA; varying vec2 vQ;
void main(){ float h=fract(aP.x*71.31+aP.z*33.17), k=step(fract(aP.y*57.7+aP.x*13.3),.34);
 vec3 box=mix(vec3(24.,17.,24.),vec3(10.,8.5,10.),k); float fall=mix(26.,1.9,uSnow)*mix(.8,1.25,h); vec2 w=mix(vec2(7.,2.6),vec2(1.1,.3),uSnow);
 vec3 q=aP*box; q.y-=uT*fall; q.xz+=uT*w; q.x+=uSnow*sin(uT*(.7+h)+aP.z*40.)*.45; q.z+=uSnow*cos(uT*(.6+h*.7)+aP.x*40.)*.35;
 vec3 c=uC+uF*box.x*.47, o=mod(q-c,box)-box*.5, r3=abs(o)/box; q=o+c; float d=distance(q,uC); vec4 a=viewMatrix*vec4(q,1.); vQ=vec2(position.x,position.y);
 float pxm=2.*max(.1,-a.z)/(uH*projectionMatrix[1][1]), fade=smoothstep(.8,mix(3.6,1.8,uSnow),d)*(1.-smoothstep(.4,.495,max(r3.x,max(r3.y,r3.z))));
 if(uSnow>.5){ float r=clamp(mix(.028,.062,h),1.25*pxm,6.5*pxm); a.xy+=vec2(position.x,position.y*2.-1.)*r; vA=fade*mix(.72,1.,h); }
 else { float len=mix(.7,1.7,h)*mix(1.,.62,k); vec4 b=viewMatrix*vec4(q+vec3(-w.x/fall*len,len,-w.y/fall*len),1.); vec3 s=cross(b.xyz-a.xyz,a.xyz); float l=length(s);
  a=mix(a,b,position.y); a.xyz+=(l>1e-6?s/l:vec3(1.,0.,0.))*position.x*min(.02,pxm*mix(.62,1.25,1.-smoothstep(3.,14.,d))); vA=fade*mix(.6,1.,h); }
 gl_Position=a.z>-.2?vec4(0.,0.,2.,1.):projectionMatrix*a; }`, fragmentShader: `varying float vA; varying vec2 vQ; uniform float uA,uSnow; uniform vec3 uCol;
void main(){ float e=uSnow>.5?1.-smoothstep(.42,1.,length(vec2(vQ.x,vQ.y*2.-1.))):(1.-vQ.x*vQ.x)*mix(.7,.05,vQ.y); gl_FragColor=vec4(mix(uCol,vec3(.96,.98,1.),uSnow),e*vA*uA*mix(1.,.95,uSnow));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 22; mesh.visible = false;
  mesh.onBeforeRender = (_r, _s, cam) => { const e = cam.matrixWorld.elements; uniforms.uC.value.set(e[12], e[13], e[14]); uniforms.uF.value.set(-e[8], -e[9], -e[10]).normalize(); g.instanceCount = uniforms.uSnow.value > 0.5 ? n : Math.round(n * 0.6); m.uniformsNeedUpdate = true; };
  return { mesh, uniforms, dispose() { g.dispose(); m.dispose(); } };
}
/** 물길 고리 · 떠다니는 상자의 모양 */
export function makeProps(ringN: number, crateN: number) {
  const ring = new T.TorusGeometry(3.6, 0.2, 10, 40), rm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, toneMapped: false }), rings = untoned(new T.InstancedMesh(ring, rm, ringN)); rings.frustumCulled = false; rings.renderOrder = 12;
  const k = new Kit().slab(1.3, 1.05, 1.05, 0.06, 0xc98d4e); for (const x of [-0.5, 0, 0.5]) k.box(0.12, 1.12, 1.12, 0x8f5f34, { p: [x, 0, 0] }); k.box(0.34, 0.34, 1.16, 0xffd36b).ring(0.95, 0.16, 0xff7a4d, { p: [0, -0.22, 0], r: [Math.PI / 2, 0, 0] }, 20).rod([0.3, 0.5, 0], [0.3, 1.7, 0], 0.03, 0xffffff).box(0.5, 0.3, 0.03, 0xff5f5f, { p: [0.55, 1.52, 0] }); const cm = dress(solid(), "prop"), crates = new T.InstancedMesh(k.build(), cm, crateN); crates.frustumCulled = false;
  return { rings, crates, dispose() { ring.dispose(); rm.dispose(); crates.geometry.dispose(); cm.dispose(); rings.dispose(); crates.dispose(); } };
}
