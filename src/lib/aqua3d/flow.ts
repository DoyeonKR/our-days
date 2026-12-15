/** 수조의 물(2026-12-16) [사용자: "우리 수조에 맞게 … 실제 바다 생태계같은 화면을 만들고싶어 엔진을 제대로 초고도화해줘"]
 *
 *  지금까지 물은 그림이었다 — 부유물 · 물풀은 시각만 보고 흔들려서, 고래가 옆을 지나가도 꿈쩍하지 않았다.
 *  이 파일은 물 자체를 계산한다(three 없음 · 순수 숫자 · 시험이 그대로 돌린다). 수조를 24 × 9 × 10 칸으로 나눠 칸마다 물의 빠르기를 들고 있고,
 *    ① 물고기가 몸이 밀어낸 만큼 물을 끌고 가고 꼬리로 좌우로 찬다(몸이 클수록 · 빠를수록 크게 — 구피는 거의 안 민다)
 *    ② 물이 물을 실어 나르고(이류) 천천히 잦아든다
 *    ③ 물은 눌리지 않는다(압력 풀기) — 그래서 앞에서 밀린 물이 옆으로 돌아 뒤를 채우고, 지나간 자리에 맴도는 물이 남는다
 *    ④ 모래 · 터널 · 돔 속으로는 흐르지 않는다(막힌 칸)
 *  여기에 늘 있는 물살(ambient — 천천히 흐르는 조류 + 밀려왔다 가는 너울)을 더한 것이 그 자리의 물이다.
 *  물풀은 이 물살에 밀리는 용수철이다: 칸마다 '기운 정도(tilt)'를 물살로 밀고 뿌리 힘으로 되돌린다 — 지나간 뒤 한 번 더 흔들리다 멎는다.
 *
 *  화면만의 계산이다: 물고기의 길(habits · fishstep — 같은 시각 = 같은 자리)은 이 값을 보지 않는다. 저장도 없다.
 *  시간은 1/30초 칸으로만 흐른다(accumulate) — 30 · 60 · 120Hz 폰에서 물풀이 같은 빠르기로 흔들린다. dt 0(움직임 줄이기 · 사진 · 꾸미기)이면 그대로 멈춘다. */

export const FLOW_NX = 24, FLOW_NY = 9, FLOW_NZ = 10, FLOW_CELLS = FLOW_NX * FLOW_NY * FLOW_NZ;
/** 물 계산 한 칸(초) · 한 프레임에 따라잡는 칸 수 — 탭이 잠깐 멈췄다 와도 몰아서 계산하지 않는다 */
export const FLOW_DT = 1 / 30, FLOW_MAX_STEPS = 3;
/** 물고기가 남긴 물살이 잦아드는 시간(초) · 물의 가장 빠른 빠르기(칸이 튀지 않게) */
const TAU = 3.2, VMAX = 7;
/** 물풀 용수철 — 고유 박자(rad/s) · 감쇠비(1 이면 안 흔들리고 멎는다) */
const BEND_W = 2.5, BEND_Z = 0.3;
/** 물살 → 물풀이 기우는 정도의 상한(1 = 끝이 높이만큼 옆으로) */
export const TILT_MAX = 1.1;

export type FlowBox = { halfX: number; halfZ: number; floor: number; top: number };
/** 물을 미는 몸 — 자리(x,y,z) · 이번 칸의 빠르기 · 머리 방향 · 몸길이. 배열은 물고기 수 × 3 */
export type FlowBodies = { positions: ArrayLike<number>; velocity: ArrayLike<number>; heading: ArrayLike<number>; lengths: ArrayLike<number>; count: number };
export type Flow = {
  box: FlowBox;
  /** 칸마다 물고기가 만든 물살(늘 있는 물살은 뺀 값) */
  u: Float32Array; v: Float32Array; w: Float32Array;
  /** 칸마다 물풀의 기움 x · z */
  tiltX: Float32Array; tiltZ: Float32Array;
  solid: Uint8Array;
  /** dt 만큼 흘린다 — 실제로 돌린 칸 수(0 이면 아무것도 안 바뀌었다) */
  step: (dt: number, time: number, bodies: FlowBodies) => number;
  /** 그 자리의 물고기 물살(out 에 x,y,z) */
  wake: (x: number, y: number, z: number, out: Float32Array | number[]) => void;
  /** 그 자리의 물 전체 — 늘 있는 물살 + 물고기 물살 */
  sample: (x: number, y: number, z: number, time: number, out: Float32Array | number[]) => void;
  /** 막힌 자리를 다시 잰다(수조 크기 · 모래 · 터널이 바뀌었을 때) */
  setSolid: (blocked: (x: number, y: number, z: number) => boolean) => void;
  clear: () => void;
};

