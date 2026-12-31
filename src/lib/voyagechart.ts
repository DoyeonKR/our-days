// 바다 지도의 자리(2026-12-30) — 큰 지도(SeaMap)와 지도 그림을 굽는 도구(design/voyage-models/sea-chart.mjs)가 같은 자리를 쓴다.
// 실제 거리 비율이 아니라 방향과 순서를 보여 주는 지도다. 섬 자리는 이름 · 섬이 안 겹치게 미리 풀어 둔 값이고, 그 사이(배 · 난파선 · 사람)는 가까운 섬을 따라 매끄럽게 밀린다.
import { PLACES } from "./voyage.ts";

/** 지도 가로 : 세로 */
export const CHART_W = 390, CHART_H = 452;
/** 지도 그림 — 섬 자리나 섬 모양을 바꾸면 다시 굽고 번호를 올린다 */
export const CHART_SRC = "/voyage/chart.webp?v=3";
/** 섬 자리(가로 · 세로 0 ~ 1) */
export const CHART_AT: Readonly<Record<string, readonly [number, number]>> = {
  home: [0.540, 0.526], brook: [0.688, 0.421], dumulmeori: [0.396, 0.387], pond: [0.392, 0.563], soyang: [0.553, 0.296], seomjin: [0.688, 0.560],
  bonghwa: [0.405, 0.248], jungle: [0.252, 0.436], hwacheon: [0.684, 0.281], harbor: [0.630, 0.700], sanriver: [0.261, 0.639], reef: [0.469, 0.763],
  ocean: [0.819, 0.437], palace: [0.787, 0.700], sejong: [0.434, 0.903], starsea: [0.708, 0.142], abyss: [0.890, 0.298], galapagos: [0.103, 0.585], falsebay: [0.800, 0.868],
};
/** 레벨 숫자를 왼쪽 어깨에 다는 섬 — 오른쪽엔 옆 섬 이름이 있다 */
export const CHART_LEFT: ReadonlySet<string> = new Set(["sanriver"]);
const polar = (x: number, z: number): [number, number] => { const r = Math.hypot(x, z); if (r < 1) return [0.5, 0.5]; const k = Math.min(1.04, (r / 1720) ** 0.6) / r; return [0.5 + x * k * 0.43, 0.5 + z * k * 0.44]; };
const PULL = PLACES.map((p) => { const [a, b] = polar(p.x, p.z), at = CHART_AT[p.key] ?? [a, b]; return { a, b, dx: at[0] - a, dy: at[1] - b }; });
/** 바다의 자리 → 지도의 자리(0 ~ 1) */
export function chartAt(x: number, z: number): [number, number] {
  const [a, b] = polar(x, z); let w = 0, dx = 0, dy = 0;
  for (const p of PULL) { const d = (a - p.a) ** 2 + (b - p.b) ** 2; if (d < 1e-9) return [a + p.dx, b + p.dy]; const k = 1 / (d * d); w += k; dx += p.dx * k; dy += p.dy * k; }
  return [Math.min(0.985, Math.max(0.015, a + dx / w)), Math.min(0.985, Math.max(0.015, b + dy / w))];
}
