/* 낚아 올린 물고기가 물에서 두 손까지 오는 길과 손에 든 모습 — 내 쪽(scene)과 대결 상대 쪽(others)이 같은 식을 쓴다(2026-12-28).
 * 그림만 정한다. 판 규칙(lib/voyageround)은 그대로다 */
import type * as T from "three";

/** 낚아 올리는 길이(초) · 손에 든 물고기가 화면에서 보이는 가장 작은 길이(m) · 길이 1m 마다 더 낮춰 드는 높이(m) */
export const HOIST_S = 0.9, HOLD_MIN = 0.56, LONG_LOW = 0.3;
type Spot = { x: number; y: number; z: number };

/** 물고기를 드는 자리(사람 좌표: +x 앞 · +y 위). 긴 물고기는 몸통도 높다 — 가슴 높이로 들면 얼굴을 가려 길수록 낮춰 든다 */
export function handSpot(len: number, out: T.Vector3): T.Vector3 { const heavy = len > 1.15; return out.set(heavy ? 0.5 : 0.44, heavy ? 1.12 - Math.min(0.4, (len - 1.15) * LONG_LOW) : 1.1, 0); }
/** 건지는 길 — 물(from)에서 손(hx · hy · hz)까지 HOIST_S 초. lively 면 먼저 곧게 솟구친 뒤 손으로 휘어 들어온다. from 과 out 은 다른 객체여야 한다 */
export function hoistPath(from: Spot, hx: number, hy: number, hz: number, tt: number, lively: boolean, out: T.Vector3): T.Vector3 {
  const u = Math.min(1, tt / HOIST_S), k = u * u * (3 - 2 * u);
  if (!lively) return out.set(from.x + (hx - from.x) * k, (from.y - 0.3) * (1 - k) + hy * k + Math.sin(u * Math.PI) * 1.5, from.z + (hz - from.z) * k);
  const v = Math.max(0, (u - 0.26) / 0.74), kh = v * v * (3 - 2 * v); return out.set(from.x + (hx - from.x) * kh, (from.y - 0.55) * (1 - k) + hy * k + Math.sin(u * Math.PI) * 1.75, from.z + (hz - from.z) * kh);
}
/** 손에 든 크기 · 방향 — 작은 물고기는 손에 들면 점처럼 보여 다 건진 뒤 조금 키운다(화면에서만 · 길이 기록은 그대로). yaw = 던지는 쪽, time = 화면 시계 */
export function poseCatch(g: T.Object3D, len: number, tt: number, time: number, yaw: number, lively: boolean) {
  const u = Math.min(1, tt / HOIST_S), k = u * u * (3 - 2 * u), v = Math.max(0, (u - 0.26) / 0.74), rise = lively ? 1 - v * v * (3 - 2 * v) : 0;
  const grow = Math.max(1, HOLD_MIN / len), w = Math.max(0, Math.min(1, (tt - 0.5) / 0.6)); g.scale.setScalar(1 + (grow - 1) * w * w * (3 - 2 * w));
  g.rotation.set(lively ? Math.sin(time * 27) * 0.42 * (1 - u) : 0, -(yaw + Math.PI / 2) + (1 - k) * 2, 0.08 + Math.sin(time * 9) * 0.05 * Math.max(0, 1 - tt / 5) + rise * 1.15 * (1 - u * 0.5), "YZX");
}
