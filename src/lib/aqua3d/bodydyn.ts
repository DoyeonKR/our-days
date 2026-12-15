/** 물고기 몸의 동역학(2026-12-16) [사용자: "움직임 면에서 개선된게있어 ? 이런걸 개선하려면 어떤걸 만들어야해 ?"] — 예전엔 정해 둔 물결을 재생하기만 해서, 홱 돌아도 막대처럼 통째로 돌고 멈출 때도 같은 폭으로 꼬리를 쳤다.
 *  이제 화면 속 몸이 실제로 움직인 것(도는 빠르기 · 앞으로 가는 빠르기 · 머리를 드는 빠르기)을 재서:
 *   · 등뼈 여섯 마디가 저마다 용수철이다 — 돌기 시작하면 C 자로 먼저 감기고, 머리부터 풀리며 꼬리가 늦게 채찍처럼 따라와 조금 지나쳤다 멎는다. 머리 쪽은 단단하고 꼬리로 갈수록 무르다
 *   · 몸이 도는 동안 꼬리는 물을 옆으로 밀고, 물이 그 반대로 민다(passive). 옆을 지나간 물고기의 물살(wash)에도 꼬리가 밀린다 — 물은 flow.ts 가 계산한 그 물이다
 *   · 빨라질 땐 꼬리를 크게 · 느려질 땐 몸을 펴고 가슴지느러미를 활짝 벌려 멈춘다
 *   · 잉어 · 테트라 같은 몸은 몇 번 치고 미끄러진다(burst & coast) — 치는 동안 몸이 조금 앞으로 나갔다가 미끄러지며 돌아온다
 *  ⚠ 자리 · 방향은 읽기만 한다(길은 시각의 함수라 두 폰이 같다). 여기서 나온 값은 그 화면의 자세뿐이다. 프레임 간격과 상관없게 1/120 초 칸으로 푼다. */
export type DynKind = { /** 도는 쪽으로 휘는 몫(bendProfile.curl) */ curl: number; /** 치고 미끄러지는 몸 */ coast: boolean; /** 무른 정도 — 장어 1.5 · 보통 1 · 다랑어 0.6 · 거북복 0.25 */ soft: number };
export type DynInput = {
  /** 도는 빠르기(rad/s, +Y) — 화면 속 몸에서 잰 것 */ yaw: number;
  /** 머리를 드는 빠르기(rad/s, +Z) */ pitch: number;
  /** 앞으로 가는 빠르기(몸길이/초) */ speed: number;
  /** 꼬리 박자(rad/s) */ beat: number;
  /** 꼬리 쪽 물이 머리 쪽보다 옆(+Z)으로 흐르는 몫(몸길이/초) */ wash?: number;
  /** 물에 떠서 멈춤 · 바닥에 앉음(0~1) · 먹이에 몰림 */ still?: number; feed?: number };

/** 마디가 굽는 몫(합 1) · 저 혼자 흔들리는 박자(rad/s) — 머리 쪽부터 */
const SHARE = [0.05, 0.1, 0.16, 0.21, 0.24, 0.24], W = [19, 17, 14.5, 12, 10, 8.5], STEP = 1 / 120;
/** 온몸이 휘는 각(rad) = 길이 굽은 정도 — 도는 빠르기 ÷ 나아가는 빠르기(몸길이/초). 몸은 지나가는 길을 따라 눕는다: 같은 빠르기로 돌아도 천천히 가는 몸이 더 휜다.
 *  거의 멈춰 제자리에서 돌 땐 가슴지느러미로 도는 거라 덜 휜다. 아무리 급해도 BEND_MAX 까지 */
const BEND = 0.4, BEND_MAX = 1.25;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const soft = (v: number, max: number) => max * Math.tanh(v / max);

