/* 폴스만 앞바다를 건너는 펭귄 떼(2026-12-31) — 볼더스에서 나온 아프리카펭귄이 물 위로 낮게 튀어 오르며 숨을 쉬고 헤엄쳐 지나간다(돌고래처럼 높이 뛰지 않는다).
 * 언제 · 어느 길로 지나는지는 서버 시각으로 정해 모두의 화면에서 같다. 모델은 섬 가까이 갔을 때만 받는다(scene). */
import type * as T from "three";
import { capeXZ } from "../capeland.ts";
import type { Place } from "../voyage.ts";
export type RaftBird = { root: T.Group; move: (time: number, effort: number) => void };
export const RAFT = { n: 5, slot: 44, life: 19, speed: 4.6, hop: 1.35, air: 0.34, high: 0.5 };
const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export type RaftSpot = { u: number; v: number; y: number; tilt: number; dir: number; air: boolean; k: number };
/** 순수 — 그 순간 i 번째 펭귄이 어디에 있나. 지나가는 때가 아니면 null. y 는 물낯에서의 높이 */
export function raftAt(now: number, i: number): RaftSpot | null {
  const sec = now / 1000, slot = Math.floor(sec / RAFT.slot), at = sec - slot * RAFT.slot - h(slot, 1) * (RAFT.slot - RAFT.life), side = h(slot, 2) < 0.5 ? -1 : 1, lag = i * 0.3 + h(slot * 7 + i, 3) * 0.24, w = at - lag; if (w < 0 || w > RAFT.life - 2) return null;
  const run = (RAFT.life - 2) * RAFT.speed, d = w * RAFT.speed - run / 2, lane = 180 + h(slot, 4) * 10, bend = Math.sin(d * 0.05 + slot) * 2.4, p = ((w + h(slot + i * 13, 5) * RAFT.hop) % RAFT.hop) / RAFT.hop, air = p < RAFT.air, k = air ? p / RAFT.air : (p - RAFT.air) / (1 - RAFT.air);
  /* 물에 들어간 동안은 얕게 잠겨 달린다 — 처음과 끝은 깊은 데서 떠오르고 깊은 데로 사라진다 */
  const edge = Math.min(1, w / 1.6, (RAFT.life - 2 - w) / 1.6), y = (air ? Math.sin(k * Math.PI) * RAFT.high : -0.1 - Math.sin(k * Math.PI) * 0.42) - (1 - edge) * 1.6;
  return { u: lane + bend + (i % 2 ? 1 : -1) * (0.5 + i * 0.32), v: side * d, y, tilt: air ? Math.cos(k * Math.PI) * 0.6 : -Math.cos(k * Math.PI) * 0.35, dir: side, air: air && edge > 0.9, k };
}
export class PenguinRaft {
  birds: RaftBird[] = []; private p: Place; private was: boolean[] = []; private a: [number, number] = [0, 0]; private burst: (x: number, z: number) => void;
  constructor(p: Place, burst: (x: number, z: number) => void) { this.p = p; this.burst = burst; }
  step(now: number, t: number, yAt: (x: number, z: number) => number, boat: { x: number; z: number; r: number }) {
    /* 섬에서 멀면 그리지 않는다 — 다른 낚시터에서도 보이지 않는 다섯 마리를 그리고 있었다 */
    const far = Math.hypot(boat.x - this.p.x, boat.z - this.p.z) > this.p.r + 320;
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i], s = far ? null : raftAt(now, i); b.root.visible = !!s; if (!s) { this.was[i] = false; continue; }
      const [x, z] = this.a = capeXZ(this.p.face, s.u, s.v), wx = this.p.x + x, wz = this.p.z + z, gap = Math.hypot(wx - boat.x, wz - boat.z) - boat.r, dive = Math.min(1, Math.max(0, (3.4 - gap) / 2)); /* 배를 만나면 밑으로 지난다 */
      const [fx, fz] = capeXZ(this.p.face, 0, s.dir), yaw = -Math.atan2(fz, fx); b.root.position.set(wx, yAt(wx, wz) + s.y - dive * 2.2, wz); b.root.rotation.set(0, yaw, s.tilt, "YZX"); b.move(t, s.air ? 0.35 : 1.2);
      if (s.air !== this.was[i] && dive < 0.2) this.burst(wx, wz); this.was[i] = s.air;
    }
  }
}
