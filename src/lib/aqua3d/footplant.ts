/** 뭍에서 딛는 발 하나(2026-12-28) — 바다사자 · 바다코끼리 · 물범이 같이 쓴다.
 *  예전엔 발 자리를 '박자표'로만 정했다(딛는 동안 앞 → 뒤로 고르게). 그러면 셋 중 하나라도 어긋날 때 발이 미끄러진다:
 *   · 몸이 빨라지거나 느려질 때(박자는 고른 빠르기로 도는데 몸은 지금 빠르기로 간다) · 몸이 돌 때(발은 앞뒤로만 움직였다) · 팔이 닿지 않는 자리를 겨눌 때(닿지 못한 채 떠서 끌린다).
 *  이제 딛은 발은 자리를 기억한다: 몸이 이번 프레임에 나아가고 돈 만큼 정확히 뒤로 밀린다. 드는 동안에만 다음 자리로 옮긴다. 다음 자리는 팔 · 다리가 닿는 곳까지만 */
import { clampN, lerp } from "./rigpose.ts";

export class Plant {
  x = NaN; z = 0; /** 드는 동안 0 → 1 → 0 */ up = 0; private x0 = 0; private z0 = 0; private down = true;
  /** ph: 이 발의 박자(0 ~ 1, 앞의 duty 만큼 딛는다) · v · om: 이번 프레임의 앞으로 빠르기(모델 단위/초) · 도는 빠르기(+ = 앞이 −Z 쪽) · half: 딛는 동안 밀리는 거리의 절반 · cx · cz: 딛는 구간의 가운데 · T2: 딛는 시간의 절반 · lo · hi: 닿는 앞뒤 끝 */
  step(ph: number, duty: number, dt: number, v: number, om: number, half: number, cx: number, cz: number, T2: number, lo = -9, hi = 9) {
    const a = clampN(om * T2, -0.45, 0.45), tx = clampN(cx + half + cz * Math.sin(a), lo, hi), tz = cz - cx * Math.sin(a);
    if (Number.isNaN(this.x)) { this.x = this.x0 = clampN(cx + half - 2 * half * Math.min(1, ph / duty), lo, hi); this.z = this.z0 = cz; }
    if (ph < duty) {
      this.down = true; this.up = 0; const x = this.x - v * dt, c = Math.cos(om * dt), s = Math.sin(om * dt); this.x = x * c - this.z * s; this.z = x * s + this.z * c;
      // 너무 멀어졌으면(순간 이동 · 갑자기 멈춤) 끌어온다
      this.x = clampN(this.x, Math.max(lo, cx - 1.35 * half - 0.03), Math.min(hi, cx + 1.35 * half + 0.03)); this.z = clampN(this.z, cz - 0.12, cz + 0.12);
    } else {
      if (this.down) { this.down = false; this.x0 = this.x; this.z0 = this.z; }
      const k = (ph - duty) / (1 - duty), e = k * k * (3 - 2 * k); this.x = lerp(this.x0, tx, e); this.z = lerp(this.z0, tz, e); this.up = Math.sin(Math.PI * k);
    }
  }
}