/** 늘 있는 물살 — 조류(부유물 murk.moteFlow 의 빠르기와 같다) + 너울(위쪽일수록 크게 밀려왔다 간다) + 큰 맴돌이. 어디서나 이어지고 시각만의 함수다 */
export function ambientFlow(x: number, y: number, z: number, t: number, box: FlowBox, out: Float32Array | number[]): void {
  const h = Math.min(1, Math.max(0, (y - box.floor) / Math.max(0.001, box.top - box.floor)));
  const drift = 0.11 + 0.0455 * Math.cos(t * 0.07) + 0.0475 * Math.cos(t * 0.19 + 1.3), surge = 0.3 + 0.35 * h;
  out[0] = drift + surge * Math.sin(t * 0.62 - x * 0.21 + z * 0.09) + 0.1 * Math.sin(y * 0.55 + t * 0.23) * Math.cos(z * 0.4 - t * 0.17);
  out[1] = 0.04 * Math.sin(x * 0.5 + t * 0.21) * Math.cos(z * 0.5 + t * 0.16);
  out[2] = surge * 0.38 * Math.sin(t * 0.47 + z * 0.24 + x * 0.06 + 1.1) + 0.09 * Math.cos(x * 0.4 + t * 0.19) * Math.sin(y * 0.5 - t * 0.13);
}

