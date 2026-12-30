/* 배끼리 부딪치기(2026-12-30) — [사용자: "배끼리 부딪치고 박는 이펙트도 만들어야해"]. 닿았나 · 얼마나 세게 · 누가 얼마나 밀리나 · 소식 한 줄. 순수 모듈(장면은 voyage3d/scene).
 *
 * 두 폰은 상대 배 자리를 3초마다 한 번 듣고 그 사이를 예측한다 — 그래서 '닿았다'는 두 화면에서 같은 때 일어나지 않는다.
 *  · 닿음은 제 화면에서 저마다 재고 저마다 제 배만 민다(남의 배 자리는 고치지 않는다).
 *  · 먼저 닿은 쪽이 소식 한 줄(k: "x")을 보낸다 — 받은 사람은 제 화면에서 안 닿았어도 같은 충돌을 겪고, 곁의 사람도 본다. 같은 둘은 RAM_AGAIN_S 안에 한 번만.
 * 세게 받으면 배가 부서지고 체력이 깎인다 — 얼마나 · 어디가는 seawreck.ts(가라앉지는 않는다). */

/** 이보다 느리게 닿으면 밀리기만 한다 · 이보다 빠르면 '들이받음'(m/s) · 세기 1 이 되는 빠르기 */
export const RAM_SOFT = 2.2, RAM_HARD = 8, RAM_FULL = 26;
/** 같은 둘이 다시 부딪힌 것으로 치는 사이(초) · 소식을 보내고 듣는 가장 짧은 사이(ms) */
export const RAM_AGAIN_S = 1.5, RAM_SEND_MS = 900, RAM_HEAR_MS = 700;
/** 남의 배를 제 화면에서 밀어 둘 수 있는 거리(m) — 진짜 자리는 그 사람 소식이 온다. 소식이 끊긴 배를 끝없이 끌고 가지 않게 */
export const RAM_SHOVE_MAX = 14;
/** 여객선과는 더 드물게(초) — 여객선은 멈추지 않아서, 뱃머리 앞에 있으면 밀리는 내내 다시 부딪힌다 */
export const RAM_FERRY_S = 8;
/** 튀는 정도 · 한 번에 얻는 빠르기의 상한(m/s) */
export const RAM_BOUNCE = 0.35, RAM_PUSH_MAX = 15;
/** 소식을 믿는 거리(m) — 예측이 어긋난 몫까지 */
export const RAM_FAR = 80;

export type Touch = { nx: number; nz: number; depth: number; x: number; z: number };
export const newTouch = (): Touch => ({ nx: 0, nz: 0, depth: 0, x: 0, z: 0 });
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** 두 배가 닿았나 — 배는 양 끝이 둥근 막대(길이 len · 폭 beam). (nx, nz) 는 a 를 b 에서 떼어 내는 쪽, (x, z) 는 닿은 자리. grow 만큼 넉넉히 본다 */
export function touch(ax: number, az: number, ah: number, alen: number, abeam: number, bx: number, bz: number, bh: number, blen: number, bbeam: number, out: Touch, grow = 0): boolean {
  const cx = ax - bx, cz = az - bz, far = (alen + blen) / 2 + grow; if (cx * cx + cz * cz > far * far) return false;
  const ra = abeam / 2, rb = bbeam / 2, ha = Math.max(0, alen / 2 - ra), hb = Math.max(0, blen / 2 - rb);
  const ux = Math.cos(ah), uz = Math.sin(ah), vx = Math.cos(bh), vz = Math.sin(bh), b = ux * vx + uz * vz, c = ux * cx + uz * cz, f = vx * cx + vz * cz, den = 1 - b * b;
  let p = den > 1e-6 ? clamp((b * f - c) / den, -ha, ha) : clamp(-c, -ha, ha), q = b * p + f;
  if (q > hb || q < -hb) { q = clamp(q, -hb, hb); p = clamp(b * q - c, -ha, ha); }
  const px = ax + ux * p, pz = az + uz * p, qx = bx + vx * q, qz = bz + vz * q; let dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
  const gap = ra + rb + grow; if (d >= gap) return false; out.depth = gap - d;
  if (d < 1e-3) { dx = cx; dz = cz; d = Math.hypot(dx, dz); if (d < 1e-3) { dx = -vz; dz = vx; d = 1; } } // 엇갈려 겹쳤으면 가운데끼리 떼어 낸다
  out.nx = dx / d; out.nz = dz / d; out.x = qx + out.nx * rb; out.z = qz + out.nz * rb; return true;
}

