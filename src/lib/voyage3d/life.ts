/* 바다의 살아 있는 것 — 물살 띠 · 오가는 배 · 고래 · 날치. 낚시를 안 해도 몰고 다닐 거리가 되게 한다.
 * 물살과 배의 자리는 규칙(voyage)이 정하고 여기는 그린다. 고래 · 날치는 보이는 것뿐이라 그때그때 뿌린다. */
import * as T from "three";
import { untoned } from "./post.ts";
import { Lurch, touch, type Touch } from "../seabump.ts";
import { LANE_N, LANE_W, WHALE_LIFE_S, boatOf, ferriesAt, groundAt, inCape, lanesOf, whalesNear, type Ferry, type Lane, type Whale } from "../voyage.ts";
import { makeBoat, type BoatModel } from "./boats.ts";
import type { Spray } from "./fx.ts";
import { Kit, disposeTree, solid } from "./kit.ts";
import { glslRate, loopRate } from "./sealoop.ts";
/** 여객선의 옆 흔들림 · 바퀴 — 바다 시계 한 바퀴에 정수 번(2026-12-21 — 2시간마다 모든 폰에서 배가 한 번 튀었다) */
const ROLL = loopRate(0.9), SPIN = loopRate(2);

type Y = (x: number, z: number) => number;
const LANES_SEEN = 5, ACROSS = 7;
/** 날치 칸(초) · 한 칸에 튈 몫 — 예전 평균 8.5초에 한 번과 비슷하게 */
export const HOP_SLOT_S = 6, HOP_ODDS = 0.7;
/** 글자 → 0~1 난수열(같은 글자면 같은 수) */
export function seeded(key: string): () => number { let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); return () => { h = (h + 0x6d2b79f5) | 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
/** pick — 그 바다의 종으로 바꿔 끼우기(폴스만은 남방긴수염고래), add — 바꿔 끼울 몸 더하기 */
export type WhaleModel = { root: T.Group; move: (time: number, effort: number) => void; pick?: (cape: boolean) => void; add?: (make: () => { root: T.Group; move: (time: number, effort: number) => void }) => void };
export class SeaLife {
  root = new T.Group(); private strips: { mesh: T.Mesh; lane: Lane | null }[] = []; private flowU = { uT: { value: 0 }, uTint: { value: new T.Color(1, 1, 1) }, uNet: { value: null as T.Texture | null } }; private boats = new Map<number, BoatModel>(); private met = new Map<number, number>();
  /* 오가는 배는 종류마다 한 척만 짓고(크루즈는 개발 PC 에서도 61ms) 나머지는 그 배를 복사한다(0.1ms 안). 멀어진 배는 버리지 않고 남겨 다시 쓴다.
     원본은 앱을 열 때 모두 짓는다(prime). 1,400m 안에서 짓는 줄은 그래도 빠진 종류가 있을 때의 안전망이다 [사용자: "낚시할떄 렉걸리지는 부분좀 없애줘"] */
  private proto = new Map<string, BoatModel>(); private spare = new Map<string, BoatModel[]>(); warm: ((o: T.Object3D) => void) | null = null;
  private fish: T.InstancedMesh; private hop = Array.from({ length: 14 }, () => ({ t: 9, x: 0, z: 0, a: 0, k: 1 })); private M = new T.Matrix4(); private q = new T.Quaternion(); private e = new T.Euler(0, 0, 0, "YZX"); private v = new T.Vector3(); private one = new T.Vector3(1.9, 1.9, 1.9);
  /** 놓인 물길을 따라 흐르는 물살 */
  course: Lane[] = []; whales: WhaleModel[] = []; private slot: (string | null)[] = [null, null]; private saw = new Set<string>(); private forced: Whale | null = null; private last = { x: 0, z: 0, heading: 0 }; ferries: Ferry[] = [];
  private spray: Spray; private low: boolean; private on: { meet: (boat: string) => void; whale: () => void };
  constructor(spray: Spray, net: T.Texture, low: boolean, on: { meet: (boat: string) => void; whale: () => void }) {
    this.spray = spray; this.flowU.uNet.value = net; this.low = low; this.on = on;
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.flowU, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: T.DoubleSide, vertexShader: `attribute vec3 aA; varying vec3 vA; varying float vD; void main(){ vA=aA; vD=length((modelViewMatrix*vec4(position,1.)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec3 vA; varying float vD; uniform float uT; uniform vec3 uTint; uniform sampler2D uNet; void main(){ float x=abs(vA.x);
 // running water, not a painted arrow: foam lace stretched along the flow, thicker inside arrow-shaped pulses so the way it runs still reads
 float n=texture2D(uNet,vec2(vA.x*1.7,vA.y*.052-uT*${glslRate(0.84, 1)})).b*.62+texture2D(uNet,vec2(vA.x*.9+.37,vA.y*.021-uT*${glslRate(0.34, 1)})).b*.38;
 float s=fract((vA.y+x*13.)/26.-uT*.62); float ch=smoothstep(.0,.1,s)*smoothstep(.56,.26,s)*smoothstep(.92,.6,x); float side=smoothstep(.62,.88,x)*smoothstep(1.,.9,x)*(.75+.25*sin(vA.y*.34-uT*${glslRate(7)})); float need=ch*.66+side*.42+.2*smoothstep(1.,.5,x);
 float fo=smoothstep(1.-need,1.36-need,n); float a=(fo*(.5+.4*ch)+.2*smoothstep(1.,.5,x))*vA.z*mix(.45,1.,smoothstep(8.,34.,vD)); if(a<.01)discard; gl_FragColor=vec4(mix(vec3(.12,.62,.7),vec3(.95,1.,1.),fo)*(uTint*.62+.34),a);
#include <colorspace_fragment>

}` });
    for (let i = 0; i < LANES_SEEN; i++) { const g = new T.BufferGeometry(), idx: number[] = []; g.setAttribute("position", new T.BufferAttribute(new Float32Array(LANE_N * ACROSS * 3), 3)); g.setAttribute("aA", new T.BufferAttribute(new Float32Array(LANE_N * ACROSS * 3), 3)); for (let k = 0; k < LANE_N - 1; k++) for (let j = 0; j < ACROSS - 1; j++) { const a = k * ACROSS + j; idx.push(a, a + ACROSS, a + 1, a + 1, a + ACROSS, a + ACROSS + 1); } g.setIndex(idx); const mesh = untoned(new T.Mesh(g, mat)); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; this.root.add(mesh); this.strips.push({ mesh, lane: null }); }
    // 날치 — 유선형 몸 · 부챗살 날개 · 갈라진 꼬리. 배 바로 옆을 스치니 가까이서 봐도 물고기여야 한다
    const tri = (...v: number[]) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }, back = (p: T.Vector3) => (p.y > 0.035 ? 0x2c6fb0 : p.y > -0.01 ? 0x8cc4e6 : 0xf8fcff);
    const k = new Kit().lathe([[0, -0.5], [0.028, -0.4], [0.07, -0.2], [0.1, 0.04], [0.092, 0.22], [0.055, 0.36], [0, 0.43]], 12, back, { r: [0, 0, -Math.PI / 2], s: [1, 1, 0.82] }).add(tri(-0.44, 0.02, 0, -0.66, 0.17, 0, -0.55, 0.01, 0, -0.44, -0.02, 0, -0.55, -0.01, 0, -0.74, -0.2, 0), 0x3b7fb8).add(tri(-0.1, 0.08, 0, -0.3, 0.17, 0, -0.32, 0.05, 0), 0x3b7fb8);
    for (const s of [-1, 1]) { k.ball(0.022, 0x16222c, { p: [0.31, 0.02, s * 0.052] }, 8); const n = 5, at = (i: number): [number, number, number] => { const a = 0.15 + i / n * 1.05, r = 0.56 - i * 0.035; return [0.14 - Math.sin(a) * r, 0.05 + Math.cos(a) * 0.1, s * (0.07 + Math.cos(a) * r)]; }; for (let i = 0; i < n; i++) k.add(tri(0.14, 0.03, s * 0.07, ...at(i), ...at(i + 1)), i % 2 ? 0xbfe2f2 : 0x93c9e4); }
    this.fish = new T.InstancedMesh(k.build(), solid({ roughness: 0.35, side: T.DoubleSide }), this.hop.length); this.fish.frustumCulled = false; this.root.add(this.fish);
  }
  /** 부딪힘 — 다른 배를 밀고 지나가지 않게. 겹쳤으면 밀어낼 방향 */
  bump(x: number, z: number, h: number, len: number, beam: number, out: Touch): Ferry | null { for (const f of this.ferries) { const m = this.boats.get(f.id); if (m && touch(x, z, h, len, beam, f.x, f.z, f.heading, m.len, m.beam, out)) return f; } return null; }
  /** 부딪힌 여객선의 기우뚱 — 큰 배라 조금만. 자리는 서버 시각으로 정해져 밀리지 않는다 */
  knock(id: number, nx: number, nz: number, k: number) { let l = this.rock.get(id); if (!l) this.rock.set(id, (l = new Lurch())); const f = this.ferries.find((o) => o.id === id); if (f) l.kick(nx, nz, f.heading, k, boatOf(f.boat).len); }
  private rock = new Map<number, Lurch>();
  /** 가까운 오가는 배들 — 바다 셰이더에 물 닿는 거품 · 선수파 · V자 항적을 붙인다 */
  nearFerries(x: number, z: number, max = 3): { x: number; z: number; h: number; len: number; beam: number; spd: number }[] {
    const out: { x: number; z: number; h: number; len: number; beam: number; spd: number; d: number }[] = [];
    for (const f of this.ferries) { const m = this.boats.get(f.id); if (!m) continue; const d = Math.hypot(f.x - x, f.z - z); if (d < 220) out.push({ x: f.x, z: f.z, h: f.heading, len: m.len, beam: m.beam, spd: 0.72, d }); }
    return out.sort((a, b) => a.d - b.d).slice(0, max);
  }
  update(dt: number, t: number, now: number, seaT: number, me: { x: number; z: number; heading: number; speed: number; len: number; sailing: boolean }, y: Y, tint: T.Color, night: number) {
    // 물살
    this.last = { x: me.x, z: me.z, heading: me.heading }; this.flowU.uT.value = seaT; this.flowU.uTint.value.copy(tint).multiplyScalar(1 / Math.max(1, tint.r, tint.g, tint.b)); const near = [...this.course, ...lanesOf()].filter((l) => Math.hypot(l.x - me.x, l.z - me.z) < l.r + 260).slice(0, LANES_SEEN);
    this.strips.forEach((s, i) => { const l = near[i]; s.mesh.visible = !!l && me.sailing; if (!l || !me.sailing) return; const P = s.mesh.geometry.attributes.position as T.BufferAttribute, A = s.mesh.geometry.attributes.aA as T.BufferAttribute, fresh = s.lane !== l; s.lane = l; let run = 0; l.pts.forEach((p, k) => { const a = l.pts[Math.max(0, k - 1)], b = l.pts[Math.min(LANE_N - 1, k + 1)], d = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d; if (k) run += Math.hypot(p.x - l.pts[k - 1].x, p.z - l.pts[k - 1].z); for (let j = 0; j < ACROSS; j++) { const o = j / (ACROSS - 1) * 2 - 1, u = o * LANE_W, x = p.x + nx * u, z = p.z + nz * u; P.setXYZ(k * ACROSS + j, x, y(x, z) + 0.07, z); if (fresh) A.setXYZ(k * ACROSS + j, o, run, Math.min(1, k / 4, (LANE_N - 1 - k) / 4)); } }); P.needsUpdate = true; if (fresh) A.needsUpdate = true; });
    // 오가는 배
    this.ferries = ferriesAt(now); let built = false; for (const f of this.ferries) { const d = Math.hypot(f.x - me.x, f.z - me.z), has = this.boats.get(f.id); if (d < 1400 && !built && !this.proto.has(f.boat)) { this.protoOf(f.boat); built = true; } if (d > 620) { if (has) { this.root.remove(has.root); this.boats.delete(f.id); this.spareOf(f.boat).push(has); } continue; } let m = has; if (!m) { m = this.spareOf(f.boat).pop() ?? copyBoat(this.protoOf(f.boat)); this.root.add(m.root); this.boats.set(f.id, m); }
      const L = m.len * 0.34, hx = Math.cos(f.heading), hz = Math.sin(f.heading), a = y(f.x + hx * L, f.z + hz * L), b = y(f.x - hx * L, f.z - hz * L); m.root.position.set(f.x, (a + b) / 2, f.z); const rk = this.rock.get(f.id); if (rk) { rk.step(dt); if (rk.still) this.rock.delete(f.id); } m.root.rotation.set(Math.sin(seaT * ROLL + f.id) * 0.03 + (rk?.r ?? 0), -f.heading, Math.atan2(a - b, L * 2) + 0.03 + (rk?.p ?? 0), "YZX"); m.setNight(night); for (const r of m.spin) r.rotation.y = seaT * SPIN;
      if (d < 240 && Math.random() < dt * 26) { const s = Math.random() < 0.5 ? -1 : 1; this.spray.splash(f.x + hx * m.bow * 0.85 - hz * s * m.beam * 0.25, 0.2, f.z + hz * m.bow * 0.85 + hx * s * m.beam * 0.25, -hz * s * 1.6, 1.2, hx * s * 1.6, 0.5 + m.len * 0.02, 0.8); if (m.puff) { const p = this.v.copy(m.puff).applyMatrix4(m.root.matrixWorld); this.spray.emit(p.x, p.y, p.z, 0, 1, 0, 0.8, 1.4, 1, 0xd5dbe2); } }
      if (me.sailing && d < 30 + m.len && t - (this.met.get(f.id) ?? -999) > 90) { this.met.set(f.id, t); this.spray.sparkle(f.x, m.len * 0.3 + 2, f.z, 16, 0xffe9a0, 4); this.on.meet(f.boat); } }
    // 고래 — 서버 시각으로 정해진 고래(voyage.whalesNear)를 가까운 둘까지. 모두 같은 자리 · 같은 때에 뛴다(2026-12-18)
    const seen = this.whales.length ? whalesNear(me.x, me.z, now).filter((w) => Math.hypot(w.x - me.x, w.z - me.z) < 900).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z)) : [];
    if (this.forced) { if ((now - this.forced.at) / 1000 > WHALE_LIFE_S) this.forced = null; else seen.unshift(this.forced); }
    const want = seen.slice(0, this.whales.length), ids = new Set(want.map((w) => w.id));
    for (const [i, id] of this.slot.entries()) if (!id || !ids.has(id)) this.slot[i] = null;
    for (const w of want) if (!this.slot.includes(w.id)) { const k = this.slot.indexOf(null); if (k >= 0) this.slot[k] = w.id; }
    this.whales.forEach((W, i) => { const D = want.find((w) => w.id === this.slot[i]); W.root.visible = !!D; if (!D) return; W.pick?.(inCape(D.x, D.z)); const age = (now - D.at) / 1000, life = WHALE_LIFE_S, g = W.root; if (age < 0 || age > life) { g.visible = false; return; } {
      // 두 번 등을 굴리며 숨을 뿜고 → 크게 뛰어오르고 → 꼬리를 남기며 잠긴다
      const u = age, J0 = 7.2, J = 2.5, leap = u > J0 && u < J0 + J, sp = D.v, x = D.x + Math.cos(D.a) * u * sp, z = D.z + Math.sin(D.a) * u * sp, sea = y(x, z); let py: number, tilt: number, roll = 0;
      if (leap) { const k = (u - J0) / J; py = -4.5 + Math.sin(k * Math.PI) * 10.5; tilt = 1.05 - k * 1.9; roll = k * 1.5; if (u - dt <= J0 + 0.35 && u > J0 + 0.35) this.spray.breach(x, z, Math.cos(D.a), Math.sin(D.a), 12, 0.85); if (k > 0.82 && k - dt / J <= 0.82) { for (const o of [-3, 3]) this.spray.breach(x + Math.cos(D.a) * o, z + Math.sin(D.a) * o, Math.cos(D.a), Math.sin(D.a), 13, 1.15); } for (let i = 0; i < 3; i++) if (Math.random() < dt * 50) { const o = (Math.random() - 0.5) * 9; /* 배 밑으로 흘러내리는 물 — 큰 알갱이는 몸 앞에 뜬 홀씨처럼 보였다 */ this.spray.drip(x + Math.cos(D.a) * o, Math.max(0.5, sea + py - 0.6 + Math.sin(tilt) * o), z + Math.sin(D.a) * o + (Math.random() - 0.5) * 2, 0.11); } }
      else { const before = u <= J0, ph = before ? (u % 3.6) / 3.6 : Math.min(1, (u - J0 - J) / (life - J0 - J)), up = before ? Math.sin(ph * Math.PI) : Math.sin(Math.min(1, ph * 1.3) * Math.PI) * 0.8; py = -3.6 + up * 3.9; tilt = Math.cos(ph * Math.PI) * 0.26; if (up > 0.9 && Math.random() < dt * 90) this.spray.spout(x + Math.cos(D.a) * 4.5, sea + 1.2, z + Math.sin(D.a) * 4.5); if (up > 0.55 && Math.random() < dt * 40) { const o = (Math.random() - 0.5) * 9; this.spray.wash(x + Math.cos(D.a) * o, z + Math.sin(D.a) * o); } }
      g.position.set(x, sea + py, z); g.rotation.set(roll, -D.a, tilt, "YZX"); W.move(t, leap ? 1.1 : 0.7); if (!this.saw.has(D.id) && me.sailing && Math.hypot(x - me.x, z - me.z) < 60 + me.len * 0.5) { this.saw.add(D.id); if (this.saw.size > 40) this.saw.delete(this.saw.values().next().value!); this.spray.sparkle(x, 4, z, 30, 0xffe9a0, 6); this.on.whale(); } } });
    // 날치 — 빠르게 달리면 뱃머리 앞에서 튄다. 언제 · 몇 마리 · 어느 쪽은 배 번호 + 서버 시각 칸(HOP_SLOT_S)으로 정해(난수 대신) 남의 화면에서도 같은 날치가 튄다(2026-12-19).
    // 내 배와 가까운 남의 배(others.seen) 모두에
    const slot = Math.floor(now / 1000 / HOP_SLOT_S), early = (now / 1000) % HOP_SLOT_S < 0.6;
    if (early) for (const b of [{ t: this.tag, x: me.x, z: me.z, h: me.heading, v: me.sailing ? me.speed : 0, len: me.len }, ...this.near]) {
      if (b.v <= 8 || this.hopSlot.get(b.t) === slot || groundAt(b.x, b.z) >= -10 || Math.hypot(b.x - me.x, b.z - me.z) > 500) continue; this.hopSlot.set(b.t, slot);
      const r = seeded(`${b.t}:${slot}`); if (r() > HOP_ODDS) continue; const s = r() < 0.5 ? -1 : 1, n = 4 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { const h = this.hop.find((o) => o.t > 5); if (!h) break; const a = b.h, f = 10 + b.v * 0.55 + i * 1.7, o = s * (4 + r() * 5 + b.len * 0.2); h.t = -i * 0.16; h.x = b.x + Math.cos(a) * f - Math.sin(a) * o; h.z = b.z + Math.sin(a) * f + Math.cos(a) * o; h.a = a - s * 0.35 + (r() - 0.5) * 0.3; h.k = 0.8 + r() * 0.5; }
    }
    if (this.hopSlot.size > 40) this.hopSlot.clear();
    let n = 0; for (const h of this.hop) { if (h.t > 5) continue; h.t += dt; if (h.t < 0) continue; const T0 = 1.25 * h.k, u = h.t / T0; if (u > 1) { this.spray.burst(h.x + Math.cos(h.a) * 11 * T0, 0.1, h.z + Math.sin(h.a) * 11 * T0, 8, 2.6, 0.4); h.t = 99; continue; } if (h.t - dt <= 0) this.spray.burst(h.x, 0.1, h.z, 8, 2.8, 0.4); const x = h.x + Math.cos(h.a) * 11 * h.t, z = h.z + Math.sin(h.a) * 11 * h.t; this.e.set(Math.sin(t * 30 + h.k * 9) * 0.25, -h.a, Math.cos(u * Math.PI) * 0.55); this.M.compose(this.v.set(x, y(x, z) + Math.sin(u * Math.PI) * 2.3 * h.k, z), this.q.setFromEuler(this.e), this.one); this.fish.setMatrixAt(n++, this.M); } this.fish.count = n; this.fish.instanceMatrix.needsUpdate = true; void this.low;
  }
  /** 날치 · 돌고래를 붙일 내 배 번호(seaTag) · 가까운 남의 배 */
  tag = "me"; near: { t: string; x: number; z: number; h: number; v: number; len: number }[] = []; private hopSlot = new Map<string, number>();
  /** 확인용 — 지금 고래를 부른다 */
  call(now: number) { const a = this.last.heading, x = this.last.x + Math.cos(a) * 60, z = this.last.z + Math.sin(a) * 60; this.forced = { id: "dev", x, z, a, v: 5, at: now }; }
  /** 앱을 열 때(여는 화면 뒤에서) 오가는 배 여섯 종류를 모두 미리 짓는다 — 낚시하는 동안 짓는 일이 없게(개발 PC 에서 합 약 0.17초) */
  prime(now: number) { for (const f of ferriesAt(now)) this.protoOf(f.boat); }
  /** 다른 사람의 배(2026-12-18 바다에서 만나기 — others.ts) — 오가는 배와 같은 원본 · 남는 배를 빌린다. 원본이 없고 build 가 거짓이면 null(한 프레임에 하나만 짓게) */
  lend(key: string, build: boolean): BoatModel | null { if (!this.proto.has(key) && !build) return null; return this.spareOf(key).pop() ?? copyBoat(this.protoOf(key)); }
  has(key: string) { return this.proto.has(key); }
  give(m: BoatModel) { this.spareOf(m.key).push(m); }
  private protoOf(key: string): BoatModel { let p = this.proto.get(key); if (!p) { p = makeBoat(key, true); p.root.traverse((o) => { o.castShadow = false; }); this.proto.set(key, p); this.warm?.(p.root); } return p; }
  private spareOf(key: string): BoatModel[] { let a = this.spare.get(key); if (!a) this.spare.set(key, a = []); return a; }
  /* 복사본은 모양 · 재질을 원본과 같이 쓰므로 원본만 치운다 */
  dispose() { for (const p of this.proto.values()) disposeTree(p.root); this.proto.clear(); this.spare.clear(); this.boats.clear(); this.fish.dispose(); }
}

/** 지어 둔 배의 복사본 — 모양 · 재질은 같이 쓰고(밤 등도 같이 켜진다), 도는 부품만 복사본 안에서 다시 찾는다 */
export function copyBoat(m: BoatModel): BoatModel {
  const root = m.root.clone(true), at = (o: T.Object3D): T.Object3D => { const path: number[] = []; for (let c = o; c !== m.root && c.parent; c = c.parent) path.unshift(c.parent.children.indexOf(c)); let x: T.Object3D = root; for (const i of path) x = x.children[i]; return x; };
  return { ...m, root, spin: m.spin.map(at), sails: m.sails.map(at), oars: m.oars.map(at), rails: m.rails.map((r) => (r ? at(r) as T.Mesh : null)) /* 난간도 복사본 것 — 원본 것을 가리키면 대결 화면에서 상대 배 난간을 내릴 수 없다(2026-12-27) */, puff: m.puff?.clone() ?? null };
}
