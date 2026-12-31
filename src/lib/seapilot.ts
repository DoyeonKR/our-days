/** 자동 이동의 길과 키(2026-12-31) — 예전엔 놀이로 놓은 물길 고리를 하나씩 다 지나가느라 구불구불 돌았다.
 * 이제 길은 섬을 팽팽하게 돌아가는 가장 짧은 줄 하나고, 키는 그 줄의 조금 앞을 본다. 고리는 이 줄 위에 곧게 놓인다(voyage.ringsTo 의 way).
 * 모두 순수 함수 — 화면 · three.js 를 모른다 */
import { speedOf, type Boat, type Helm, type Sail } from "./voyage.ts";

type XZ = { x: number; z: number };
type Ground = (x: number, z: number) => number;

/** 이보다 얕으면 길로 치지 않는다 · 길을 훑는 간격(m) · 떠나는 곳과 닿는 곳에서 물가 여유를 안 따지는 거리(m) */
const SHALLOW = -4, SCAN = 6, PORT = 70;
const gap = (a: XZ, b: XZ) => Math.hypot(b.x - a.x, b.z - a.z);
const mix = (a: XZ, b: XZ, u: number): XZ => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });

/** 배가 물가에서 떨어질 거리 — 긴 배 · 빠른 배일수록 크게 돈다 */
export const pilotRoom = (b: Pick<Boat, "len" | "speed">) => Math.max(8, b.len * 0.55) + Math.max(0, b.speed - 16) * 0.5;

/** 두 점 사이에서 처음 만나는 얕은 곳(0~1). 다 깊으면 null */
function shoal(a: XZ, b: XZ, ground: Ground): { from: number; to: number } | null {
  const n = Math.max(1, Math.ceil(gap(a, b) / SCAN)); let from = -1, to = -1;
  for (let i = 0; i <= n; i++) { const p = mix(a, b, i / n); if (ground(p.x, p.z) > SHALLOW) { if (from < 0) from = i / n; to = i / n; } else if (from >= 0) break; }
  return from < 0 ? null : { from, to };
}
/** 섬을 비켜 가는 점을 끼운다 — side 를 주면 첫 섬을 그쪽으로만 돈다 */
function around(from: XZ, to: XZ, ground: Ground, deep: number, side: 0 | 1 | -1): XZ[] | null {
  const hit = shoal(from, to, ground); if (!hit) return [from, to]; if (deep >= 7) return null;
  const m = mix(from, to, Math.max(0.04, Math.min(0.96, (hit.from + hit.to) / 2))), d = gap(from, to) || 1, nx = -(to.z - from.z) / d, nz = (to.x - from.x) / d;
  for (let k = 1; k <= 75; k++) for (const s of side ? [side] : [1, -1]) {
    const p = { x: m.x + nx * k * 8 * s, z: m.z + nz * k * 8 * s }; if (ground(p.x, p.z) > SHALLOW - 1) continue;
    const a = around(from, p, ground, deep + 1, 0), b = a && around(p, to, ground, deep + 1, 0); return a && b ? [...a, ...b.slice(1)] : null;
  }
  return null;
}
/** 줄을 팽팽하게 — 건너뛸 수 있는 점은 빼고, 남은 모서리는 물가에 닿기 직전까지 깎는다 */
function taut(way: XZ[], ground: Ground): XZ[] {
  let w = way;
  const skip = (list: XZ[]) => { const out = [list[0]]; for (let i = 0; i < list.length - 1;) { let j = list.length - 1; while (j > i + 1 && shoal(list[i], list[j], ground)) j--; out.push(list[j]); i = j; } return out; };
  for (let pass = 0; pass < 4; pass++) {
    w = skip(w); if (w.length < 3) break;
    const out = [w[0]];
    for (let i = 1; i < w.length - 1; i++) {
      const a = w[i - 1], p = w[i], b = w[i + 1]; let lo = 0, hi = 0.5;
      if (!shoal(mix(p, a, hi), mix(p, b, hi), ground)) lo = hi; else for (let k = 0; k < 5; k++) { const u = (lo + hi) / 2; if (shoal(mix(p, a, u), mix(p, b, u), ground)) hi = u; else lo = u; }
      if (lo < 0.03) out.push(p); else out.push(mix(p, a, lo), mix(p, b, lo));
    }
    out.push(w[w.length - 1]); w = out;
  }
  return skip(w);
}
export const wayLength = (w: readonly XZ[]) => { let n = 0; for (let i = 1; i < w.length; i++) n += gap(w[i - 1], w[i]); return n; };