/** 배의 무게(크기로) · 부딪혔을 때 내가 받는 몫 0 ~ 1 — 작은 배일수록 크게 밀린다 */
export const boatMass = (len: number, beam: number): number => len * beam;
export const ramShare = (mine: number, other: number): number => other / Math.max(1e-6, mine + other);
/** 다가오던 빠르기(m/s) → 세기 0 ~ 1 */
export const ramPower = (into: number): number => clamp((into - RAM_SOFT) / (RAM_FULL - RAM_SOFT), 0, 1);
/** 내가 얻는 빠르기(m/s) */
export const ramPush = (into: number, share: number): number => Math.min(RAM_PUSH_MAX, Math.max(0, into) * share * (1 + RAM_BOUNCE));
/** 닿은 자리가 가운데에서 벗어난 만큼 뱃머리가 돈다(rad/s) — (rx, rz) 배 가운데 → 닿은 자리, (nx, nz) 밀리는 쪽, push 얻은 빠르기. 물이 붙잡아 막대보다 훨씬 덜 돈다 */
export const ramSpin = (rx: number, rz: number, nx: number, nz: number, push: number, len: number): number => clamp((3 * (rx * nz - rz * nx) * push) / Math.max(9, len * len), -1.1, 1.1);

/** 누구와 부딪히나 — 처음 봤을 때 이미 겹쳐 있던 배(항구에서 같은 자리에 나타남 · 닻을 올림 · 자동 항해를 멈춤)는 한 번 떨어질 때까지 통과시킨다. 안 그러면 나타나자마자 튕겨 나간다 */
export class Bumper {
  private seen = new Map<string, { ghost: boolean; n: number }>(); private n = 0; private at = new Map<string, number>();
  /** 부딪힘을 안 보는 동안 — 다시 볼 때 처음부터 */
  rest() { if (this.seen.size) this.seen.clear(); }
  begin() { this.n++; }
  /** 통과시키는 배인가 */
  ghost(tag: string): boolean { return this.seen.get(tag)?.ghost === true; }
  /** 이번 칸에 본 배 — 부딪힌 것으로 치면 true */
  live(tag: string, touching: boolean): boolean {
    const e = this.seen.get(tag); if (!e) { this.seen.set(tag, { ghost: touching, n: this.n }); return false; }
    e.n = this.n; if (!touching) { e.ghost = false; return false; } return !e.ghost;
  }
  /** 이번 칸에 안 보인 배는 잊는다 */
  end() { for (const [tag, e] of this.seen) if (e.n !== this.n) this.seen.delete(tag); }
  /** 이 둘의 충돌을 새로 칠 때인가 — 치면 적어 둔다. 제 화면에서 닿은 것과 소식으로 온 것이 겹치지 않게 */
  fresh(pair: string, t: number, again = RAM_AGAIN_S): boolean { const was = this.at.get(pair); if (was !== undefined && t >= was && t - was < again) return false; this.at.set(pair, t); if (this.at.size > 40) for (const [k, v] of this.at) if (t - v > RAM_FERRY_S) this.at.delete(k); return true; }
}