export function makeFlow(box: FlowBox): Flow {
  const NX = FLOW_NX, NY = FLOW_NY, NZ = FLOW_NZ, N = FLOW_CELLS, SY = NX, SZ = NX * NY;
  let hx = 1, hy = 1, hz = 1;
  let u = new Float32Array(N), v = new Float32Array(N), w = new Float32Array(N);
  let u1 = new Float32Array(N), v1 = new Float32Array(N), w1 = new Float32Array(N);
  const p = new Float32Array(N), div = new Float32Array(N), tiltX = new Float32Array(N), tiltZ = new Float32Array(N), tvX = new Float32Array(N), tvZ = new Float32Array(N);
  const solid = new Uint8Array(N), tmp = new Float32Array(3);
  hx = (2 * box.halfX) / NX; hy = (box.top - box.floor) / NY; hz = (2 * box.halfZ) / NZ;
  const X = (i: number) => -box.halfX + (i + 0.5) * hx, Y = (j: number) => box.floor + (j + 0.5) * hy, Z = (k: number) => -box.halfZ + (k + 0.5) * hz;
  const cell = hx * hy * hz;
  // 늘 있는 물살은 천천히 바뀐다 — 칸마다 사인 열두 번이라, 한 번에 4분의 1 칸씩만 새로 잰다(0.13초 늦다)
  const ambX = new Float32Array(N), ambZ = new Float32Array(N); let slice = 0, primed = false;
  let rest = 0;

  /** 여덟 칸 사이를 고르게 — 값 셋을 한 번에 */
  function tri(a: Float32Array, b: Float32Array, c: Float32Array, gx: number, gy: number, gz: number, out: Float32Array | number[]) {
    gx = gx < 0 ? 0 : gx > NX - 1.001 ? NX - 1.001 : gx; gy = gy < 0 ? 0 : gy > NY - 1.001 ? NY - 1.001 : gy; gz = gz < 0 ? 0 : gz > NZ - 1.001 ? NZ - 1.001 : gz;
    const i = gx | 0, j = gy | 0, k = gz | 0, fx = gx - i, fy = gy - j, fz = gz - k, q = i + j * SY + k * SZ;
    const ex = 1 - fx, ey = 1 - fy, ez = 1 - fz, a0 = ex * ey * ez, a1 = fx * ey * ez, a2 = ex * fy * ez, a3 = fx * fy * ez, a4 = ex * ey * fz, a5 = fx * ey * fz, a6 = ex * fy * fz, a7 = fx * fy * fz;
    const q2 = q + SY, q4 = q + SZ, q6 = q4 + SY;
    out[0] = a[q] * a0 + a[q + 1] * a1 + a[q2] * a2 + a[q2 + 1] * a3 + a[q4] * a4 + a[q4 + 1] * a5 + a[q6] * a6 + a[q6 + 1] * a7;
    out[1] = b[q] * a0 + b[q + 1] * a1 + b[q2] * a2 + b[q2 + 1] * a3 + b[q4] * a4 + b[q4 + 1] * a5 + b[q6] * a6 + b[q6 + 1] * a7;
    out[2] = c[q] * a0 + c[q + 1] * a1 + c[q2] * a2 + c[q2 + 1] * a3 + c[q4] * a4 + c[q4 + 1] * a5 + c[q6] * a6 + c[q6 + 1] * a7;
  }

  /** 몸 한 토막이 둘레 물을 (tx,ty,tz) 쪽으로 끈다 — 칸 하나보다 작은 몸은 그 몫만큼만 */
  function drag(x: number, y: number, z: number, r: number, power: number, tx: number, ty: number, tz: number) {
    const rx = Math.max(r, hx * 0.75), ry = Math.max(r, hy * 0.75), rz = Math.max(r, hz * 0.75);
    const i0 = Math.max(0, Math.floor((x - rx + box.halfX) / hx)), i1 = Math.min(NX - 1, Math.floor((x + rx + box.halfX) / hx));
    const j0 = Math.max(0, Math.floor((y - ry - box.floor) / hy)), j1 = Math.min(NY - 1, Math.floor((y + ry - box.floor) / hy));
    const k0 = Math.max(0, Math.floor((z - rz + box.halfZ) / hz)), k1 = Math.min(NZ - 1, Math.floor((z + rz + box.halfZ) / hz));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = i + j * SY + k * SZ; if (solid[q]) continue;
      const dx = (X(i) - x) / rx, dy = (Y(j) - y) / ry, dz = (Z(k) - z) / rz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= 1) continue;
      const g = power * (1 - d2) * (1 - d2);
      u[q] += (tx - u[q]) * g; v[q] += (ty - v[q]) * g; w[q] += (tz - w[q]) * g;
    }
  }

  function once(time: number, B: FlowBodies) {
    const dt = FLOW_DT;
    // ① 물고기
    for (let f = 0; f < B.count; f++) {
      const x = B.positions[f * 3], y = B.positions[f * 3 + 1], z = B.positions[f * 3 + 2], L = B.lengths[f];
      let vx = B.velocity[f * 3], vy = B.velocity[f * 3 + 1], vz = B.velocity[f * 3 + 2];
      const s = Math.sqrt(vx * vx + vy * vy + vz * vz);
      if (!(s > 0.02) || !(L > 0) || y > box.top || !(x === x)) continue;
      if (s > VMAX) { const c = VMAX / s; vx *= c; vy *= c; vz *= c; }
      // 몸이 한 칸의 물에서 차지하는 몫 — 몸통 단면(길이의 0.26) × 길이의 절반
      const share = Math.min(1, (0.0338 * L * L * L) / cell), power = 1 - Math.exp(-6 * Math.sqrt(share) * Math.min(1, s)), r = L * 0.3;
      if (power < 0.004) continue;
      const hX = B.heading[f * 3], hY = B.heading[f * 3 + 1], hZ = B.heading[f * 3 + 2];
      drag(x + hX * L * 0.22, y + hY * L * 0.22, z + hZ * L * 0.22, r, power * 0.55, vx * 0.75, vy * 0.75, vz * 0.75);
      // 꼬리 — 나아가는 반대쪽으로 물을 밀며 좌우로 찬다(박자는 빠르기 ÷ 몸길이)
      const beat = Math.sin(time * Math.min(9, 2.2 + (4.4 * s) / L) + f * 1.7) * s * 0.75;
      drag(x - hX * L * 0.42, y - hY * L * 0.42, z - hZ * L * 0.42, r, power * 0.7, vx * 0.35 - hZ * beat, vy * 0.35, vz * 0.35 + hX * beat);
    }
    // ② 물이 물을 나른다 + 잦아든다
    const keep = Math.exp(-dt / TAU), ax = dt / hx, ay = dt / hy, az = dt / hz;
    for (let k = 0, q = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, q++) {
      if (solid[q]) { u1[q] = v1[q] = w1[q] = 0; continue; }
      tri(u, v, w, i - (u[q] + 0.11) * ax, j - v[q] * ay, k - w[q] * az, tmp);
      u1[q] = tmp[0] * keep; v1[q] = tmp[1] * keep; w1[q] = tmp[2] * keep;
    }
    let s = u; u = u1; u1 = s; s = v; v = v1; v1 = s; s = w; w = w1; w1 = s;
    // ③ 눌리지 않는 물 — 벽 · 모래에선 흐르지 않는다. 압력은 지난 칸 값에서 이어 푼다(여섯 번이면 넉넉하다)
    const cx = 1 / (hx * hx), cy = 1 / (hy * hy), cz = 1 / (hz * hz), gx = 0.5 / hx, gy = 0.5 / hy, gz = 0.5 / hz;
    for (let k = 0, q = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, q++) {
      div[q] = solid[q] ? 0 : ((i < NX - 1 ? u[q + 1] : 0) - (i ? u[q - 1] : 0)) * gx + ((j < NY - 1 ? v[q + SY] : 0) - (j ? v[q - SY] : 0)) * gy + ((k < NZ - 1 ? w[q + SZ] : 0) - (k ? w[q - SZ] : 0)) * gz;
    }
    for (let it = 0; it < 6; it++) for (let k = 0, q = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, q++) {
      if (solid[q]) { p[q] = 0; continue; }
      let sum = 0, n = 0;
      if (i && !solid[q - 1]) { sum += p[q - 1] * cx; n += cx; } if (i < NX - 1 && !solid[q + 1]) { sum += p[q + 1] * cx; n += cx; }
      if (j && !solid[q - SY]) { sum += p[q - SY] * cy; n += cy; } if (j < NY - 1 && !solid[q + SY]) { sum += p[q + SY] * cy; n += cy; }
      if (k && !solid[q - SZ]) { sum += p[q - SZ] * cz; n += cz; } if (k < NZ - 1 && !solid[q + SZ]) { sum += p[q + SZ] * cz; n += cz; }
      p[q] = n ? (sum - div[q]) / n : 0;
    }
    for (let k = 0, q = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, q++) {
      if (solid[q]) continue;
      const c = p[q], l = i && !solid[q - 1] ? p[q - 1] : c, r = i < NX - 1 && !solid[q + 1] ? p[q + 1] : c, d = j && !solid[q - SY] ? p[q - SY] : c, t = j < NY - 1 && !solid[q + SY] ? p[q + SY] : c, b = k && !solid[q - SZ] ? p[q - SZ] : c, f = k < NZ - 1 && !solid[q + SZ] ? p[q + SZ] : c;
      u[q] -= (r - l) * gx; v[q] -= (t - d) * gy; w[q] -= (f - b) * gz;
      // 벽 · 막힌 칸으로 들어가는 쪽만 없앤다
      if ((!i || solid[q - 1]) && u[q] < 0) u[q] = 0; if ((i === NX - 1 || solid[q + 1]) && u[q] > 0) u[q] = 0;
      if ((!j || solid[q - SY]) && v[q] < 0) v[q] = 0; if (j === NY - 1 && v[q] > 0) v[q] = 0;
      if ((!k || solid[q - SZ]) && w[q] < 0) w[q] = 0; if ((k === NZ - 1 || solid[q + SZ]) && w[q] > 0) w[q] = 0;
    }
    // ④ 물풀의 기움 — 물살이 밀고(빠를수록 덜 는다) 뿌리가 되돌린다. 막힌 칸도 계산한다(모래 바로 위 물풀 밑동이 그 칸을 읽는다)
    const k2 = BEND_W * BEND_W, c2 = 2 * BEND_Z * BEND_W;
    for (let q = primed ? slice : 0; q < N; q += primed ? 4 : 1) { ambientFlow(X(q % NX), Y(((q / NX) | 0) % NY), Z((q / SZ) | 0), time, box, tmp); ambX[q] = tmp[0]; ambZ[q] = tmp[2]; }
    primed = true; slice = (slice + 1) & 3;
    for (let q = 0; q < N; q++) {
      const up = solid[q] && q % SZ < SZ - SY ? q + SY : q, fx = ambX[q] + u[up], fz = ambZ[q] + w[up], s2 = Math.sqrt(fx * fx + fz * fz), g = TILT_MAX / (0.95 + s2);
      tvX[q] += (k2 * (fx * g - tiltX[q]) - c2 * tvX[q]) * dt; tvZ[q] += (k2 * (fz * g - tiltZ[q]) - c2 * tvZ[q]) * dt;
      tiltX[q] += tvX[q] * dt; tiltZ[q] += tvZ[q] * dt;
    }
  }

  const flow: Flow = {
    box, get u() { return u; }, get v() { return v; }, get w() { return w; }, tiltX, tiltZ, solid,
    step(dt, time, bodies) {
      if (!(dt > 0)) return 0;
      rest = Math.min(rest + dt, FLOW_DT * (FLOW_MAX_STEPS + 0.999));
      let n = 0;
      while (rest >= FLOW_DT - 1e-9 && n < FLOW_MAX_STEPS) { rest -= FLOW_DT; n++; once(time, bodies); }
      return n;
    },
    wake(x, y, z, out) { tri(u, v, w, (x + box.halfX) / hx - 0.5, (y - box.floor) / hy - 0.5, (z + box.halfZ) / hz - 0.5, out); },
    sample(x, y, z, time, out) {
      flow.wake(x, y, z, out); const a = out[0], b = out[1], c = out[2];
      ambientFlow(x, y, z, time, box, out); out[0] += a; out[1] += b; out[2] += c;
    },
    setSolid(blocked) { for (let k = 0, q = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++, q++) solid[q] = blocked(X(i), Y(j), Z(k)) ? 1 : 0; flow.clear(); },
    clear() { for (const a of [u, v, w, u1, v1, w1, p, tiltX, tiltZ, tvX, tvZ]) a.fill(0); rest = 0; primed = false; },
  };
  return flow;
}
