/** 수조 하나의 물(2026-12-16) — flow.ts(계산) · ocean.ts(화면에 잇기)를 scene 이 쓰기 쉽게 묶는다. scene 은 크기를 알리고(fit) · 물풀 자리를 알리고(plants) · 프레임마다 한 번 흘린다(tick).
 *  물고기의 자리는 읽기만 한다. 물살에 흔들려 보이는 몫(nudge)은 그린 자리에만 더하고 길로 돌려보내지 않는다 — 두 폰이 같은 길을 본다. */
import { makeFlow, type Flow, type FlowBodies, type FlowBox } from "./flow.ts";
import { openOcean, pickPushers, type Ocean } from "./ocean.ts";

type P3 = { x: number; y: number; z: number };
export type WaterBody = { id: number; at: P3; dir: P3; length: number; /** 물살에 실리는 정도(해파리 1 · 물고기 0.35 · 바닥 · 땅 0) */ loose: number };
export type TankWater = {
  flow: () => Flow | null;
  /** 수조 크기 · 모래 · 터널이 바뀌었다 — key 가 같으면 아무것도 안 한다 */
  fit: (key: string, box: FlowBox, blocked: (x: number, y: number, z: number) => boolean) => void;
  plants: (spots: readonly { x: number; y: number; z: number; h: number; r: number }[]) => void;
  begin: () => void; body: (b: WaterBody) => void;
  /** 한 프레임 — 물을 흘리고 물풀 그림을 올린다 */
  tick: (dt: number, time: number) => void;
  /** 그 물고기가 물살에 밀린 몫(월드) — 없으면 0. out 에 더하지 않고 채운다 */
  nudge: (id: number, out: P3) => P3;
  dispose: () => void;
};

/** 물살에 밀리는 폭의 상한 — 몸길이의 이만큼 · 되돌아오는 박자 */
const NUDGE_MAX = 0.22, NUDGE_W = 1.7, NUDGE_Z = 0.55;

export function makeTankWater(): TankWater {
  let flow: Flow | null = null, ocean: Ocean | null = null, key = "", spots = new Float32Array(0), spotN = 0, n = 0, cap = 32;
  let pos = new Float32Array(cap * 3), vel = new Float32Array(cap * 3), dir = new Float32Array(cap * 3), len = new Float32Array(cap), loose = new Float32Array(cap), ids = new Int32Array(cap);
  type Rider = { x: number; y: number; z: number; ox: number; oy: number; oz: number; vx: number; vy: number; vz: number; seen: number };
  const riders = new Map<number, Rider>(), out = new Float32Array(3); let round = 0;
  const bodies: FlowBodies = { positions: pos, velocity: vel, heading: dir, lengths: len, count: 0 };
  const grow = () => { cap *= 2; const g = (a: Float32Array, k: number) => { const b = new Float32Array(cap * k); b.set(a); return b; }; pos = g(pos, 3); vel = g(vel, 3); dir = g(dir, 3); len = g(len, 1); loose = g(loose, 1); const i = new Int32Array(cap); i.set(ids); ids = i; bodies.positions = pos; bodies.velocity = vel; bodies.heading = dir; bodies.lengths = len; };
  return {
    flow: () => flow,
    fit(next, box, blocked) {
      if (next === key) return; key = next; ocean?.dispose(); flow = makeFlow(box); flow.setSolid(blocked); ocean = openOcean(flow); riders.clear();
    },
    plants(list) { spotN = list.length; if (spots.length < spotN * 5) spots = new Float32Array(spotN * 5); list.forEach((s, i) => spots.set([s.x, s.y, s.z, s.h, s.r], i * 5)); },
    begin() { n = 0; round++; },
    body(b) { if (n >= cap) grow(); const k = n * 3; pos[k] = b.at.x; pos[k + 1] = b.at.y; pos[k + 2] = b.at.z; dir[k] = b.dir.x; dir[k + 1] = b.dir.y; dir[k + 2] = b.dir.z; len[n] = b.length; loose[n] = b.loose; ids[n] = b.id; n++; },
    tick(dt, time) {
      bodies.count = n; if (!flow || !ocean) return;
      for (let i = 0; i < n; i++) {
        const k = i * 3, x = pos[k], y = pos[k + 1], z = pos[k + 2]; let r = riders.get(ids[i]);
        if (!r) { r = { x, y, z, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, seen: round }; riders.set(ids[i], r); vel[k] = vel[k + 1] = vel[k + 2] = 0; }
        else if (dt > 0) {
          const jump = Math.hypot(x - r.x, y - r.y, z - r.z) / dt, ok = jump < 12 + len[i] * 4 ? 1 / dt : 0; // 자리가 통째로 옮겨진 프레임(수조가 커짐 · 장면 전환)은 물을 밀지 않는다
          vel[k] = (x - r.x) * ok; vel[k + 1] = (y - r.y) * ok; vel[k + 2] = (z - r.z) * ok;
        } else vel[k] = vel[k + 1] = vel[k + 2] = 0;
        r.x = x; r.y = y; r.z = z; r.seen = round;
      }
      if (riders.size > n) for (const [id, r] of riders) if (r.seen !== round) riders.delete(id);
      const steps = flow.step(dt, time, bodies);
      // 다른 몸이 일으킨 물살에 흔들리는 몫 — 제 몸이 만든 물살은 뺄 수 없어, 제 앞(머리 쪽)이 아니라 옆 · 위아래로 미는 몫만 쓴다
      if (dt > 0) for (let i = 0; i < n; i++) {
        const r = riders.get(ids[i])!, k = i * 3, L = len[i], g = loose[i];
        if (g > 0) { flow.wake(r.x, r.y, r.z, out); const along = out[0] * dir[k] + out[1] * dir[k + 1] + out[2] * dir[k + 2], small = Math.min(1, 1.6 / Math.max(0.2, L)); for (let c = 0; c < 3; c++) out[c] = (out[c] - along * dir[k + c]) * g * small; } else out[0] = out[1] = out[2] = 0;
        const h = Math.min(dt, 0.05), w2 = NUDGE_W * NUDGE_W, d2 = 2 * NUDGE_Z * NUDGE_W, lim = NUDGE_MAX * L;
        r.vx += (out[0] * 2.4 - w2 * r.ox - d2 * r.vx) * h; r.vy += (out[1] * 2.4 - w2 * r.oy - d2 * r.vy) * h; r.vz += (out[2] * 2.4 - w2 * r.oz - d2 * r.vz) * h;
        r.ox += r.vx * h; r.oy += r.vy * h; r.oz += r.vz * h; const m = Math.hypot(r.ox, r.oy, r.oz); if (m > lim) { const s = lim / m; r.ox *= s; r.oy *= s; r.oz *= s; }
      }
      if (steps) ocean.upload();
      pickPushers(spots, spotN, pos, dir, len, n);
    },
    nudge(id, o) { const r = riders.get(id); o.x = r?.ox ?? 0; o.y = r?.oy ?? 0; o.z = r?.oz ?? 0; return o; },
    dispose() { ocean?.dispose(); ocean = null; flow = null; key = ""; riders.clear(); },
  };
}