/** 부딪힌 배의 기우뚱 — 닿은 쪽이 들리며 밀린 쪽으로 기울었다가 두세 번 흔들리고 멎는다. r 좌우 · p 앞뒤(rad) · sx · sz 밀려난 자리(m, 남의 배 — 진짜 자리는 그 사람 소식이 온다) */
export class Lurch {
  r = 0; p = 0; sx = 0; sz = 0; private vr = 0; private vp = 0; /** 밀려나는 빠르기(m/s) */ wx = 0; wz = 0; private w = 5;
  /** (fx, fz) 밀린 쪽 · h 뱃머리 · k 세기 0 ~ 1 · len 배 길이 — 큰 배는 덜, 느리게 흔들린다. shove 밀려나는 빠르기(m/s) */
  kick(fx: number, fz: number, h: number, k: number, len: number, shove = 0) {
    const c = Math.cos(h), n = Math.sin(h), fwd = fx * c + fz * n, side = fz * c - fx * n, m = (1 + 3.6 * k) / (1 + len / 9);
    this.w = 5.4 / (1 + len / 40); this.vr += side * m; this.vp -= fwd * m * 0.7; this.push(0, 0, fx * shove, fz * shove);
  }
  /** 맞닿은 채 밀린다 — (dx, dz) 이번 칸에 비켜난 거리 · (vx, vz) 얻은 빠르기. 소식이 오면 제자리(= 새 자리)로 천천히 돌아온다 */
  push(dx: number, dz: number, vx: number, vz: number) { this.sx += dx; this.sz += dz; this.wx += vx; this.wz += vz; const d = Math.hypot(this.sx, this.sz); if (d > RAM_SHOVE_MAX) { this.sx *= RAM_SHOVE_MAX / d; this.sz *= RAM_SHOVE_MAX / d; } }
  get still(): boolean { return this.r === 0 && this.vr === 0 && this.p === 0 && this.vp === 0 && this.sx === 0 && this.wx === 0 && this.sz === 0 && this.wz === 0; }
  step(dt: number) {
    if (this.still) return; const n = Math.max(1, Math.ceil(dt * 60)), h = Math.min(dt, 0.25) / n, k = this.w * this.w, c = this.w * 0.7;
    for (let i = 0; i < n; i++) { this.vr += (-k * this.r - c * this.vr) * h; this.r += this.vr * h; this.vp += (-k * this.p - c * 1.2 * this.vp) * h; this.p += this.vp * h; this.wx += (-4.84 * this.sx - 4.4 * this.wx) * h; this.sx += this.wx * h; this.wz += (-4.84 * this.sz - 4.4 * this.wz) * h; this.sz += this.wz * h; }
    this.r = clamp(this.r, -0.6, 0.6); this.p = clamp(this.p, -0.35, 0.35);
    if (Math.abs(this.r) + Math.abs(this.p) + Math.abs(this.sx) + Math.abs(this.sz) < 3e-3 && Math.abs(this.vr) + Math.abs(this.vp) + Math.abs(this.wx) + Math.abs(this.wz) < 0.012) this.stop();
  }
  stop() { this.r = this.p = this.vr = this.vp = this.sx = this.sz = this.wx = this.wz = 0; }
}

/** 소식 한 줄 — v 받힌 사람 · s 다가오던 빠르기 · a 받힌 배가 밀리는 쪽(rad). 보낸 사람 번호 · 때는 useSea 가 붙인다 */
export const packRam = (to: string, into: number, a: number) => ({ k: "x" as const, v: to, s: Math.round(clamp(into, 0, 60) * 10) / 10, a: Math.round(a * 100) / 100 });
export function readRam(o: Record<string, unknown>): { to: string; into: number; a: number } | null {
  const { v, s, a } = o; if (typeof v !== "string" || typeof s !== "number" || typeof a !== "number" || !Number.isFinite(s) || !Number.isFinite(a)) return null;
  if (s < RAM_SOFT || s > 80 || Math.abs(a) > 7) return null; return { to: v, into: Math.min(60, s), a };
}

/** 화면에 띄우는 말 — 세게 받혔을 때만(뒤에서 받히면 누군지 안 보인다). 내가 들이받은 것은 눈앞에 보여 말하지 않는다 */
export const ramLine = (name: string): string => `쿵! ${name}님의 배가 들이받았어요`;
