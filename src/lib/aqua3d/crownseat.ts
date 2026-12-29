/** 왕관 자리(2026-12-29) — 주인을 잡으면 쓰는 왕관을 몸 상자에서 어림하지 않고 실제 몸 겉면에서 잰다.
 *  예전엔 지름이 몸길이의 40% 라 검은 파도(다랑어)는 왕관이 몸보다 넓었고, 몸 상자의 맨 위(등지느러미 끝)에 놓여 등 한가운데에 떠 있었다.
 *  지금은 머리 뒤(정수리)의 폭만 한 왕관을 그 자리 겉면에, 머리 기울기만큼 숙여 씌운다. 몸을 갈아 끼울 때 한 번만 잰다. */
import * as T from "three";

export type CrownSeat = { x: number; y: number; z: number; /** 왕관 띠의 반지름 */ r: number; /** 앞으로 숙이는 각(rad, z 축) */ tilt: number };

const SLICES = 48;
/** 왕관 반지름 — 몸길이에 견준 가장 작은 값 · 큰 값(얇은 몸에서 점이 되거나 넓적한 몸에서 다시 몸을 덮지 않게) */
export const CROWN_MIN = .04, CROWN_MAX = .11;

/** 머리가 다른 자리인 과 — 거북은 등딱지보다 앞의 머리(목 위로 뻗은 등 산호에 걸리지 않게 그보다 앞에서 찾는다), 두족류는 팔이 앞(+X)이라 외투막 쪽 */
export const CROWN_RANGE: Record<string, [number, number]> = { sea_turtle: [.86, .92], giant_squid: [.24, .44], squid: [.24, .44], kraken: [.2, .42], octopus: [.2, .42] };

/** 겉면의 점(뿌리 좌표계 · 머리 +X · 등 +Y)에서 왕관 자리를 잰다. from ~ to 는 찾을 범위(꼬리 0 · 주둥이 1) */
export function crownSeatOf(points: ArrayLike<number>, from = .55, to = .84): CrownSeat | null {
  let x0 = Infinity, x1 = -Infinity, zMin = Infinity, zMax = -Infinity;
  for (let i = 0; i < points.length; i += 3) { x0 = Math.min(x0, points[i]); x1 = Math.max(x1, points[i]); zMin = Math.min(zMin, points[i + 2]); zMax = Math.max(zMax, points[i + 2]); }
  const L = x1 - x0; if (!(L > 0)) return null;
  const cz = (zMin + zMax) / 2, cut: number[][] = Array.from({ length: SLICES }, () => []);
  for (let i = 0; i < points.length; i += 3) cut[Math.min(SLICES - 1, Math.floor((points[i] - x0) / L * SLICES))].push(i);
  // 칸마다 — 등지느러미(가운데의 얇은 판)와 가슴지느러미(몸 가운데보다 아래로 뻗는 판)를 빼고 잰 윗면 높이 · 반폭
  const half = new Float64Array(SLICES), top = new Float64Array(SLICES), ok = new Uint8Array(SLICES);
  for (let s = 0; s < SLICES; s++) {
    const near = [...(cut[s - 1] ?? []), ...cut[s], ...(cut[s + 1] ?? [])]; if (near.length < 12) continue;
    // 가운데의 얇은 판(등 · 뒷지느러미)을 뺀 몸의 위 · 아래 끝, 그 위쪽 4할만 — 가슴지느러미는 옆구리 가운데보다 아래에서 뻗는다
    const thick = near.filter((i) => Math.abs(points[i + 2] - cz) > L * .018); if (thick.length < 6) continue;
    let lo = Infinity, hi = -Infinity; for (const i of thick) { lo = Math.min(lo, points[i + 1]); hi = Math.max(hi, points[i + 1]); }
    const zs = thick.filter((i) => points[i + 1] > hi - (hi - lo) * .4).map((i) => Math.abs(points[i + 2] - cz)).sort((p, q) => p - q), h = zs[Math.floor(zs.length * .95)];
    const y = hi;
    half[s] = h; top[s] = y; ok[s] = 1;
  }
  const a = Math.floor(from * SLICES), b = Math.min(SLICES - 1, Math.ceil(to * SLICES));
  // 몸 폭 — 가장 넓은 칸이 아니라 위에서 4분의 1 자리. 옆구리 위쪽에서 뻗는 가슴지느러미 몇 칸(새 검은 파도: 몸 .10 · 지느러미 .21)에 끌려가면 왕관이 등 쪽으로 밀린다
  const widths = [...half].filter((_, s) => ok[s] && s >= a && s <= b).sort((p, q) => q - p), wide = widths[Math.floor(widths.length / 4)] ?? 0;
  if (!(wide > 0)) return null;
  // 가장 앞쪽에서 폭이 몸의 7할을 넘는 칸 = 머리 뒤. 긴 주둥이(청새치 · 철갑상어)는 가늘어서 저절로 건너뛴다
  let at = -1; for (let s = b; s >= a; s--) if (ok[s] && half[s] >= wide * .7) { at = s; break; }
  if (at < 0) return null;
  const r = Math.min(CROWN_MAX * L, Math.max(CROWN_MIN * L, half[at] * .85)), step = L / SLICES;
  const n = Math.max(1, Math.round(r / step)), f = ok[at + n] ? at + n : at, k = ok[at - n] ? at - n : at;
  const tilt = f > k ? Math.max(-.45, Math.min(.45, Math.atan2(top[f] - top[k], (f - k) * step) * .8)) : 0;
  return { x: x0 + (at + .5) * step, y: top[at], z: cz, r, tilt };
}

/** 뿌리 아래 몸의 겉면 점 — 거품 · 왕관(aquaKeep)은 뺀다. 뼈가 있는 몸은 지금 자세로 */
export function surfacePoints(root: T.Object3D): Float32Array {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), out: number[] = [], v = new T.Vector3();
  const walk = (o: T.Object3D) => {
    if (o.userData.aquaKeep) return;
    if (o instanceof T.Mesh) { const p = o.geometry.getAttribute("position"), stepBy = Math.max(1, Math.floor(p.count / 12000));
      for (let i = 0; i < p.count; i += stepBy) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(inv); out.push(v.x, v.y, v.z); } }
    for (const c of o.children) walk(c);
  };
  walk(root);
  return Float32Array.from(out);
}
