/** 항구 돌 부두의 자리(2026-12-31) — 그림(voyage3d/islands)과 부딪힘(scene 의 물 깊이)이 같은 벽을 쓴다. 섬 표에서만 정해져 모든 폰이 같다.
 * 나무 부두 · 방파제 · 묶인 배도 여기서 자리를 정한다. 땅(groundAt)은 풀밭 끝에서 뚝 떨어져 그 앞에 세운 벽을 뱃머리가 뚫고 들어갔다 — 내 배가 볼 때만 벽까지를 땅으로 친다. 모두 순수 함수 */
import { groundAt, placeHeight, placeOf, type Place } from "./voyage.ts";

/** 부두 윗면 높이(m) */
export const QUAY_Y = 2.34;
/** 섬이 보는 쪽(face)에서 잰 [왼쪽 끝, 오른쪽 끝](rad) · 벽에 댄 배의 자리(0 ~ 1) */
const QUAYS: Readonly<Record<string, { span: readonly [number, number]; fleet: readonly number[] }>> = {
  home: { span: [-0.72, 0.8], fleet: [0.72] }, harbor: { span: [-1.25, 1.25], fleet: [0.3, 0.68, 0.86] }, starsea: { span: [-1.05, 1.05], fleet: [0.3, 0.68, 0.86] },
};
export type QuayLine = { x: number; z: number; a0: number; a1: number; n: number; /** 칸 끝마다 벽까지의 반지름(m) */ edge: readonly number[]; fleet: readonly number[] };
/** 물가까지의 반지름 — 섬 그림의 rim 과 같은 식 */
const rimAt = (p: Place, a: number) => { let r = p.r * 0.2; while (r < p.r * 1.4 && placeHeight(p, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) > 0.35) r += 1; return r; };
const lines = new Map<string, QuayLine | null>();
export function quayLine(key: string): QuayLine | null {
  const had = lines.get(key); if (had !== undefined) return had; const p = placeOf(key), q = QUAYS[key]; if (!p || !q) { lines.set(key, null); return null; }
  const [from, to] = q.span, n = Math.max(6, Math.round((to - from) * 10.5)), a0 = p.face + from, a1 = p.face + to, raw: number[] = [], edge: number[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; raw.push(Math.max(rimAt(p, a - 0.045), rimAt(p, a), rimAt(p, a + 0.045))); }
  for (let i = 0; i <= n; i++) edge.push(Math.max(raw[i] + 1.4, (raw[Math.max(0, i - 1)] + raw[i] * 2 + raw[Math.min(n, i + 1)]) / 4 + 2));
  const out = { x: p.x, z: p.z, a0, a1, n, edge, fleet: q.fleet }; lines.set(key, out); return out;
}
/** 벽 안쪽으로 들어온 깊이(m) — 물 위면 음수, 부두가 없는 쪽이면 -Infinity(side 는 양 끝에서 더 봐 줄 폭). 벽에 댄 배의 자리는 그만큼 튀어나온 것으로 친다 */
export function quayInside(q: QuayLine, x: number, z: number, side = 0): number {
  const dx = x - q.x, dz = z - q.z, mid = (q.a0 + q.a1) / 2, a = Math.atan2(dz, dx), d = a - mid - Math.PI * 2 * Math.round((a - mid) / (Math.PI * 2)), t = (d + (q.a1 - q.a0) / 2) / (q.a1 - q.a0);
  const arc = (q.a1 - q.a0) * Math.hypot(dx, dz), over = Math.max(-t, t - 1) * arc; if (over > side) return -Infinity; const u = Math.max(0, Math.min(1, t)) * q.n, i = Math.min(q.n - 1, Math.floor(u)), r = q.edge[i] + (q.edge[i + 1] - q.edge[i]) * (u - i); let berth = 0;
  for (const f of q.fleet) berth = Math.max(berth, 4.2 * Math.max(0, Math.min(1, (7.5 - Math.abs(t - f) * (q.a1 - q.a0) * r) / 2.5)));
  return r + 0.4 + berth - Math.hypot(dx, dz);
}
const KEYS = Object.keys(QUAYS);

/** 항구 앞에 서 있는 것들 — 그림(voyage3d/islands)이 같은 자리를 쓴다. 섬 가운데가 (0, 0) */
export const PIER_LEN = 25;
/** 방파제 줄(끝에 등대) — side 1 은 오른쪽, -1 은 왼쪽 */
export const moleLine = (p: Place, side: 1 | -1): [number, number][] => Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = p.face + side * (0.95 - t * 0.5), r = p.r * 0.7 + t * 58; return [Math.cos(a) * r, Math.sin(a) * r]; });
/** 방파제가 선 쪽 — 우리 섬은 한쪽만 */
export const moleSides = (p: Place): (1 | -1)[] => p.biome === "home" ? [1] : [1, -1];
/** 나무 부두에 맨 배 — out 은 부두 뿌리에서 바다로(m), side 는 부두의 어느 쪽 */
export const pierBoats = (p: Place): { out: number; side: 1 | -1 }[] => p.biome === "home" ? [{ out: 6.4, side: -1 }] : [{ out: 6.4, side: -1 }, { out: 10, side: 1 }];
/** 별바다 앞에 떠 있는 오징어배 */
export const squidBoats = (p: Place): { x: number; z: number; turn: number }[] => p.biome !== "squid" ? [] : [0, 1, 2, 3].map((i) => { const a = p.face + 0.75 + i * 0.45, d = p.r + 58 + i * 14; return { x: Math.cos(a) * d, z: Math.sin(a) * d, turn: i * 1.7 }; });

