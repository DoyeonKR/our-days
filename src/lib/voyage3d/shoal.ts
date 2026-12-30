/* 배 앞 물속의 물고기 떼(2026-12-30, README 10.129) — 낚시 게임인데 닻을 내리면 물에 아무것도 안 보였다.
   그림만이다: 무엇이 언제 무는지(voyageround)는 여기를 보지 않고, 여기도 규칙을 바꾸지 않는다. 자리는 시각과 번호로만 정한다. */
import * as T from "three";

/** 위에서 본 물고기 한 마리 — +x 가 머리, 길이 반 1 · 폭 반 1. aE = 가장자리(0 등줄기 ~ 1 끝) */
export function fishShape(): T.BufferGeometry {
  // [x, 폭] 주둥이 → 어깨 → 꼬리자루 → 갈라진 꼬리 끝
  const S: [number, number][] = [[1, 0.1], [0.95, 0.27], [0.84, 0.43], [0.66, 0.57], [0.42, 0.66], [0.16, 0.66], [-0.1, 0.57], [-0.32, 0.42], [-0.5, 0.26], [-0.62, 0.17], [-0.74, 0.27], [-0.88, 0.42], [-1, 0.5]];
  const P: number[] = [], E: number[] = [], I: number[] = [];
  S.forEach(([x, w], i) => { const mid = i === S.length - 1 ? -0.9 : x; P.push(x, 0, -w, mid, 0, 0, x, 0, w); E.push(1, 0, 1); if (i) { const a = (i - 1) * 3, b = i * 3; I.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2); } });
  for (const k of [-1, 1]) { const n = P.length / 3; P.push(0.5, 0, k * 0.56, 0.3, 0, k * 0.6, 0.22, 0, k * 0.88); E.push(0.6, 0.6, 1); /* 가슴지느러미는 짧게 — 길면 돌고래로 보인다 */ I.push(n, n + 1, n + 2); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("aE", new T.Float32BufferAttribute(E, 1)); g.setAttribute("normal", new T.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
}

const GROUPS: { f: number; s: number; n: number; r: number; w: number }[] = [{ f: 9, s: -1.7, n: 18, r: 2.1, w: 0.3 }, { f: 13.5, s: 1.1, n: 15, r: 2.6, w: -0.24 }, { f: 19, s: -1.4, n: 9, r: 3.2, w: 0.2 }, { f: 7.4, s: -1.9, n: 6, r: 1.5, w: -0.34 }];
const frac = (v: number) => v - Math.floor(v), rnd = (i: number, k: number) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);
const ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);

export type ShoalView = { /** 닻을 내렸나 */ on: boolean; /** 주인공 자리와 던지는 쪽 */ x: number; z: number; yaw: number; /** 물고기 떼 위인가 — 셋 중 하나가 더 온다 */ crowd: boolean; /** 찌에 진짜 녀석이 온 자리 — 떼가 비켜 준다 */ alarm: { x: number; z: number } | null; /** 낮 1 ~ 밤 0 */ day: number };

