/** 양식장 부표 밭(2026-12-31) — 섬 사이 바다 가운데가 비어 어느 쪽으로 달려도 같은 물이었다. 통영 · 기장 · 거진 앞바다처럼 줄 맞춰 뜬 부표 밭을 섬 옆에 띄운다.
 * 자리는 섬 표에서만 정해져 모든 폰이 같은 밭을 본다. 부딪히지 않는다 — 배가 지나가면 부표가 옆으로 밀리며 물에 잠겼다 떠오른다.
 * 모두 순수 함수 — 화면 · three.js 를 모른다 */
import { PLACES, WORLD_R, groundAt, hash, placeOf, startPose, zoneOf } from "./voyage.ts";

/** 한 밭 — 줄 수 · 한 줄의 부표 수 · 부표 사이 · 줄 사이(m) */
export const FARM = { rows: 5, cols: 17, gap: 5.2, lane: 13 } as const;
export const FARM_BUOYS = FARM.rows * FARM.cols, FARM_FLAGS = 4;
export type Farm = { x: number; z: number; /** 줄이 뻗는 방향 */ a: number; seed: number };
/** 가운데서 가장 먼 부표까지(m) */
export const FARM_R = Math.hypot((FARM.cols - 1) * FARM.gap, (FARM.rows - 1) * FARM.lane) / 2 + 2;
/** [섬, 섬이 보는 쪽에서 잰 각, 물가에서 더 나간 거리] — 낚시 자리 · 부두 앞은 비운다. 자리가 얕거나 다른 섬에 붙으면 그 밭은 없다 */
const SITES: readonly (readonly [string, number, number])[] = [
  ["harbor", 1.35, 70], ["harbor", 2.2, 78], ["harbor", -1.6, 74], ["home", -1.5, 78], ["home", 2.1, 82], ["palace", 1.5, 76], ["palace", -1.4, 80],
  ["reef", 1.6, 78], ["starsea", -1.5, 80], ["starsea", 1.7, 76], ["ocean", 1.8, 84],
];
/** 부표 하나의 자리(밭 가운데 기준) — 줄마다 조금 휘고 하나하나 조금씩 어긋난다 */
export function farmBuoy(f: Farm, i: number): { x: number; z: number; row: number } {
  const row = Math.floor(i / FARM.cols), col = i % FARM.cols, u = (col - (FARM.cols - 1) / 2) * FARM.gap + (hash(f.seed, i, 7) - 0.5) * 1.3, bow = Math.sin((col / (FARM.cols - 1)) * Math.PI) * (hash(f.seed, row, 3) - 0.5) * 5;
  const v = (row - (FARM.rows - 1) / 2) * FARM.lane + bow + (hash(f.seed, i, 9) - 0.5) * 0.9, c = Math.cos(f.a), s = Math.sin(f.a);
  return { x: f.x + u * c - v * s, z: f.z + u * s + v * c, row };
}
/** 네 귀퉁이 깃발 부표 */
export function farmFlag(f: Farm, i: number): { x: number; z: number } {
  const u = (i % 2 ? 1 : -1) * ((FARM.cols - 1) / 2 * FARM.gap + 4), v = (i < 2 ? 1 : -1) * ((FARM.rows - 1) / 2 * FARM.lane), c = Math.cos(f.a), s = Math.sin(f.a);
  return { x: f.x + u * c - v * s, z: f.z + u * s + v * c };
}
export const FARMS: readonly Farm[] = SITES.flatMap(([key, da, out], n) => {
  const p = placeOf(key); if (!p) return []; const a = p.face + da, r = p.r + out, f: Farm = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, a: a + Math.PI / 2 + (hash(n, 4, 21) - 0.5) * 0.3, seed: 700 + n * 13 };
  if (Math.hypot(f.x, f.z) > WORLD_R - 160) return [];
  for (let i = 0; i < FARM_BUOYS; i++) { const b = farmBuoy(f, i); if (groundAt(b.x, b.z) > -5) return []; }
  const home = startPose(p.key); if (Math.hypot(home.x - f.x, home.z - f.z) < FARM_R + 16) return [];
  return PLACES.some((q) => { const z = zoneOf(q); return Math.hypot(z.x - f.x, z.z - f.z) < FARM_R + z.r + 6; }) ? [] : [f];
});

/** 배에 밀린 부표 — [옆으로 밀린 x, z, 잠긴 깊이(m)] 를 out 에 더한다. 뱃머리에서 갈라져 옆구리를 타고 뒤에서 제자리로 돌아온다. cx · cz 는 뱃머리 방향 */
export function farmPush(bx: number, bz: number, hx: number, hz: number, cx: number, cz: number, half: number, beam: number, out: Float32Array): void {
  if (half <= 0) return; const dx = bx - hx, dz = bz - hz, tail = 9 + half * 0.5; if (Math.abs(dx) + Math.abs(dz) > (half + tail) * 1.5) return;
  const u = dx * cx + dz * cz, v = -dx * cz + dz * cx; if (u > half + 1.2 || u < -half - tail) return;
  // 뱃머리는 뾰족하게, 뒤는 물살이 닫히듯
  const shape = u > half * 0.35 ? Math.max(0, Math.min(1, (half + 1.2 - u) / (half * 0.65 + 1.2))) : u > -half ? 1 : Math.max(0, 1 + (u + half) / tail), wall = (beam + 0.75) * (u > -half ? Math.sqrt(shape) : shape);
  const over = wall - Math.abs(v); if (over <= 0) return; const side = v < 0 ? -1 : 1, push = over * side;
  out[0] += -cz * push; out[1] += cx * push; out[2] += Math.min(0.75, over * 0.42) * (u > -half ? 1 : 0.6 + 0.4 * Math.cos((u + half) * 1.1));
}
