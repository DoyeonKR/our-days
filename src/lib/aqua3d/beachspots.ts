/** 해변 쉼터 나누기(2026-12-29) — 뭍에 오르는 동물마다 몸 크기만큼의 제자리를 한 번에 정한다.
 *  예전엔 무리마다 '몇 번째 무리인가'로 자리를 정하고 서로의 크기를 보지 않았다. 가족이 셋째 짝부터 같은 점으로 잘리고, 큰바다사자 여섯 옆에 물범 다섯이 겹쳐 누웠다.
 *  60장/초로 재면 뭍에 있는 동물의 55 ~ 68% 가 겹쳐 있었다(50마리 수조).
 *  같은 구성이면 늘 같은 자리다(난수 · 시계 없음 — 두 기기가 같은 해변을 본다). 먼저 들어온 무리(작은 id)부터 놓아서, 새 동물이 와도 있던 동물의 자리는 그대로다. import 없음. */

/** half — 몸 가운데에서 비켜야 하는 거리(누운 몸은 몸길이의 0.42, 서서 걷는 펭귄은 0.3) */
export type SpotFish = { id: number; L: number; half: number; /** 무리 대장 id */ leader: number; /** 무리 안 순번(0 = 대장) */ slot: number };
export type Spot = SpotFish & { x: number; z: number };
/** 마른 모래(월드) — 몸길이마다 다르다 */
export type SpotArea = { xMin: (z: number) => number; xMax: number; zMin: number; zMax: number };
/** 두 몸 사이에 더 두는 틈(월드) */
const GAP = 0.25, ANGLES = 24, RINGS = 7;

export function layoutSpots(fish: readonly SpotFish[], area: (L: number) => SpotArea, home: (share: number, L: number) => [number, number]): Map<number, Spot> {
  const out = new Map<number, Spot>(), placed: Spot[] = [], groups = new Map<number, SpotFish[]>();
  for (const f of fish) { const g = groups.get(f.leader); if (g) g.push(f); else groups.set(f.leader, [f]); }
  // 가장 좁은 이웃과의 틈(월드) — 0 이상이면 안 겹친다
  const room = (x: number, z: number, half: number, more: readonly Spot[]) => { let m = 1e9; for (const list of [placed, more]) for (const q of list) m = Math.min(m, Math.hypot(q.x - x, q.z - z) - q.half - half - GAP); return m; };
  const inside = (a: SpotArea, x: number, z: number) => z >= a.zMin && z <= a.zMax && x >= a.xMin(z) - 1e-6 && x <= a.xMax + 1e-6;
  [...groups.keys()].sort((p, q) => p - q).forEach((leader, share) => {
    const members = groups.get(leader)!.slice().sort((p, q) => p.slot - q.slot || p.id - q.id), head = members[0], a = area(head.L), [hx, hz] = home(share, head.L);
    // 한 무리 놓아 보기 — 대장을 (x, z)에 두고 나머지는 대장에게서 가장 가까운 빈자리에. 돌려주는 값은 [모자란 틈, 가족이 퍼진 거리]
    const lay = (x: number, z: number, into: Spot[]): [number, number] => {
      into.length = 0; into.push({ ...head, x, z }); let short = Math.max(0, -room(x, z, head.half, [])), wide = 0;
      for (let i = 1; i < members.length; i++) {
        const m = members[i], am = area(m.L), d0 = head.half + m.half + GAP, turn = (m.slot % 2 ? 1 : -1) * Math.PI / 2; let best: [number, number, number] | null = null, bx = x, bz = z, bs = -1e9;
        for (let r = 0; r < RINGS && !best; r++) for (let k = 0; k < ANGLES; k++) {
          // 옆자리부터 — 앞뒤로 나란히 눕는다(물가로 가는 길을 서로 덜 막는다)
          const w = turn + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (2 * Math.PI / ANGLES), d = d0 + r * m.half * 0.6, px = x + Math.cos(w) * d, pz = z + Math.sin(w) * d; if (!inside(am, px, pz)) continue;
          const free = room(px, pz, m.half, into); if (free >= -1e-6) { best = [px, pz, d]; break; } if (free > bs) { bs = free; bx = px; bz = pz; }
        }
        if (best) { into.push({ ...m, x: best[0], z: best[1] }); wide = Math.max(wide, best[2]); } else { short += bs > -1e8 ? -bs : m.half * 2; into.push({ ...m, x: bx, z: bz }); wide = 1e3; }
      }
      return [short, wide];
    };
    // 예전 자리(황금비로 흩어 놓은 자리)를 먼저 보고, 좁으면 거기서 가까운 곳부터 넓혀 간다
    const cand: [number, number, number][] = [[hx, hz, 0]], stepZ = Math.max(0.6, head.half * 0.6), stepX = stepZ * 1.2;
    for (let z = a.zMin; z <= a.zMax + 1e-6; z += stepZ) for (let x = a.xMin(z); x <= a.xMax + 1e-6; x += stepX) cand.push([x, z, Math.hypot(x - hx, (z - hz) * 1.3)]);
    cand.sort((p, q) => p[2] - q[2]);
    let best: Spot[] = [], cost = Infinity; const tight = members.length > 1 ? (head.half + Math.max(...members.slice(1).map((m) => m.half)) + GAP) * (members.length > 7 ? 2.2 : 1.45) : 0, tryIt: Spot[] = [];
    for (const [x, z, d] of cand) {
      if (room(x, z, head.half, []) < -1e-6 && cost < 1e6) continue;
      const [short, wide] = lay(x, z, tryIt), c = short * 40 + Math.max(0, wide - tight) * 3 + d * 0.5; if (c < cost) { cost = c; best = tryIt.slice(); }
      if (cost <= d * 0.5) break; // 더 먼 곳은 이보다 나을 수 없다
    }
    for (const s of best) { placed.push(s); out.set(s.id, s); }
  });
  return out;
}

/** 걷는 길이 피해 갈 남의 자리 — stop 은 그 안에서 멈추지 않는 거리, pass 는 스쳐 지나가도 되는 거리 */
export type Avoid = { x: number; z: number; stop: number; pass: number };
/** (x0,z0) → (x1,z1) 로 걸어가 멈출 때 남의 자리를 얼마나 침범하나(0 = 안 한다) */
export function strayCost(list: readonly Avoid[] | undefined, x0: number, z0: number, x1: number, z1: number): number {
  if (!list) return 0; const dx = x1 - x0, dz = z1 - z0, dd = dx * dx + dz * dz; let c = 0;
  for (const q of list) {
    const end = Math.hypot(q.x - x1, q.z - z1); if (end < q.stop) c += 1 + 2 * (1 - end / q.stop);
    const u = dd > 1e-9 ? Math.max(0, Math.min(1, ((q.x - x0) * dx + (q.z - z0) * dz) / dd)) : 0, d = Math.hypot(q.x - x0 - dx * u, q.z - z0 - dz * u); if (d < q.pass) c += 0.6 + (1 - d / q.pass);
  }
  return c;
}