export class Shoal {
  readonly mesh: T.InstancedMesh; private uT = { value: 0 }; private uA = { value: 0 }; private uDay = { value: 1 };
  private base = { x: 0, z: 0, yaw: 0, set: false }; private crowd = 0; private scare = 0; private ax = 0; private az = 0; private clock = 0;
  private ox: Float32Array; private oz: Float32Array; private px: Float32Array; private pz: Float32Array; private ya: Float32Array; private len: Float32Array; private grp: Uint8Array; private wet: Float32Array; private turn = 0;
  private M = new T.Matrix4(); private q = new T.Quaternion(); private up = new T.Vector3(0, 1, 0); private at = new T.Vector3(); private sc = new T.Vector3(); private rise = 3; private calm: boolean;
  constructor(low: boolean, calm: boolean, /** 바다 셰이더의 물빛(깊은 물 · 옅은 물) — 떼가 그 물색을 그대로 받는다 */ water: { deep: { value: T.Color }; shoal: { value: T.Color } } = { deep: { value: new T.Color(0x0a3a4a) }, shoal: { value: new T.Color(0x2a8a8a) } }) {
    this.calm = calm; const G = low ? GROUPS.slice(0, 2) : GROUPS, n = G.reduce((a, g) => a + g.n, 0), geo = fishShape(), v = new Float32Array(n * 3);
    this.ox = new Float32Array(n); this.oz = new Float32Array(n); this.px = new Float32Array(n); this.pz = new Float32Array(n); this.ya = new Float32Array(n); this.len = new Float32Array(n); this.grp = new Uint8Array(n); this.wet = new Float32Array(n);
    let i = 0; G.forEach((g, gi) => { for (let k = 0; k < g.n; k++, i++) { this.grp[i] = gi; const big = gi === 3 ? 0.34 + rnd(i, 1) * 0.12 : 0.23 + rnd(i, 1) * 0.15 + gi * 0.05; /* 몸 길이 0.5 ~ 0.95m — 1.5m 로 두었더니 돌고래 떼로 보였다 */ this.len[i] = big; v[i * 3] = rnd(i, 2) * 6.283; v[i * 3 + 1] = 10 - big * 7; v[i * 3 + 2] = 0.7 + rnd(i, 3) * 0.3; } });
    geo.setAttribute("aV", new T.InstancedBufferAttribute(v, 3));
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { /* 낮은 데서 보면 납작한 실이 된다 — 보는 쪽으로 늘려 물고기 모양이 읽히게(그리고 물결보다 앞에 그린다) */ uTilt: { value: 1.35 }, uT: this.uT, uA: this.uA, uDay: this.uDay, uDeep: water.deep, uShoal: water.shoal },
      vertexShader: "attribute vec3 aV; attribute float aE; uniform float uT,uTilt; varying float vE,vK,vA; varying vec4 vW; void main(){ vec3 p=position; float k=(1.-p.x)*.5; p.z+=sin(uT*aV.y-k*3.4+aV.x)*.95*k*k; p.x+=sin(uT*1.7+p.x*2.+aV.x)*.03; /* the surface bends the outline */ p.z+=sin(p.x*7.+uT*2.6+aV.x*3.)*.09*aE; vE=aE; vK=k; vA=aV.z; vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 f=normalize(o.xz-cameraPosition.xz); w.xz+=f*dot(w.xz-o.xz,f)*uTilt; /* now and then a fish rolls and its flank flashes */ vW=vec4(w.xz,aV.x,pow(max(0.,sin(uT*(.5+fract(aV.x)*.4)+aV.x*7.)),40.)); vec4 m=viewMatrix*w; gl_Position=projectionMatrix*m; vec4 n=projectionMatrix*vec4(m.xyz*(1.-min(1.6,length(m.xyz)*.3)/length(m.xyz)),1.); gl_Position.z=n.z/n.w*gl_Position.w; }",
      // a fish under water is the water itself, darker: no colour of its own. Moving ripples break the outline up, so it sits below the surface instead of floating on it like a leaf
      fragmentShader: "precision highp float; uniform float uA,uDay,uT; uniform vec3 uDeep,uShoal; varying float vE,vK,vA; varying vec4 vW; void main(){ float r=sin(vW.x*3.1+uT*1.5+sin(vW.y*2.3-uT*1.1)*1.6)*sin(vW.y*3.7-uT*1.3+sin(vW.x*1.9)*1.2); float body=1.-smoothstep(.55,1.,vE); vec3 c=mix(uDeep*.05,uShoal*.16,smoothstep(.1,.8,vE)); c=mix(c,uShoal*.45+vec3(.26,.3,.32),vW.w*body*.6); /* at night the backs catch the moon, darker than the water they would vanish */ c=mix(mix(vec3(.05,.1,.15),vec3(.012,.03,.05),smoothstep(.2,.9,vE)),c,smoothstep(.05,.55,uDay)); float a=uA*vA*body*mix(.66,1.,smoothstep(-.5,.3,r))*mix(1.,.55,smoothstep(.62,1.,vK)); gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
    this.mesh = new T.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; this.mesh.name = "shoal";
  }
  /** ground = 땅 높이(물 위 0) — 얕은 곳 · 모래밭으로는 나오지 않는다. yAt = 그 자리의 물 높이, ring = 물 위에 번지는 고리(떼가 수면을 건드릴 때) */
  step(dt: number, v: ShoalView, yAt: (x: number, z: number) => number, ring: (x: number, z: number, s: number) => void, ground: (x: number, z: number) => number = () => -9): void {
    const b = this.base; this.uA.value += ((v.on ? 0.94 : 0) - this.uA.value) * ease(dt, v.on ? 1.3 : 5); if (this.uA.value < 0.01) { this.mesh.visible = false; b.set = false; return; }
    this.mesh.visible = true; this.uDay.value = v.day; if (Math.hypot(v.x - b.x, v.z - b.z) > 12) b.set = false; /* 딴 곳에 닻을 내렸다 — 헤엄쳐 오지 않고 거기 있던 떼 */ const slow = this.calm ? 0.35 : 1; this.clock += dt * slow; this.uT.value = this.clock; const t = this.clock, fresh = !b.set;
    // 조준을 돌려도 떼가 따라 미끄러지지 않는다 — 천천히 그쪽으로 헤엄쳐 온다
    if (fresh) { b.x = v.x; b.z = v.z; b.yaw = v.yaw; b.set = true; } else { const d = Math.atan2(Math.sin(v.yaw - b.yaw), Math.cos(v.yaw - b.yaw)), e = ease(dt, 0.3 + Math.abs(d) * 0.35); b.x += (v.x - b.x) * e; b.z += (v.z - b.z) * e; b.yaw += d * e; }
    this.crowd += ((v.crowd ? 1 : 0) - this.crowd) * ease(dt, 0.8); this.scare += ((v.alarm ? 1 : 0) - this.scare) * ease(dt, v.alarm ? 2.6 : 0.5); if (v.alarm) { this.ax = v.alarm.x; this.az = v.alarm.z; }
    const cx = Math.cos(b.yaw), cz = Math.sin(b.yaw), n = this.px.length; this.turn = (this.turn + 1) % 6;
    for (let i = 0; i < n; i++) {
      const gi = this.grp[i], g = GROUPS[gi], h = rnd(i, 4), a = rnd(i, 5) * 6.283 + t * g.w * (0.8 + h * 0.45), r = g.r * (0.35 + 0.75 * rnd(i, 6)) * (1 + 0.16 * Math.sin(t * 0.5 + i));
      const f = g.f + Math.sin(t * 0.13 + gi * 1.9) * 1.5 + Math.cos(a) * r * 1.25, s = g.s + Math.sin(t * 0.1 + gi * 2.7) * 1.1 + Math.sin(a) * r;
      let x = b.x + cx * f - cz * s, z = b.z + cz * f + cx * s; const dx = x - this.ax, dz = z - this.az, d = Math.hypot(dx, dz) || 1, R = 5.2; /* 밀려난 만큼은 천천히 따라간다 — 찌 바로 위를 지날 때 미는 쪽이 뒤집혀 한 프레임에 5m 튀었다 */ const push = this.scare > 0.01 && d < R ? (R - d) / d * this.scare * 0.85 : 0, e2 = fresh ? 1 : ease(dt, 1.7); this.ox[i] += (dx * push - this.ox[i]) * e2; this.oz[i] += (dz * push - this.oz[i]) * e2; x += this.ox[i]; z += this.oz[i];
      const vx = x - this.px[i], vz = z - this.pz[i]; this.px[i] = x; this.pz[i] = z; const want = fresh ? a + b.yaw + (g.w > 0 ? 1.57 : -1.57) : Math.hypot(vx, vz) > 1e-5 ? Math.atan2(vz, vx) : this.ya[i];
      this.ya[i] += fresh ? want - this.ya[i] : Math.atan2(Math.sin(want - this.ya[i]), Math.cos(want - this.ya[i])) * ease(dt, 5);
      if (fresh || i % 6 === this.turn) { const deep = Math.max(0, Math.min(1, (-0.5 - ground(x, z)) / 1.2)); this.wet[i] = fresh ? deep : this.wet[i] + (deep - this.wet[i]) * ease(dt * 6, 4); }
      const L = this.len[i] * (i % 3 === 2 ? this.crowd : 1) * this.wet[i]; this.at.set(x, yAt(x, z) + 0.05, z); this.q.setFromAxisAngle(this.up, -this.ya[i]); this.sc.set(Math.max(1e-4, L), 1, Math.max(1e-4, L * 0.47)); this.mesh.setMatrixAt(i, this.M.compose(this.at, this.q, this.sc));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!this.calm && !v.alarm && v.on && (this.rise -= dt) <= 0) { const i = Math.floor((frac(t * 0.618) * n) / 3) * 3; if (this.wet[i] > 0.5) ring(this.px[i], this.pz[i], 0.7 + this.len[i]); this.rise = (v.crowd ? 1.6 : 3.6) * (0.7 + frac(t * 0.37) * 0.8); }
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as T.Material).dispose(); this.mesh.dispose(); }
}