/** 단단한 막대 — 두 끝과 굵기(m). 부두 · 방파제 · 묶인 배를 모두 이걸로 친다(2026-12-31 — 돌벽만 막혀 있어 부두와 방파제를 배가 그대로 뚫고 지나갔다) */
type Bar = { x0: number; z0: number; x1: number; z1: number; r: number };
const bars = new Map<string, { x: number; z: number; far: number; list: Bar[] }>();
function harbour(key: string) {
  const had = bars.get(key); if (had) return had; const p = placeOf(key)!, fx = Math.cos(p.face), fz = Math.sin(p.face), root = rimAt(p, p.face) - 3, list: Bar[] = [];
  const along = (o0: number, o1: number, side: number, r: number) => list.push({ x0: p.x + fx * o0 - fz * side, z0: p.z + fz * o0 + fx * side, x1: p.x + fx * o1 - fz * side, z1: p.z + fz * o1 + fx * side, r });
  along(root, root + PIER_LEN - 1.5, 0, 1.5);
  // 부두와 배 사이 틈(2m)까지 메운다 — 뱃머리가 그 틈에 끼지 않게
  for (const b of pierBoats(p)) along(root + b.out - 1.3, root + b.out + 1.3, b.side * 3.6, 2.2);
  for (const side of moleSides(p)) {
    const pts = moleLine(p, side);
    for (let i = 0; i < 12; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * side, nz = (bx - ax) / l * side; list.push({ x0: p.x + ax + nx, z0: p.z + az + nz, x1: p.x + bx + nx, z1: p.z + bz + nz, r: 3.1 }); }
    list.push({ x0: p.x + pts[12][0], z0: p.z + pts[12][1], x1: p.x + pts[12][0], z1: p.z + pts[12][1], r: 3.6 });
  }
  for (const b of squidBoats(p)) { const c = Math.cos(b.turn) * 3.9, d = -Math.sin(b.turn) * 3.9; list.push({ x0: p.x + b.x - c, z0: p.z + b.z - d, x1: p.x + b.x + c, z1: p.z + b.z + d, r: 1.9 }); }
  const out = { x: p.x, z: p.z, far: 24 + Math.max(...list.map((b) => Math.max(Math.hypot(b.x0 - p.x, b.z0 - p.z), Math.hypot(b.x1 - p.x, b.z1 - p.z)))), list }; bars.set(key, out); return out;
}
/** 부두 · 방파제 · 묶인 배 안으로 들어온 깊이(m) — 밖이면 음수나 -Infinity. 뱃머리 방향 hx · hz 가 (0, 0)이면 side 만큼 넉넉히 본다(길 짜기) */
export function harbourInside(x: number, z: number, hx: number, hz: number, len: number, side: number): number {
  let deep = -Infinity;
  for (const key of KEYS) {
    const h = harbour(key), ox = x - h.x, oz = z - h.z; if (ox * ox + oz * oz > h.far * h.far) continue;
    for (const b of h.list) {
      const ex = b.x1 - b.x0, ez = b.z1 - b.z0, u = Math.max(0, Math.min(1, ((x - b.x0) * ex + (z - b.z0) * ez) / (ex * ex + ez * ez || 1))), nx = x - b.x0 - ex * u, nz = z - b.z0 - ez * u, d = Math.sqrt(nx * nx + nz * nz); if (d > b.r + len * 0.08 + side) continue;
      const c = Math.min(1, Math.abs(nx * hx + nz * hz) / (d || 1)); deep = Math.max(deep, b.r - d + c * len * 0.08 + Math.sqrt(1 - c * c) * side);
    }
  }
  return deep;
}
/** 길을 짤 때 보는 바다 깊이 — 땅에 돌벽 · 부두 · 방파제 · 묶인 배를 pad(m)만큼 넉넉히 더한 것(자동 이동 · 물길이 항구를 뚫고 지나가지 않게). 길 하나에 십만 번 부르니 항구에서 멀면 바로 땅만 본다 */
export function seaFloor(x: number, z: number, pad = 6): number {
  const g = groundAt(x, z); for (const key of KEYS) { const h = harbour(key), dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz < h.far * h.far) return Math.max(g, quayGround(x, z, 0, 0, 0, pad * 2)); }
  return g;
}
/** 내 배가 보는 부두 — 벽 안이면 땅 높이, 아니면 -Infinity. hx · hz 는 뱃머리 방향, len · beam 은 배 크기: 깊이를 재는 점(앞뒤 0.42)보다 뱃머리 · 옆구리가 더 나온 만큼 벽을 미리 닿은 것으로 친다 */
export function quayGround(x: number, z: number, hx: number, hz: number, len: number, beam: number): number {
  const bar = harbourInside(x, z, hx, hz, len, beam * 0.5); let top = bar > 0 ? QUAY_Y + bar : -Infinity;
  for (const key of KEYS) {
    const q = quayLine(key); if (!q) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d > 130 || d < 20) continue;
    const c = Math.min(1, Math.abs((dx * hx + dz * hz) / d)), pad = c * len * 0.08 + Math.sqrt(1 - c * c) * beam * 0.5; const deep = quayInside(q, x, z, 1 + beam * 0.5) + pad; if (deep > 0) top = Math.max(top, QUAY_Y + deep); /* 깊을수록 높게 — 평평하면 어느 쪽으로 밀어낼지 몰라 미끄러져 뚫었다 */
  }
  return top;
}