/** 자동 이동의 길 — 첫 섬을 왼쪽 · 오른쪽으로 도는 두 길을 모두 팽팽하게 당겨 짧은 쪽을 고른다. 길이 없으면 곧은 줄 */
export function pilotWay(from: XZ, to: XZ, floor: Ground, room: number): XZ[] {
  const near = (x: number, z: number) => Math.min(Math.hypot(x - from.x, z - from.z), Math.hypot(x - to.x, z - to.z)) < PORT;
  const ground: Ground = (x, z) => near(x, z) ? floor(x, z) : Math.max(floor(x, z), floor(x + room, z), floor(x - room, z), floor(x, z + room), floor(x, z - room));
  const a = { x: from.x, z: from.z }, b = { x: to.x, z: to.z }; if (!shoal(a, b, ground)) return [a, b];
  let best: XZ[] | null = null, long = Infinity;
  for (const s of [1, -1] as const) { const raw = around(a, b, ground, 0, s); if (!raw) continue; const w = taut(raw, ground), n = wayLength(w); if (n < long) { best = w; long = n; } }
  return best ?? [a, b];
}

/** 길 위의 내 자리(지나온 길이) — 되돌아가지 않는다. 밀려나도 가장 가까운 자리에서 이어 간다 */
export function wayAt(way: readonly XZ[], me: XZ, done: number): number {
  let run = 0, best = done, far = Infinity;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], n = gap(a, b) || 1; if (run + n < done - 1) { run += n; continue; }
    if (run > done + 160) break;
    const u = Math.max(0, Math.min(1, ((me.x - a.x) * (b.x - a.x) + (me.z - a.z) * (b.z - a.z)) / (n * n))), p = mix(a, b, u), d = gap(p, me);
    if (d < far) { far = d; best = run + n * u; } run += n;
  }
  return Math.max(done, best);
}
/** 길의 처음부터 at 만큼 간 자리 */
export function wayPoint(way: readonly XZ[], at: number): XZ {
  let run = 0; for (let i = 1; i < way.length; i++) { const n = gap(way[i - 1], way[i]); if (run + n >= at) return mix(way[i - 1], way[i], n ? Math.max(0, at - run) / n : 0); run += n; }
  const e = way[way.length - 1]; return { x: e.x, z: e.z };
}
/** 얼마나 앞을 볼까(m) — 빠르고 둔한 배일수록 멀리 봐야 갈지자로 흔들리지 않는다 */
export const lookAhead = (s: Pick<Sail, "vx" | "vz">, b: Pick<Boat, "len" | "turn" | "grip">) => 14 + b.len * 0.6 + speedOf(s) * (0.55 / b.turn + 0.9 / b.grip);

/** 키 — 뱃머리가 아니라 배가 실제로 미끄러지는 쪽까지 보고 튼다. 도는 빠르기만큼 미리 풀어 지나치지 않는다.
 * left 는 남은 길(m), face 는 큰 파도가 오는 쪽(그때는 파도부터 마주 본다) */
function pilotHelm(s: Pick<Sail, "x" | "z" | "heading" | "vx" | "vz" | "yaw">, aim: XZ, left: number, boat: Pick<Boat, "speed" | "accel" | "turn">, face?: number | null): Helm {
  const v = speedOf(s), wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const d = wrap((face ?? Math.atan2(aim.z - s.z, aim.x - s.x)) - s.heading), slip = v > 3 ? Math.max(-0.5, Math.min(0.5, wrap(Math.atan2(s.vz, s.vx) - s.heading))) : 0;
  const steer = Math.max(-1, Math.min(1, (d - slip * 0.45) * 2.1 - s.yaw * 0.62)), off = Math.abs(d);
  // 많이 돌아야 하면 늦춘다 — 빠를수록 크게 돈다
  let gas = off > 1.6 ? 0.3 : off > 0.9 ? 0.45 : off > 0.45 ? 0.75 : 1;
  // 닿을 때 — 남은 길 안에 설 수 있는 빠르기까지만. 넘치면 뒤로 젓는다
  const safe = Math.sqrt(2 * boat.accel * 0.6 * Math.max(0, left - 7)); if (safe < v) gas = v > safe + 2.5 ? -0.8 : 0; else gas = Math.min(gas, Math.max(0.12, safe / boat.speed));
  if (left < 7) gas = v > 1.5 ? -0.6 : 0;
  if (face != null) gas = Math.max(0, Math.min(gas, 0.5));
  return { steer, gas, boost: false };
}

/** 자동 이동 한 번 — 길 · 온 길이 · 지나온 자리 */
export type Pilot = { way: XZ[]; all: number; at: number };
export const newPilot = (from: XZ, to: XZ, floor: Ground, boat: Pick<Boat, "len" | "speed">): Pilot => { const way = pilotWay(from, to, floor, pilotRoom(boat)); return { way, all: wayLength(way), at: 0 }; };
/** 한 칸 — 지나온 자리를 옮기고 키를 정한다. left 남은 길(m) · off 길에서 벗어난 거리(m, 크게 밀려났으면 부르는 쪽이 길을 다시 짠다) */
export function pilotStep(p: Pilot, s: Sail, boat: Boat, face?: number | null): { helm: Helm; left: number; off: number } {
  p.at = wayAt(p.way, s, p.at); const goal = p.way[p.way.length - 1], left = Math.max(p.all - p.at, gap(s, goal));
  return { helm: pilotHelm(s, wayPoint(p.way, p.at + lookAhead(s, boat)), left, boat, face), left, off: gap(s, wayPoint(p.way, p.at)) };
}
