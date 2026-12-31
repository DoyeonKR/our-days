/* 앞바다의 주인(2026-12-17) — 주인이 나와 있는 낚시터에 가까이 가면 큰 그림자가 맴돌다 가끔 크게 뛰어오른다. 도전은 닻을 내린 뒤(VoyageGame 의 '주인' 단추).
 * 몸은 수조와 같은 모델이다 — 주인 전용(public/aqua/models/boss)이 있으면 그것, 없으면 그 종. 한 번에 가장 가까운 한 마리만 받아 그린다. */
import * as T from "three";
import type { GlbLibrary } from "../aqua3d/glb.ts";
import { bossLookOf } from "../aqua3d/bosslook.ts";
import { groundAt, placeOf, zoneOf } from "../voyage.ts";
import type { Spray } from "./fx.ts";
import { loopCycle, loopRate } from "./sealoop.ts";

export type BossOut = { place: string; key: string; name: string; family: string; species: string; len: number };
type Wrapped = { root: T.Group; move: (time: number, effort: number) => void };
const SEE = 300, GO = 360;
/** 뛰어오르는 간격 · 한 번 뛰는 시간(초) */
export const LEAP_EVERY = 8.5, LEAP_S = 1.9;
/** 뛰는 한 바퀴 · 맴도는 빠르기 — 바다 시계 한 바퀴(2시간)에 정수 번(2026-12-21 — 그 순간 주인 물고기가 다른 자리로 튀었다). 10.4 → 10.4046초, 0.42 → 0.4198 */
const CYC = loopCycle(LEAP_EVERY + LEAP_S), ORBIT = loopRate(0.42);

