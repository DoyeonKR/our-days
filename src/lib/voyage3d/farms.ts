/** 양식장 부표 밭 그리기(2026-12-31) — 가까운 밭 셋만 묶음 하나(부표) · 하나(깃발) · 하나(밤 등)로 그린다. 자리는 lib/seafarm */
import * as T from "three";
import { hash, WAVES } from "../voyage.ts";
import { FARM_BUOYS, FARM_FLAGS, FARM_R, FARMS, farmBuoy, farmFlag, farmPush, type Farm } from "../seafarm.ts";
import { Kit, solid } from "./kit.ts";

/** 한 번에 그리는 밭 수 · 다 보이는 거리 · 사라지는 거리(m) */
const POOL = 3, NEAR = 330, FAR = 470;
const TAU = Math.PI * 2, ROWS = [0xf1efe8, 0xe9e6dc, 0x2f3336, 0xf07b34, 0xf4f1ea, 0x3a78a8];
/** 배 한 척 — [x, z, 뱃머리 cos, sin, 반 길이, 반 너비] 를 이어 붙인 목록 */
export const FARM_HULL = 6;

export class SeaFarms {
  root = new T.Group(); private buoys: T.InstancedMesh; private flags: T.InstancedMesh; private lights: T.InstancedMesh; private glow: T.MeshBasicMaterial;
  private at: { x: number; z: number; s: number; tilt: number; ph: number }[][]; private poles: { x: number; z: number }[][]; private slot: (Farm | null)[] = Array.from({ length: POOL }, () => null);
  private m = new T.Matrix4(); private q = new T.Quaternion(); private e = new T.Euler(0, 0, 0, "YXZ"); private p = new T.Vector3(); private k = new T.Vector3(); private c = new T.Color(); private o = new Float32Array(3); private hit = new Float32Array(POOL * FARM_BUOYS);
  private splash: (x: number, z: number) => void;
  constructor(splash: (x: number, z: number) => void) {
    this.splash = splash;
    this.at = FARMS.map((f) => Array.from({ length: FARM_BUOYS }, (_, i) => { const b = farmBuoy(f, i); return { x: b.x, z: b.z, s: 0.86 + hash(f.seed, i, 31) * 0.3, tilt: (hash(f.seed, i, 33) - 0.5) * 0.5, ph: hash(f.seed, i, 35) * TAU }; }));
    this.poles = FARMS.map((f) => Array.from({ length: FARM_FLAGS }, (_, i) => farmFlag(f, i)));
    const ball = new Kit().as("paint").add(new T.SphereGeometry(0.52, 11, 7), (v) => v.y < -0.06 ? 0x8d9a86 : v.y < 0.1 ? 0xc9cdbf : 0xffffff, { s: [1, 0.86, 1] }).add(new T.CylinderGeometry(0.1, 0.14, 0.16, 6), 0x9a978d, { p: [0, 0.48, 0] });
    /* 공은 둥근 결로 — 묶으면서 면마다 갈린 법선을 다시 맞춘다 */
    const bg = ball.build(), P = bg.attributes.position as T.BufferAttribute, N = bg.attributes.normal as T.BufferAttribute;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) / 0.86, z = P.getZ(i), d = Math.hypot(x, y, z); if (Math.abs(d - 0.52) < 0.012) { const ny = y / 0.86, l = Math.hypot(x, ny, z); N.setXYZ(i, x / l, ny / l, z / l); } }
    this.buoys = new T.InstancedMesh(bg, solid({ roughness: 0.55 }), POOL * FARM_BUOYS); this.buoys.name = "buoy";
    const pole = new Kit().as("paint").add(new T.CylinderGeometry(0.42, 0.52, 0.62, 9), 0xf07b34, { p: [0, 0.05, 0] }).add(new T.CylinderGeometry(0.3, 0.42, 0.24, 9), 0xf5f2ea, { p: [0, 0.46, 0] }).as("metal").rod([0, 0.4, 0], [0, 3.5, 0], 0.05, 0xd8dade, 0.035, 5).as("cloth");
    for (const back of [0, Math.PI]) pole.add(new T.PlaneGeometry(1.15, 0.72, 3, 1), 0xe5483a, { p: [0.6, 2.95, 0], r: [0, back, 0] });
    this.flags = new T.InstancedMesh(pole.as(null).build(), solid({ roughness: 0.6 }), POOL * FARM_FLAGS); this.flags.name = "buoyflag";
    this.glow = new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 });
    this.lights = new T.InstancedMesh(new T.SphereGeometry(0.2, 8, 6), this.glow, POOL * FARM_FLAGS); this.lights.name = "buoylight";
    for (const o of [this.buoys, this.flags, this.lights]) { o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.count = 0; o.visible = false; this.root.add(o); }
    for (let i = 0; i < POOL * FARM_BUOYS; i++) this.buoys.setColorAt(i, this.c.setHex(0xffffff));
  }
  /** 밭마다 자리를 하나씩 쥔다 — 늘 가까운 셋. 자리가 없으면 더 먼 밭이 비켜 준다(안 비키면 지나온 길에 따라 눈앞의 밭이 안 보이고, 같은 자리의 두 사람이 다른 바다를 봤다). 바뀔 때만 줄 색을 다시 칠한다 */
  private seat(x: number, z: number) {
    for (let i = 0; i < POOL; i++) { const f = this.slot[i]; if (f && Math.hypot(f.x - x, f.z - z) > FAR + FARM_R + 40) this.slot[i] = null; }
    for (const f of FARMS) {
      const d = Math.hypot(f.x - x, f.z - z); if (d > FAR + FARM_R || this.slot.includes(f)) continue;
      let i = this.slot.indexOf(null); if (i < 0) { let far = d + 10; for (let j = 0; j < POOL; j++) { const g = this.slot[j]!, e = Math.hypot(g.x - x, g.z - z); if (e > far) { far = e; i = j; } } if (i < 0) continue; } this.slot[i] = f;
      for (let j = 0; j < FARM_BUOYS; j++) { const row = Math.floor(j / (FARM_BUOYS / 5)), lone = hash(f.seed, j, 41) < 0.08 ? 3 : Math.floor(hash(f.seed, row, 43) * ROWS.length); this.buoys.setColorAt(i * FARM_BUOYS + j, this.c.setHex(ROWS[lone])); this.hit[i * FARM_BUOYS + j] = 0; }
      if (this.buoys.instanceColor) this.buoys.instanceColor.needsUpdate = true;
    }
  }
  /** cx · cz 는 보는 자리, ampAt 은 그 바다의 물결 높이 몫, hulls 는 가까운 배들(FARM_HULL 칸씩), lift 는 큰 파도가 들어 올리는 높이, fast 는 내 배 빠르기 */
  step(cx: number, cz: number, seaT: number, amp: (x: number, z: number) => number, hulls: Float32Array, lift: (x: number, z: number) => number, fast: number, night: number, still: boolean) {
    this.seat(cx, cz); let any = false;
    for (let i = 0; i < POOL; i++) {
      const f = this.slot[i], A = f ? amp(f.x, f.z) : 0, list = f ? this.at[FARMS.indexOf(f)] : null, far = f ? Math.hypot(f.x - cx, f.z - cz) - FARM_R : 1e9, show = !!list && far < FAR; any ||= show;
      for (let j = 0; j < FARM_BUOYS; j++) {
        const n = i * FARM_BUOYS + j; if (!list || !show) { this.m.makeScale(0, 0, 0); this.buoys.setMatrixAt(n, this.m); continue; }
        const b = list[j], d = Math.hypot(b.x - cx, b.z - cz), fade = Math.max(0, Math.min(1, (FAR - d) / (FAR - NEAR))); this.o.fill(0);
        if (d < 120) for (let h = 0; h < hulls.length; h += FARM_HULL) farmPush(b.x, b.z, hulls[h], hulls[h + 1], hulls[h + 2], hulls[h + 3], hulls[h + 4], hulls[h + 5], this.o);
        const x = b.x + this.o[0], z = b.z + this.o[1]; let y = 0, sx = 0, sz = 0;
        for (let w = 0; w < 3; w++) { const W = WAVES[w], K = TAU / W[2], ph = K * (W[0] * x + W[1] * z - W[4] * seaT); y += W[3] * Math.sin(ph); const g = W[3] * K * Math.cos(ph); sx += g * W[0]; sz += g * W[1]; }
        if (this.o[2] > 0.3 && this.hit[n] <= 0 && fast > 5 && !still) { this.hit[n] = 1; this.splash(x, z); } else if (this.o[2] < 0.02) this.hit[n] = 0;
        this.p.set(x, y * A + 0.1 - this.o[2] + (d < 200 ? lift(x, z) : 0), z); this.e.set(sz * A * 1.6 + b.tilt * 0.6, b.ph, -sx * A * 1.6 + b.tilt); this.k.setScalar(b.s * fade); this.buoys.setMatrixAt(n, this.m.compose(this.p, this.q.setFromEuler(this.e), this.k));
      }
      for (let j = 0; j < FARM_FLAGS; j++) {
        const n = i * FARM_FLAGS + j; if (!f || !show) { this.m.makeScale(0, 0, 0); this.flags.setMatrixAt(n, this.m); this.lights.setMatrixAt(n, this.m); continue; }
        const b = this.poles[FARMS.indexOf(f)][j], d = Math.hypot(b.x - cx, b.z - cz), fade = Math.max(0, Math.min(1, (FAR - d) / (FAR - NEAR))); this.o.fill(0);
        if (d < 120) for (let h = 0; h < hulls.length; h += FARM_HULL) farmPush(b.x, b.z, hulls[h], hulls[h + 1], hulls[h + 2], hulls[h + 3], hulls[h + 4], hulls[h + 5], this.o);
        const x = b.x + this.o[0], z = b.z + this.o[1]; let y = 0, sx = 0, sz = 0;
        for (let w = 0; w < 3; w++) { const W = WAVES[w], K = TAU / W[2], ph = K * (W[0] * x + W[1] * z - W[4] * seaT); y += W[3] * Math.sin(ph); const g = W[3] * K * Math.cos(ph); sx += g * W[0]; sz += g * W[1]; }
        this.p.set(x, y * A - this.o[2] * 0.4 + (d < 200 ? lift(x, z) : 0), z); this.e.set(sz * A * 2.2 - this.o[1] * 0.12, j * 1.3 + f.seed, -sx * A * 2.2 + this.o[0] * 0.12); this.k.setScalar(fade); this.flags.setMatrixAt(n, this.m.compose(this.p, this.q.setFromEuler(this.e), this.k));
        this.p.y += 3.6; this.lights.setMatrixAt(n, this.m.compose(this.p, this.q, this.k.setScalar(night > 0.05 ? fade * (1 + d * 0.012) : 0)));
      }
    }
    for (const o of [this.buoys, this.flags, this.lights]) { o.visible = any; o.count = any ? (o === this.buoys ? POOL * FARM_BUOYS : POOL * FARM_FLAGS) : 0; if (any) o.instanceMatrix.needsUpdate = true; }
    this.lights.visible = any && night > 0.05; this.glow.opacity = night * (0.55 + 0.45 * Math.max(0, Math.sin(seaT * TAU / 3)));
  }
  /** 처음 다가간 순간 셰이더를 짜느라 멈추지 않게 — 숨은 채로는 안 짜여서 잠깐 켠다 */
  warm(bake: (o: T.Object3D) => void) { for (const o of [this.buoys, this.flags, this.lights]) { const was = o.visible; o.visible = true; bake(o); o.visible = was; } }
  dispose() { for (const o of [this.buoys, this.flags, this.lights]) { o.geometry.dispose(); (o.material as T.Material).dispose(); o.dispose(); } }
}
