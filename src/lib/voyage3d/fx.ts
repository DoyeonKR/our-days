/* 물보라 · 항적 · 갈매기 · 비 — 전부 한 장면에 몇 번의 그리기로 끝나는 것들 */
import * as T from "three";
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
    this.points = new T.Points(this.geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.uniforms, vertexShader: `attribute vec4 aD; attribute vec3 aC; varying vec4 vD; varying vec3 vC; varying vec2 vH; uniform float uPx; void main(){ vD=aD; vC=aC; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=aD.y<=0.?0.:clamp(aD.x*uPx/-q.z,1.6,aD.z>1.5?120.:aD.z>.5?190.:150.); vH=vec2(position.y,gl_PointSize*-q.z/uPx); }`, fragmentShader: `varying vec4 vD; varying vec3 vC; varying vec2 vH; uniform vec3 uTint; uniform sampler2D uFoam;
 float drops(vec2 g,float keep){ vec2 id=floor(g),f=fract(g)-.5; vec3 h=fract(id.xyx*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); h=fract((h.xxy+h.yzz)*h.zyx); float rad=mix(.1,.42,h.z*h.z); return step(h.y,keep*1.25)*smoothstep(1.,.5,length(f-(h.xy-.5)*(1.-2.*rad))/rad); }
 void main(){ vec2 u=gl_PointCoord-.5; float r=length(u)*2.; float a; vec3 c=vC;
 if(vD.z>1.5){ float fx=max(0.,1.-abs(u.x)*22.),fy=max(0.,1.-abs(u.y)*22.),fall=max(0.,1.-r); float s=(fx*fx+fy*fy)*fall*fall; float core=smoothstep(.22,0.,r),halo=fall*fall*.22; a=clamp(s+core+halo*1.4,0.,1.)*vD.y; c*=1.6+core*.8; }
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
  sparkle(x: number, y: number, z: number, n: number, color = 0xffe07a, spread = 1.6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = spread * (0.4 + Math.random()); this.emit(x, y, z, Math.cos(a) * s, (Math.random() - 0.2) * spread * 1.5, Math.sin(a) * s, 0.5 + Math.random() * 0.5, 0.6 + Math.random() * 0.5, 2, color); } }
  /** 연기 뭉치(2026-12-23) — 가라앉지 않고 천천히 퍼지며 떠오른다. 포연 · 맞은 자리의 검은 연기 · 다친 배 */
  puff(x: number, y: number, z: number, n: number, spread: number, size: number, life: number, color = 0x6a6a70, up = 0.8, dense = 0.45) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = spread * (0.3 + Math.random() * 0.9); this.emit(x + Math.cos(a) * 0.2, y + Math.random() * 0.3, z + Math.sin(a) * 0.2, Math.cos(a) * s, up * (0.5 + Math.random()), Math.sin(a) * s, size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.6), 1, color, dense); } }
  /** 한쪽으로 뿜기 — (dx, dy, dz) 쪽으로 cone 만큼 퍼지며. 포구 불꽃(kind 2) · 포연(kind 1) */
  jet(x: number, y: number, z: number, dx: number, dy: number, dz: number, n: number, speed: number, cone: number, size: number, life: number, kind: 0 | 1 | 2, color: number, dense = 0.45) { for (let i = 0; i < n; i++) { const s = speed * (0.35 + Math.random() * 0.9); this.emit(x, y, z, (dx + (Math.random() - 0.5) * cone) * s, (dy + (Math.random() - 0.5) * cone) * s, (dz + (Math.random() - 0.5) * cone) * s, size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.8), kind, color, dense); } }
  /** 물기둥 — 빗나간 포탄이 떨어진 자리. h 미터쯤 솟았다 무너진다(가운데는 높이, 가장자리는 낮고 넓게) */
  column(x: number, z: number, h: number, n: number) { const v0 = Math.sqrt(18 * h); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.random(), mist = i % 4 === 0; this.emit(x + Math.cos(a) * 0.5 * r, 0.1, z + Math.sin(a) * 0.5 * r, Math.cos(a) * (0.3 + r * 1.9), v0 * (1 - r * 0.6) * (0.55 + Math.random() * 0.5), Math.sin(a) * (0.3 + r * 1.9), mist ? 0.7 + Math.random() * 1 : 0.04 + Math.random() * 0.07, 0.9 + Math.random() * 0.8); } }
  update(dt: number) { for (let i = 0; i < N; i++) { if (this.life[i] <= 0) continue; this.life[i] -= dt; const j = i * 3, k = Math.max(0, this.life[i] / this.max[i]), kind = this.d[i * 4 + 2]; this.v[j + 1] -= this.grav[i] * dt; const drag = kind === 1 ? 0.7 : 1.1; this.v[j] *= 1 - drag * dt; this.v[j + 2] *= 1 - drag * dt; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.d[i * 4] += dt * (kind === 1 ? 0.8 : kind === 0 ? (this.d[i * 4] < 0.1 ? 0 : 0.9) : -0.2); this.d[i * 4 + 1] = this.life[i] <= 0 || (kind === 0 && this.p[j + 1] < -0.9) ? 0 : kind === 1 ? k * this.den[i] : Math.min(1, k * 2.2) * (kind === 0 ? 0.8 : 1); if (this.d[i * 4 + 1] === 0) this.life[i] = 0; } for (const a of ["position", "aD", "aC"]) this.geo.attributes[a].needsUpdate = true; }
  dispose() { this.geo.dispose(); (this.points.material as T.Material).dispose(); }
}
const C = new T.Color();
/** 물결 자국 한 줄의 네 점(가로 자리) — 프레임마다 배열을 새로 만들지 않게(2026-12-18 리뷰) */
const WAKE_U = [-1, -0.42, 0.42, 1] as const;
/** 항적 — 꽁무니 자리를 이어 붙인 띠. 오래될수록 넓고 옅다 */
export class Wake {
  mesh: T.Mesh; private n: number; private pts: { x: number; z: number; nx: number; nz: number; w: number; age: number; a: number }[] = []; private geo = new T.BufferGeometry(); private pos: Float32Array; private att: Float32Array; uniforms: { uTint: { value: T.Color }; uRipple: { value: T.Texture }; uTime: { value: number }; uGlow: { value: number } }; private last = { x: 1e9, z: 1e9 };
  /** 지금 꽁무니 자리(띠의 첫 줄) — 매 프레임 새 객체 · 배열을 만들지 않게 하나를 고쳐 쓴다(2026-12-21) */ private head = { x: 0, z: 0, nx: 0, nz: 0, w: 0, age: 0, a: 0 };
  constructor(ripple: T.Texture, n = 90) { this.n = n; this.pos = new Float32Array(n * 4 * 3); this.att = new Float32Array(n * 4 * 3); const idx: number[] = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } this.geo.setAttribute("position", new T.BufferAttribute(this.pos, 3)); this.geo.setAttribute("aA", new T.BufferAttribute(this.att, 3)); this.geo.setIndex(idx); this.uniforms = { uTint: { value: new T.Color(1, 1, 1) }, uRipple: { value: ripple }, uTime: { value: 0 }, uGlow: { value: 0 } };
    this.mesh = new T.Mesh(this.geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.uniforms, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: `attribute vec3 aA; varying vec3 vA; varying vec2 vP; void main(){ vA=aA; vP=position.xz; vec4 q=modelViewMatrix*vec4(position,1.); q.xyz*=1.-.45/max(1.,length(q.xyz)); gl_Position=projectionMatrix*q; }`, fragmentShader: `varying vec3 vA; varying vec2 vP; uniform vec3 uTint; uniform sampler2D uRipple; uniform float uTime,uGlow; void main(){ vec4 f1=texture2D(uRipple,vP*.11),f2=texture2D(uRipple,vP*.37+uTime*${glslRate(0.004, 1)}),f3=texture2D(uRipple,vP*1.21-uTime*${glslRate(0.006, 1)}); float x=abs(vA.x)+(f1.g-.5)*.55,old=vA.z; float net=f2.r*.6+f3.r*.52;
 float w=smoothstep(.95,.1,x),k=w*pow(1.-old,2.7); float th=mix(1.16,.52,k)-(f1.a-.5)*.3; float fo=clamp(smoothstep(th,th+.26,net)*(.3+.65*k),0.,1.)*vA.y;
 float air=w*w*pow(1.-old,1.7)*(.2+.16*f1.g)*vA.y; float a=clamp(fo+air*(1.-fo),0.,1.)*smoothstep(1.,.8,abs(vA.x)); if(a<.01)discard; vec3 c=mix(uTint*vec3(.2,.5,.5),uTint*(.82+.25*f2.b),fo/max(a,.01)); gl_FragColor=vec4(mix(c,vec3(.04,.6,.75)*(.3+net),uGlow*.75),a*.92);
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
/** 갈매기 떼 — 날갯짓은 셰이더에서 */
export function makeGulls(n: number) {
  const g = new T.BufferGeometry(), P: number[] = [], Cc: number[] = [], W: number[] = []; const tri = (a: number[], b: number[], c: number[], col: number, w: number[]) => { P.push(...a, ...b, ...c); C.setHex(col); for (let i = 0; i < 3; i++) Cc.push(C.r, C.g, C.b); W.push(...w); };
  for (const s of [-1, 1]) { tri([0.16, 0, 0.03 * s], [-0.14, 0, 0.03 * s], [0.02, 0.02, 0.42 * s], 0xffffff, [0, 0, 1]); tri([-0.14, 0, 0.03 * s], [-0.1, 0.01, 0.42 * s], [0.02, 0.02, 0.42 * s], 0xe9eef3, [0, 1, 1]); tri([0.02, 0.02, 0.42 * s], [-0.1, 0.01, 0.42 * s], [-0.2, 0, 0.86 * s], 0x8d99a6, [1, 1, 2]); } const b = new T.ConeGeometry(0.07, 0.5, 6).toNonIndexed(); b.rotateZ(-Math.PI / 2); const bp = b.attributes.position; for (let i = 0; i < bp.count; i += 3) tri([bp.getX(i), bp.getY(i), bp.getZ(i)], [bp.getX(i + 1), bp.getY(i + 1), bp.getZ(i + 1)], [bp.getX(i + 2), bp.getY(i + 2), bp.getZ(i + 2)], 0xffffff, [0, 0, 0]);
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(Cc, 3)); g.setAttribute("aW", new T.Float32BufferAttribute(W, 1)); g.computeVertexNormals(); const time = { value: 0 }, m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x8899aa, emissiveIntensity: 0.35 }); m.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aW; uniform float uT;").replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat fl=sin(uT*7.+float(gl_InstanceID)*2.1)*smoothstep(-.3,.6,sin(uT*.6+float(gl_InstanceID)*1.3)); transformed.y+=fl*(aW*.16+aW*aW*.07)+aW*.03;"); };
  const mesh = new T.InstancedMesh(g, m, n), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(1.25, 1.25, 1.25); mesh.frustumCulled = false;
  return { mesh, tint(c: T.Color) { m.emissive.copy(c); }, update(t: number, spots: readonly { x: number; y: number; z: number; r: number }[]) { time.value = t; for (let i = 0; i < n; i++) { const c = spots[i % spots.length], r = c.r * (0.5 + (i * 37 % 10) / 14), w = (0.35 + (i * 13 % 7) * 0.03) * (i % 2 ? 1 : -1), a = t * w + i * 2.4; e.set(0, -a - (w > 0 ? Math.PI / 2 : -Math.PI / 2), 0); q.setFromEuler(e); M.compose(v.set(c.x + Math.cos(a) * r, c.y + Math.sin(t * 0.7 + i) * 1.4 + (i % 4), c.z + Math.sin(a) * r), q, s); mesh.setMatrixAt(i, M); } mesh.instanceMatrix.needsUpdate = true; }, dispose() { g.dispose(); m.dispose(); mesh.dispose(); } };
}
/** 비 · 눈 — 카메라 둘레에서 되풀이 */
export function makeRain(n = 700) {
  const p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 40, y = Math.random() * 24, z = Math.random() * 40; p.set([x, y, z, x, y, z], i * 6); e.set([0, 1], i * 2); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aE", new T.BufferAttribute(e, 1)); const uniforms = { uT: { value: 0 }, uC: { value: new T.Vector3() }, uSnow: { value: 0 }, uA: { value: 0 }, uCol: { value: new T.Color(0.86, 0.93, 1) } };
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: `attribute float aE; uniform float uT,uSnow; uniform vec3 uC; varying float vA;
// rain: slanted by a steady wind, each streak its own length and speed, fading out near the eye and at the edge of the box (it used to be equal white vertical lines)
void main(){ float h=fract(position.x*7.31+position.z*3.17), fall=mix(26.,3.2,uSnow)*mix(.82,1.25,h); vec2 w=mix(vec2(7.,2.6),vec2(.8,0.),uSnow); vec3 q=position; q.y-=uT*fall; q.xz+=uT*w; q.x+=uSnow*sin(uT*1.4+position.z*3.)*.5; q=mod(q-uC,vec3(40.,24.,40.))-vec3(20.,9.,20.)+uC; float len=mix(mix(.55,1.5,h),.09,uSnow); q.y+=aE*len; q.xz-=aE*len*mix(w/fall,vec2(-1.,0.),uSnow); float d=distance(q,uC); vA=(mix(.1,.5,aE)+uSnow*.35)*mix(smoothstep(1.2,5.,d)*(1.-smoothstep(13.,19.5,d)),1.,uSnow)*mix(.55,1.,h); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`, fragmentShader: `varying float vA; uniform float uA,uSnow; uniform vec3 uCol; void main(){ gl_FragColor=vec4(mix(uCol,vec3(.9,.95,1.),uSnow),vA*uA*mix(.62,.75,uSnow));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); const mesh = new T.LineSegments(g, m); mesh.frustumCulled = false; mesh.renderOrder = 22; mesh.visible = false;
  return { mesh, uniforms, dispose() { g.dispose(); m.dispose(); } };
}
/** 물길 고리 · 떠다니는 상자의 모양 */
export function makeProps(ringN: number, crateN: number) {
  const ring = new T.TorusGeometry(3.6, 0.2, 10, 40), rm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, toneMapped: false }), rings = untoned(new T.InstancedMesh(ring, rm, ringN)); rings.frustumCulled = false; rings.renderOrder = 12;
  const k = new Kit().slab(1.3, 1.05, 1.05, 0.06, 0xc98d4e); for (const x of [-0.5, 0, 0.5]) k.box(0.12, 1.12, 1.12, 0x8f5f34, { p: [x, 0, 0] }); k.box(0.34, 0.34, 1.16, 0xffd36b).ring(0.95, 0.16, 0xff7a4d, { p: [0, -0.22, 0], r: [Math.PI / 2, 0, 0] }, 20).rod([0.3, 0.5, 0], [0.3, 1.7, 0], 0.03, 0xffffff).box(0.5, 0.3, 0.03, 0xff5f5f, { p: [0.55, 1.52, 0] }); const cm = dress(solid(), "prop"), crates = new T.InstancedMesh(k.build(), cm, crateN); crates.frustumCulled = false;
  return { rings, crates, dispose() { ring.dispose(); rm.dispose(); crates.geometry.dispose(); cm.dispose(); rings.dispose(); crates.dispose(); } };
}