/** 맴도는 가운데 — 배와 섬 사이의 물(얕으면 바다 쪽으로 물러난다). 낚시 중이면 낚시꾼이 보는 쪽(yaw) 앞 — 세로 화면은 좁아서 조금만 비켜도 안 보인다 */
export function bossCentre(place: string, boat: { x: number; z: number; yaw: number } | null): { x: number; z: number } {
  const p = placeOf(place)!, z = zoneOf(p), a = boat ?? z, d = Math.hypot(p.x - a.x, p.z - a.z) || 1, ux = boat ? Math.cos(boat.yaw) : (p.x - a.x) / d, uz = boat ? Math.sin(boat.yaw) : (p.z - a.z) / d;
  for (const k of boat ? [20, 17, 14] : [12, 6, 0, -10, -20]) { const x = a.x + ux * k, q = a.z + uz * k; if ([[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].every(([i, j]) => groundAt(x + i, q + j) < -2.6)) return { x, z: q }; }
  return boat ? { x: a.x - ux * 18, z: a.z - uz * 18 } : { x: a.x - ux * 26, z: a.z - uz * 26 };
}

export class SeaBoss {
  root = new T.Group(); private list: BossOut[] = []; private now: { b: BossOut; body: Wrapped | null; kind: "fish" | "boss"; glb: string } | null = null; private shade: T.Mesh; private t = 0; private at = { x: 0, z: 0 }; private prev = 0;
  private lib: GlbLibrary; private wrap: (src: T.Group, family: string, key: string, len: number) => Wrapped; private ready: (o: T.Object3D) => Promise<unknown>; private scrap: (o: T.Object3D) => void; private spray: Spray; private ripple: (x: number, z: number, s?: number) => void;
  constructor(d: { lib: GlbLibrary; wrap: (src: T.Group, family: string, key: string, len: number) => Wrapped; ready: (o: T.Object3D) => Promise<unknown>; /** 다 쓴 몸의 뼈대 · 얼굴 그림을 지운다 */ scrap: (o: T.Object3D) => void; spray: Spray; ripple: (x: number, z: number, s?: number) => void }) {
    this.lib = d.lib; this.wrap = d.wrap; this.ready = d.ready; this.scrap = d.scrap; this.spray = d.spray; this.ripple = d.ripple;
    const g = new T.CircleGeometry(1, 28); g.rotateX(-Math.PI / 2); this.shade = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x03101f, transparent: true, opacity: 0, depthWrite: false })); this.shade.renderOrder = 9; this.shade.visible = false; this.root.add(this.shade);
  }
  set(list: readonly BossOut[]) { this.list = [...list]; if (this.now && !this.list.some((b) => b.key === this.now!.b.key)) this.drop(); }
  private drop() { const n = this.now; this.now = null; this.shade.visible = false; if (!n) return; if (n.body) { this.root.remove(n.body.root); this.scrap(n.body.root); } this.lib.release(n.kind, n.glb); }
  private take(b: BossOut) {
    const model = bossLookOf(b.name, b.species)?.model, me = { b, body: null as Wrapped | null, kind: model ? ("boss" as const) : ("fish" as const), glb: model ?? b.species }; this.now = me; this.at = bossCentre(b.place, null);
    void this.lib.load(me.kind, me.glb).then((src) => { if (!src || this.now !== me) return; const w = this.wrap(src, b.family, b.species, b.len); w.root.visible = false; const show = () => { if (this.now === me) { me.body = w; this.root.add(w.root); } else this.scrap(w.root); /* 그리기 준비가 끝나기 전에 그 바다를 떠났다 */ }; this.ready(w.root).then(show, show); });
  }
  /** fishing — 낚시 중이면 낚시꾼이 보는 방향(라디안), 항해 중이면 null · quiet — 찌가 나가 있거나 물고기를 들고 있는 동안은 숨는다(찌 자리에서 뛰거나 물결을 내면 입질로 보인다) */
  update(dt: number, time: number, s: { x: number; z: number }, fishing: number | null, quiet: boolean, still: boolean, y: (x: number, z: number) => number) {
    let near: BossOut | null = null, low = SEE; for (const b of this.list) { const p = placeOf(b.place)!, z = zoneOf(p), d = Math.hypot(z.x - s.x, z.z - s.z); if (d < low) { low = d; near = b; } }
    if (this.now) { const z = zoneOf(placeOf(this.now.b.place)!); if (Math.hypot(z.x - s.x, z.z - s.z) > GO || (near && near.key !== this.now.b.key)) this.drop(); } if (!this.now && near) this.take(near);
    const n = this.now, m = this.shade.material as T.MeshBasicMaterial; if (!n) return;
    // 자리 · 뛰는 때는 바다 시계(time = seaT)와 낚시터만으로 정한다 — 같은 낚시터의 두 사람이 같은 주인이 같은 때 뛰는 걸 본다(2026-12-19).
    // 찌가 나가 있거나 물고기를 든 동안(quiet)은 뛰는 차례를 건너뛴다(숨는다), 움직임 줄이기면 뛰지 않는다
    this.at = bossCentre(n.b.place, null); void fishing; const cyc = CYC, seed = (n.b.key.length * 7.3) % cyc; this.t = ((time + seed) % cyc + cyc) % cyc;
    const L = n.b.len, a = time * (still ? 0 : ORBIT), R = 6.5, u = (this.t - LEAP_EVERY) / LEAP_S, up = u >= 0 && u <= 1 && !still && !quiet, x = this.at.x + Math.cos(a) * R, z = this.at.z + Math.sin(a) * R, dir = a + Math.PI / 2, sea = y(x, z);
    this.shade.visible = true; m.opacity += ((quiet ? 0 : up ? 0.16 : 0.42) - m.opacity) * Math.min(1, dt * 4); this.shade.position.set(x, sea + 0.05, z); this.shade.rotation.y = -dir; this.shade.scale.set(L * 0.52, 1, L * 0.17);
    if (!up && !quiet && Math.random() < dt * 1.6) this.ripple(x + Math.cos(dir) * L * 0.4, z + Math.sin(dir) * L * 0.4, L * 0.5);
    const b = n.body; if (!b) return; b.root.visible = up; if (!up) { this.prev = 0; return; }
    const h = L * 0.62 + 0.9, py = Math.sin(u * Math.PI) * h - L * 0.18, fx = x + Math.cos(dir) * (u - 0.5) * L * 1.1, fz = z + Math.sin(dir) * (u - 0.5) * L * 1.1; b.root.position.set(fx, sea + py, fz); b.root.rotation.set(Math.sin(u * Math.PI) * 0.35, -dir, Math.cos(u * Math.PI) * 0.95, "YZX"); b.move(time, 1.5);
    if (this.prev < 0.06 && u >= 0.06) { this.spray.breach(fx, fz, Math.cos(dir), Math.sin(dir), L, 0.75); this.spray.sparkle(fx, 1.2, fz, 12, 0xffe07a, 4); this.ripple(fx, fz, L * 0.9); } if (this.prev < 0.93 && u >= 0.93) { this.spray.breach(fx, fz, Math.cos(dir), Math.sin(dir), L, 1.5); this.ripple(fx, fz, L); } if (Math.random() < dt * 40) { const o = (Math.random() - 0.5) * L * 0.7; this.spray.drip(fx + Math.cos(dir) * o, Math.max(0.4, sea + py - L * 0.06), fz + Math.sin(dir) * o + (Math.random() - 0.5) * 0.2, 0.028 + L * 0.002); } this.prev = u;
  }
  /** 확인용 — 지금 뛰게 한다 */
  call() { this.t = LEAP_EVERY; }
  info() { return this.now ? { key: this.now.b.key, body: !!this.now.body, up: this.t > LEAP_EVERY } : null; }
  dispose() { this.drop(); this.shade.geometry.dispose(); (this.shade.material as T.Material).dispose(); }
}
