/** 항구 돌 부두의 자리(2026-12-31) — 그림(voyage3d/islands)과 부딪힘(scene 의 물 깊이)이 같은 벽을 쓴다. 섬 표에서만 정해져 모든 폰이 같다.
 * 땅(groundAt)은 풀밭 끝에서 뚝 떨어져 그 앞에 세운 벽을 뱃머리가 뚫고 들어갔다 — 내 배가 볼 때만 벽까지를 땅으로 친다. 모두 순수 함수 */
import { placeHeight, placeOf, type Place } from "./voyage.ts";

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
/** 내 배가 보는 부두 — 벽 안이면 땅 높이, 아니면 -Infinity. hx · hz 는 뱃머리 방향, len · beam 은 배 크기: 깊이를 재는 점(앞뒤 0.42)보다 뱃머리 · 옆구리가 더 나온 만큼 벽을 미리 닿은 것으로 친다 */
export function quayGround(x: number, z: number, hx: number, hz: number, len: number, beam: number): number {
  for (const key of KEYS) {
    const q = quayLine(key); if (!q) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d > 130 || d < 20) continue;
    const c = Math.min(1, Math.abs((dx * hx + dz * hz) / d)), pad = c * len * 0.08 + Math.sqrt(1 - c * c) * beam * 0.5; const deep = quayInside(q, x, z, 1 + beam * 0.5) + pad; if (deep > 0) return QUAY_Y + deep; /* 깊을수록 높게 — 평평하면 어느 쪽으로 밀어낼지 몰라 미끄러져 뚫었다 */
  }
  return -Infinity;
}