export class BodyDyn {
  /** 옆으로 휨(+Y) · 위아래로 휨(+Z) — 마디마다(rad) */
  readonly side = new Float32Array(6); readonly lift = new Float32Array(6);
  /** 꼬리 치는 폭 배율(1 = 보통) */ gait = 1;
  /** 멈추려고 지느러미를 벌린 정도(0~1) */ brake = 0;
  /** 돌며 안쪽으로 기우는 각(rad, 몸 축 X) */ roll = 0;
  /** 치고 나간 몫(몸길이) — 화면에서만 앞뒤로 */ surge = 0;
  private vs = new Float32Array(6); private vl = new Float32Array(6); private vr = 0; private vg = 0;
  private yaw = 0; private dyaw = 0; private pitch = 0; private speed = NaN; private accel = 0; private left = 0; private bursting = true; private rest = 0; private seed: number;
  private kind: DynKind;
  constructor(kind: DynKind, seed = 1) { this.kind = kind; this.seed = (Math.abs(Math.floor(seed * 7919)) % 2147483646) + 1; }
  /** 물고기마다 정해진 순서의 난수 — 치고 미끄러지는 길이가 서로 다르다 */
  private rnd() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }

  step(dt: number, s: DynInput) {
    if (!(dt > 0)) return this;
    dt = Math.min(dt, 0.1); const k = this.kind, ex = (tau: number) => 1 - Math.exp(-dt / tau);
    // 도는 빠르기 — 조금 거른 것과 그 변화(막 돌기 시작할 때 크다 — C 자로 먼저 감긴다)
    const y0 = this.yaw; this.yaw += (clamp(s.yaw, -9, 9) - this.yaw) * ex(0.06); this.dyaw += ((this.yaw - y0) / dt - this.dyaw) * ex(0.08);
    this.pitch += (clamp(s.pitch, -5, 5) - this.pitch) * ex(0.1);
    if (Number.isNaN(this.speed)) this.speed = s.speed; const v0 = this.speed; this.speed += (clamp(s.speed, 0, 8) - this.speed) * ex(0.14); this.accel += ((this.speed - v0) / dt - this.accel) * ex(0.16);
    const still = clamp(s.still ?? 0, 0, 1), push = clamp(this.accel / 1.6, 0, 1), slow = clamp((-this.accel - 0.18) / 1.1, 0, 1) * (1 - still);
    this.brake += (slow - this.brake) * ex(slow > this.brake ? 0.1 : 0.45);
    // 치고 미끄러지기 — 두세 번 치고 0.4 ~ 1.2초. 서두르거나(빨라짐 · 먹이 · 급히 돎) 아주 빠르면 계속 친다
    let beatOn = 1;
    if (k.coast && still < 0.5) {
      const busy = push > 0.25 || (s.feed ?? 0) > 0.3 || Math.abs(this.yaw) > 1.4 || this.speed > 1.6;
      this.left -= dt; if (busy) { this.bursting = true; this.left = Math.max(this.left, 0.25); }
      else if (this.left <= 0) { this.bursting = !this.bursting; this.left = this.bursting ? clamp((2 + 1.6 * this.rnd()) * 6.283 / Math.max(3, s.beat), 0.5, 2.2) : 0.4 + 0.8 * this.rnd(); }
      beatOn = this.bursting ? 1.18 : 0.16;
    }
    this.gait += (beatOn * (1 + 0.55 * push) * (1 - 0.7 * this.brake) - this.gait) * ex(beatOn > this.gait ? 0.12 : 0.2);
    // 힘 — 돌 때 감기(근육) + 물이 되미는 몫, 지나가는 물살, 머리를 들 때 위아래
    const wash = clamp(s.wash ?? 0, -2.5, 2.5), c = k.curl, lead = 0.5 + Math.abs(this.yaw), turn = this.yaw + clamp(0.11 * this.dyaw, -lead, lead), tight = BEND / Math.max(0.42, this.speed) * (0.45 + 0.55 * clamp(this.speed / 0.25, 0, 1)) * (1 - 0.5 * still), want = -soft(turn * tight, BEND_MAX) * c + wash * 0.2 * k.soft, up = -soft(this.pitch * 0.26, 0.5) * Math.min(1, c) * k.soft;
    const bank = -soft(this.yaw * 0.11, 0.3) * Math.min(1, c), n = Math.max(1, Math.round(dt / STEP)), h = dt / n, q = this.side, vq = this.vs, l = this.lift, vl = this.vl, stiff = 1 / Math.sqrt(Math.max(0.3, k.soft));
    for (let t = 0; t < n; t++) {
      for (let i = 0; i < 6; i++) {
        const w = W[i] * stiff, zeta = 0.78 - 0.05 * i, nb = (i ? q[i - 1] / SHARE[i - 1] : want) * SHARE[i]; // 앞 마디가 휜 만큼을 조금 늦게 따라간다 — 굽힘이 머리에서 꼬리로 흐른다
        vq[i] += (w * w * (0.45 * want * SHARE[i] + 0.55 * nb - q[i]) - 2 * zeta * w * vq[i]) * h; vl[i] += (w * w * (up * SHARE[i] - l[i]) - 2 * 0.85 * w * vl[i]) * h;
      }
      for (let i = 0; i < 6; i++) { q[i] += vq[i] * h; l[i] += vl[i] * h; }
      this.vr += (49 * (bank - this.roll) - 11.5 * this.vr) * h; this.roll += this.vr * h;
    }
    // 치고 나가기 — 치는 동안 조금 앞으로, 미끄러지며 제자리로(평균 0)
    this.rest += (this.gait - this.rest) * ex(1.4); const force = k.coast ? (this.gait - this.rest) * Math.min(0.9, this.speed) * 1.5 : 0;
    this.vg += (force - 2.6 * this.vg - 2.2 * this.surge) * dt; this.surge = clamp(this.surge + this.vg * dt, -0.14, 0.14);
    return this;
  }
}
