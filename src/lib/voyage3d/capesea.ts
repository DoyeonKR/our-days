/* 폴스만의 바다와 하늘(2026-12-31) — 물 위에 눕는 다시마 숲과 탁자산에 걸리는 식탁보 구름.
 * 섬 도형(cape.ts)과 달리 물결 · 시각을 따라 움직여서 장면이 직접 든다. 섬에서 멀면 통째로 끈다. */
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { placeHeight, zoneOf, type Place } from "../voyage.ts";
import { CAPE, capeXZ } from "../capeland.ts";
import { clad, solid } from "./kit.ts";
import { dress } from "./matter.ts";
import { rngOf } from "./foliage.ts";
import { glslRate } from "./sealoop.ts";
import type { Palette } from "./sky.ts";

const NEAR = 330, CLUMPS = 60, FINE = 34;
/** 다시마 한 무더기 — 물 위에 뜬 공기주머니에서 리본 잎이 물살 쪽(+x)으로 눕는다. far = 멀리 있는 무더기(같은 자리 · 같은 흐름에 마디만 성기다, 삼각형 4분의 1쯤) */
export function kelpGeo(far = false): T.BufferGeometry {
  const rnd = rngOf(77), parts: T.BufferGeometry[] = [], paint = (g: T.BufferGeometry, f: (y: number, k: number) => number) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new T.Color(); for (let i = 0; i < p.count; i++) q.setHex(f(p.getY(i), i / p.count)).toArray(c, i * 3); g.setAttribute("color", new T.BufferAttribute(c, 3)); g.deleteAttribute("uv"); return g; };
  // 머리(공기주머니) 여덟이 물살 쪽(+x)으로 잎을 길게 늘어뜨려 서로 겹친다 — 사방으로 펴면 불가사리처럼 보였다(2026-12-31)
  for (let n = 0; n < 8; n++) {
    const x = -1.9 + (n % 4) * 0.95 + rnd() * 0.5, z = (n < 4 ? -0.62 : 0.62) + (rnd() - 0.5) * 1.15, up = 0.05 + rnd() * 0.1;
    parts.push(paint(new T.CylinderGeometry(0.06, 0.04, 2.2, far ? 3 : 5, 1, true).translate(0, -1.1, 0).rotateZ(-0.5).translate(x, up, z), (y) => (y > -0.3 ? 0x75602a : 0x3f3519)));
    parts.push(paint(new T.SphereGeometry(0.1, far ? 4 : 6, far ? 3 : 4).scale(2, 0.85, 0.85).rotateZ(0.2).translate(x + 0.12, up + 0.02, z), (y) => (y > up + 0.04 ? 0x8a733a : 0x54471f)));
    for (let b = 0; b < 9; b++) {
      const L = 1.5 + rnd() * 2.3, w = (0.032 + rnd() * 0.03) * (far ? 1.5 : 1), tone = rnd(), yaw = (b / 8 - 0.5) * 2 + (rnd() - 0.5) * 0.5, ph = rnd() * 6, sway = (0.16 + rnd() * 0.26) * (rnd() < 0.5 ? -1 : 1), S = far ? 3 : 7, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new T.Color(), dark = new T.Color(0x1d1c0a), gold = new T.Color(0x6b5a24);
      for (let i = 0; i <= S; i++) {
        const t = i / S, d = t * L, dir = yaw * (1 - t) ** 1.6, px = x + 0.24 + d * (0.72 + 0.28 * t), pz = z + Math.sin(yaw) * 0.95 * (1 - (1 - t) ** 2.6) * Math.min(1, L / 2.2) + Math.sin(ph + t * 5.4) * sway * t, half = w * Math.min(1, 0.35 + t * 2.4) * (1 - t ** 5) + 0.008, y = up * (1 - t) ** 3 + 0.03 + 0.028 * Math.sin(ph + t * 11) - 0.22 * Math.max(0, t - 0.55 + tone * 0.2);
        for (const s of [-1, 1]) { pos.push(px - Math.sin(dir) * half * s, y + s * 0.018 * Math.sin(ph + t * 17), pz + Math.cos(dir) * half * s); c.copy(gold).lerp(dark, Math.min(1, tone * 0.62 + 0.45 * t + (s > 0 ? 0.22 : 0))); col.push(c.r, c.g, c.b); }
      }
      for (let i = 0; i < S; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      if (far && b % 3 === 1) continue; // 성긴 판은 잎 셋 가운데 하나를 빼고 나머지를 넓힌다
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * 0.4, Math.abs(nn.getY(i)) + 0.4, nn.getZ(i) * 0.4); g.normalizeNormals(); parts.push(g);
    }
  }
  const out = mergeGeometries(parts, false); for (const g of parts) g.dispose(); return clad(out, "leaf");
}
/** 다시마가 뜨는 자리 — 물가에서 배 둘레까지, 물 깊이 2.5~21m. 물개섬 · 배 자리는 비운다 */
export function kelpSpots(p: Place): { x: number; z: number; a: number; s: number }[] {
  const rnd = rngOf(p.seed * 91 + 7), z0 = zoneOf(p), out: { x: number; z: number; a: number; s: number }[] = [], [cu, cv] = [Math.cos(p.face), Math.sin(p.face)];
  for (let t = 0; t < 1200 && out.length < CLUMPS; t++) {
    const near = out.length < 16, u = near ? 152 + rnd() * 38 : 123 + rnd() * 36, v = near ? (rnd() < 0.5 ? -1 : 1) * (3.2 + rnd() * 13) : (rnd() - 0.5) * 170, [dx, dz] = capeXZ(p.face, u, v), x = p.x + dx, z = p.z + dz, h = placeHeight(p, x, z);
    if (h > -2.2 || (!near && h < -21) || Math.hypot(x - z0.x, z - z0.z) < 8 || out.some((q) => Math.hypot(q.x - x, q.z - z) < 3.6)) continue; out.push({ x, z, a: Math.atan2(-cu, cv) + (rnd() - 0.5) * 0.5, s: 0.85 + rnd() * 0.5 });
  }
  return out;
}
const PUFFS = 96;
/** 식탁보 구름 — 늘 배를 보는 부드러운 덩어리. 꼭대기를 넘어와 앞 벼랑으로 쏟아지다 중턱에서 흩어진다(실제 모양 그대로). aP = 가로 자리 · 때 · 크기 · 결 */
function clothGeo(): T.InstancedBufferGeometry {
  const g = new T.InstancedBufferGeometry(), rnd = rngOf(4177), a = new Float32Array(PUFFS * 4), t = CAPE.table; g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < PUFFS; i++) a.set([t.v + ((i + rnd()) / PUFFS * 2 - 1) * (t.hv + 4), (i * 0.618034 + rnd() * 0.05) % 1, 0.75 + rnd() * 0.6, rnd() * 80], i * 4); g.setAttribute("aP", new T.InstancedBufferAttribute(a, 4)); g.instanceCount = PUFFS; return g;
}
export class CapeSea {
  root = new T.Group(); private kelp: T.InstancedMesh; private kelpFar: T.InstancedMesh; private spots: ReturnType<typeof kelpSpots>; private u = { uT: { value: 0 }, uK: { value: 0 }, uLit: { value: new T.Color() }, uDim: { value: new T.Color() }, uHaze: { value: new T.Color() }, uSun: { value: new T.Vector3(0, 1, 0) }, uC: { value: new T.Vector3() }, uF: { value: new T.Vector3() }, uS: { value: new T.Vector3() } }; private m = new T.Matrix4(); private q = new T.Quaternion(); private y = new T.Quaternion(); private n = new T.Vector3(); private pos = new T.Vector3(); private one = new T.Vector3(); private up = new T.Vector3(0, 1, 0); private p: Place;
  constructor(p: Place) {
    this.p = p; this.spots = kelpSpots(p); const mat = dress(solid({ roughness: 0.34 }), "cape-kelp"); (mat as T.MeshStandardMaterial).side = T.DoubleSide; const mk = (far: boolean) => { const m = new T.InstancedMesh(kelpGeo(far), mat, this.spots.length); m.frustumCulled = false; m.receiveShadow = true; return m; }; this.kelp = mk(false); this.kelpFar = mk(true);
    const t = CAPE.table, c = Math.cos(p.face), n = Math.sin(p.face); this.u.uC.value.set(p.x, t.top, p.z); this.u.uF.value.set(c, 0, n); this.u.uS.value.set(n, 0, -c);
    const cloth = new T.Mesh(clothGeo(), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: `attribute vec4 aP; uniform float uT; uniform vec3 uC,uF,uS; varying vec2 vQ; varying float vA,vD,vG; void main(){ float k=fract(aP.y+uT*${glslRate(0.011, 1)}); float fall=max(0.,(k-.4)/.6); vec3 w=uC+uS*aP.x+uF*(${(t.u - t.hu).toFixed(1)}+min(k/.4,1.)*${(t.hu * 2 + 11).toFixed(1)}+fall*9.); w.y+=3.+2.6*sin(min(k/.4,1.)*3.14)-27.*pow(fall,1.35)+sin(aP.w)*1.6; float r=(8.5+5.5*k)*aP.z; vec4 mv=viewMatrix*vec4(w,1.); mv.xy+=position.xy*vec2(r*1.35,r*(.62+.3*fall)); vQ=position.xy; vA=smoothstep(0.,.14,k)*(1.-smoothstep(.6,1.,k)); vG=aP.w; vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `precision highp float; varying vec2 vQ; varying float vA,vD,vG; uniform float uT,uK; uniform vec3 uLit,uDim,uHaze,uSun; float h(vec2 p){ return fract(sin(dot(mod(p,97.),vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); } float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.29+n(p*4.3+3.)*.16; } void main(){ float a=fb(vQ*1.7+vG+uT*${glslRate(0.03, 97)}),r=length(vQ)+(a-.5)*1.15; float al=smoothstep(.95,.2,r)*vA*uK; if(al<.012) discard; vec3 nn=normalize(vec3(vQ+(a-.5)*.9,.75)); float s=.5+.5*dot(nn,normalize((viewMatrix*vec4(uSun,0.)).xyz)); vec3 c=mix(uDim,uLit,clamp(s*.8+(a-.5)*.7+.22,0.,1.)); c=mix(c,uHaze,1.-exp(-vD*.0009)); gl_FragColor=vec4(c,al*.72);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); cloth.renderOrder = 2; cloth.frustumCulled = false; this.root.add(this.kelp, this.kelpFar, cloth); this.root.visible = false;
  }
  /** 다시마는 물결을 타고 배 밑에선 비킨다. 구름은 두세 시간에 걸쳐 짙어졌다 걷힌다(모두 같은 시각) */
  step(x: number, z: number, now: number, seaT: number, t: number, pal: Palette, yAt: (x: number, z: number) => number, boat: { x: number; z: number; r: number }) {
    const far = Math.hypot(x - this.p.x, z - this.p.z), on = far < 1500; this.root.visible = on; if (!on) return; const u = this.u; u.uT.value = seaT; u.uK.value = 0.62 + 0.38 * Math.sin(now / 1_700_000); u.uLit.value.copy(pal.cloud); u.uDim.value.copy(pal.shade); u.uHaze.value.copy(pal.low); u.uSun.value.copy(pal.dir);
    this.kelp.visible = this.kelpFar.visible = far < NEAR + this.p.r; if (!this.kelp.visible) return; let fine = 0, rough = 0;
    for (let i = 0; i < this.spots.length; i++) { const s = this.spots[i], h = yAt(s.x, s.z), nx = h - yAt(s.x + 1.6, s.z), nz = h - yAt(s.x, s.z + 1.6), gap = Math.hypot(s.x - boat.x, s.z - boat.z) - boat.r, k = s.s * Math.max(0.001, Math.min(1, gap / 2.5)); this.n.set(nx, 1.6, nz).normalize(); this.q.setFromUnitVectors(this.up, this.n).multiply(this.y.setFromAxisAngle(this.up, s.a + 0.16 * Math.sin(t * 0.5 + i * 1.7))); this.m.compose(this.pos.set(s.x, h, s.z), this.q, this.one.set(k, k, k)); /* 가까운 무더기만 촘촘한 판으로 — 배를 몰고 다가가면 그 자리에서 바뀐다 */ if (Math.hypot(s.x - x, s.z - z) < FINE) this.kelp.setMatrixAt(fine++, this.m); else this.kelpFar.setMatrixAt(rough++, this.m); }
    this.kelp.count = fine; this.kelpFar.count = rough; this.kelp.instanceMatrix.needsUpdate = this.kelpFar.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose(); } }); }
}
