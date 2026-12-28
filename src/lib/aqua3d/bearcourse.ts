/** 북극곰이 다니는 길(2026-12-03) [사용자: "수영도 실제 북극곰 처럼 하지 않고 수영하는 빈도도 너무 적어"]
 *  예전엔 물범과 같은 길(물속 가운데를 도는 고리 + 절반은 쉼터)을 썼다 — 재 보니 헤엄치는 시간 36%, 빠르기 몸길이 0.05배/초(거의 떠 있다), 수면에 있는 건 11%,
 *  모래사장에선 90% 를 가만히 서 있었고 모래사장이 없는 단계(6 · 7)에선 물속 바닥에 서 있었다.
 *  진짜 북극곰은 수면에 머리를 내밀고 오래 헤엄치다 가끔 잠수하고, 뭍에 올라와 몸을 털고 걸어 다니다 다시 들어간다. 그래서 길을 통째로 따로 정한다:
 *   물가로 들어감 → 수면 헤엄(넓은 고리 · 8자 고리 — 몸길이 0.3배/초) · 잠수 두 번 → 물가로 돌아와 올라섬 → 몸 털기 → 걷기 · 냄새 맡기 · 둘러보기 → 다시 물로
 *  헤엄이 약 4분의 3. 모래사장이 없으면 뭍 없이 계속 헤엄친다(물속 바닥에 서지 않는다).
 *  높이는 앞발 · 뒷발 밑 모래를 따로 본다 — 발이 닿으면 서고(모래 + 다리 길이) 안 닿으면 뜬다(수면). 그 둘을 이으면 물가를 걸어 나오는 몸이 저절로 나온다.
 *  한 바퀴를 표(0.1초 간격)로 한 번 지어 두고 시각으로 읽는다 — 같은 시각 = 같은 자리. 여러 마리면 한 바퀴를 고르게 나눠 떨어져 다닌다. three 를 쓰지 않는다 */
import type { Course, Hall, Obstacle } from "./habits.ts";

/** 네발 움직임에 넘기는 값 — 앞발 · 뒷발이 땅에 닿은 정도 · 잠수한 정도 · 고개 돌리기(−1 ~ 1, 눌러서 볼 땐 더 크게) · 냄새 맡기(0 ~ 1) · 뒷발로 일어서기(0 ~ 1) · 몸 털기(0 ~ 1 진행, 0 이면 안 턴다)
 *  gf · gh — 앞발 · 뒷발 밑 모래가 몸 평면(선 자세의 발바닥)보다 얼마나 높은가(몸길이 배) */
export type Gait = { f: number; h: number; dive: number; look: number; sniff: number; rear: number; shake: number; gf: number; gh: number; /** 몸을 말고 자는 몫(2026-12-29) */ sleep?: number };
export type BearWorld = { wide: number; tall: number; deep: number; heightAt: (x: number, z: number) => number; /** 높이 y 의 물가 가로 자리 — 모래사장이 있는 수조만 */ shore?: (y: number, z?: number) => number; hall: Hall | null; obstacles: readonly Obstacle[]; /** 수면 높이(월드) */ water: number; floor: number; /** 확장 해변 오른쪽 끝(월드 x — 없으면 5·wide - 0.1) */ beachRight?: number };

/** 선 자세에서 몸 가운데(모델 원점)부터 발바닥까지 — 몸길이 배. bear-build 가 지은 모델과 같은 값(polarbear.test 가 잰다) */
export const BEAR_SOLE = 0.239;
/** 수면에 떠 있을 때 몸 가운데가 수면에서 얼마나 아래인가(몸길이 배) — 등이 물에 살짝 잠기고 머리는 물 밖 */
export const BEAR_FLOAT = 0.258;
/** 발이 놓이는 자리(몸 가운데에서 앞 +) — 앞발 · 뒷발 */
const FORE = 0.15, HIND = 0.35;
const SWIM_V = 0.3, DIVE_V = 0.36, WALK_V = 0.24, DT = 0.1;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), ease = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Table = { n: number; period: number; /** 8칸 + 3 빠르기: x y z · 방향 x y z · yaw 빠르기 · f h dive look sniff shake · 앞발 · 뒷발 밑 모래가 몸 평면보다 얼마나 높은가(몸길이 배) · 일어서기 · 뭍에 올 참이거나 있다(다른 동물이 비킨다) */ a: Float32Array; swim: number; /** 뭍에서 몸이 닿는 가장 앞쪽 z(월드 — 몸 길이 · 폭 포함). 뭍이 없으면 -Infinity */ lane: number };
const COLS = 18;
type P2 = [number, number];

/** 닫힌 캣멀롬(구심) — 길이를 따라 고른 점들 */
function spline(pts: readonly P2[], step: number): { x: number[]; z: number[]; mark: number[] } {
  const n = pts.length, X: number[] = [], Z: number[] = [], mark: number[] = [];
  const at = (i: number) => pts[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), d = (a: P2, b: P2) => Math.max(1e-3, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), m = 48;
    for (let k = 0; k < m; k++) {
      const t = t1 + ((t2 - t1) * k) / m, f = (c: 0 | 1) => { const A1 = ((t1 - t) * p0[c] + (t - t0) * p1[c]) / (t1 - t0), A2 = ((t2 - t) * p1[c] + (t - t1) * p2[c]) / (t2 - t1), A3 = ((t3 - t) * p2[c] + (t - t2) * p3[c]) / (t3 - t2), B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0), B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1); return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1); };
      X.push(f(0)); Z.push(f(1)); mark.push(i + k / m);
    }
  }
  // 고른 간격으로 다시
  const N = X.length, acc = [0]; for (let i = 0; i < N; i++) acc.push(acc[i] + Math.hypot(X[(i + 1) % N] - X[i], Z[(i + 1) % N] - Z[i]));
  const total = acc[N], M = Math.max(64, Math.round(total / step)), ox: number[] = [], oz: number[] = [], om: number[] = []; let j = 0;
  for (let i = 0; i < M; i++) { const s = (total * i) / M; while (acc[j + 1] < s) j++; const t = (s - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]), k = (j + 1) % N; ox.push(lerp(X[j], X[k], t)); oz.push(lerp(Z[j], Z[k], t)); om.push(lerp(mark[j], k ? mark[k] : n, t)); }
  return { x: ox, z: oz, mark: om };
}
/** 닫힌 줄을 가우스로 고른다(sd 는 칸 수) */
function blur(v: number[], sd: number): number[] {
  const n = v.length, r = Math.min(Math.floor(n / 2), Math.ceil(sd * 2.6)), w: number[] = []; let s = 0; for (let k = -r; k <= r; k++) { const g = Math.exp((-k * k) / (2 * sd * sd)); w.push(g); s += g; }
  return v.map((_, i) => { let a = 0; for (let k = -r; k <= r; k++) a += w[k + r] * v[(((i + k) % n) + n) % n]; return a / s; });
}

function build(L: number, w: BearWorld): Table {
  const { wide, tall, deep, water, floor, shore, hall } = w, glass = 5 * wide - 0.1, landRight = w.beachRight ? Math.max(glass, w.beachRight - 0.1) : glass, front = 3 * deep - 0.1, beach = !!shore;
  const swimY = water - BEAR_FLOAT * L, H = BEAR_SOLE * L;
  // 헤엄칠 수 있는 네모 — 왼쪽 유리 ~ 물가 둑(다리가 닿기 시작하는 곳 앞)
  const zb = Math.max(L * 0.3, front - L * 0.36), bank = shore ? Math.min(shore(swimY - L * 0.3, -zb * 0.5), shore(swimY - L * 0.3, 0)) : glass;
  const xl = -glass + L * 0.36, xr = Math.max(xl + L * 0.8, bank - L * (beach ? 0.5 : 0.36)), cx = (xl + xr) / 2, a = (xr - xl) / 2, q = (u: number, v: number): P2 => [cx + a * u, zb * v];
  // 물에서 도는 길 — 큰 고리 두 바퀴(시계 반대) → 8자. 고리는 45° 마다 한 점, 8자의 가운데에서 비스듬히 엇갈린다(모서리 없이 이어진다)
  const ring = (from: number, to: number, r = 0.96): P2[] => { const o: P2[] = []; for (let i = from; i <= to; i++) { const t = (i / 8) * Math.PI * 2, k = r * (1 - 0.07 * (Math.floor((i - 2) / 8) % 3)); o.push(q(k * Math.cos(t), k * Math.sin(t))); } return o; };
  const eight: P2[] = [q(0.56, 0.66), q(0.02, 0.03), q(-0.52, -0.68), q(-0.96, 0.02), q(-0.52, 0.7), q(0, -0.02), q(0.5, -0.66)];
  // 바퀴 수 — 헤엄 길이가 몸길이의 약 40배가 되게(작은 수조 · 큰 몸이면 더 돈다)
  const around = Math.PI * (3 * (a + zb) - Math.sqrt((3 * a + zb) * (a + 3 * zb))), laps = Math.max(1, Math.min(5, Math.round((34 * L) / around - 0.9)));
  let pts: P2[], landFrom = -1, landTo = -1;
  if (beach) {
    // 뭍 — 모래가 마른 곳에서 크게 한 바퀴 돌아 나온다. 들어오는 줄(뒤쪽) · 나가는 줄(앞쪽)
    const dryX = (z: number) => shore!(water + 0.02, z), rim = landRight - L * 0.42, zIn = -Math.min(front - L * 0.34, zb), room = (z: number) => rim - dryX(z) - L * 0.1;
    // 나가는 줄 — 뭍이 몸 하나 폭은 남는 가장 앞쪽(확장 해변 앞 물가 턱 안쪽)
    let zOut = zIn + L * 0.95; const zTop = Math.min(front - L * 0.4, zIn + L * 1.5, w.beachRight ? 1.55 * deep : front); for (let z = zIn + L * 0.72; z <= zTop; z += L * 0.06) if (room(z) > L * 0.12) zOut = z;
    const mid = (zIn + zOut) / 2, r = (zOut - zIn) / 2, farX = rim, edgeIn = bank + L * 0.1, edgeOut = Math.min(shore!(swimY - L * 0.3, zOut), rim - L * 0.3) + L * 0.1;
    const land: P2[] = [[edgeIn, zIn], [lerp(edgeIn, farX - r * 0.7, 0.55), zIn], [farX - r * 0.62, zIn + r * 0.1], [farX, mid - r * 0.12], [farX - r * 0.5, zOut - r * 0.08], [lerp(edgeOut, farX - r * 0.6, 0.45), zOut], [edgeOut, zOut]];
    pts = [...ring(3, 8 * laps), ...eight, [lerp(q(0.5, 0)[0], edgeIn, 0.55), lerp(q(0, -0.66)[1], zIn, 0.7)]];
    landFrom = pts.length; pts = [...pts, ...land]; landTo = pts.length - 1;
    pts.push([lerp(edgeOut, cx, 0.4), Math.min(zOut + L * 0.12, zb * 0.92)]);
  } else pts = [...ring(0, 8 * laps), ...eight];
  const step = L * 0.03, sp = spline(pts, step), n = sp.x.length, ds = (() => { let s = 0; for (let i = 0; i < n; i++) s += Math.hypot(sp.x[(i + 1) % n] - sp.x[i], sp.z[(i + 1) % n] - sp.z[i]); return s / n; })(), per = L / ds;
  // 유리 안 — 머리 · 엉덩이까지(확장 해변에선 오른쪽만 landRight)
  let X = blur(sp.x, per * 0.12), Z = blur(sp.z, per * 0.12);
  const dirs = () => { const k = Math.max(1, Math.round(per * 0.12)), dx: number[] = [], dz: number[] = []; for (let i = 0; i < n; i++) { const u = X[(i + k) % n] - X[(i - k + n) % n], v = Z[(i + k) % n] - Z[(i - k + n) % n], l = Math.hypot(u, v) || 1; dx.push(u / l); dz.push(v / l); } return [dx, dz]; };
  for (let it = 0; it < 12; it++) { const [dx, dz] = dirs(); X = blur(X.map((x, i) => { const pad = L * (0.5 * Math.abs(dx[i]) + 0.13 * Math.abs(dz[i])); return Math.max(-(glass - pad), Math.min(landRight - pad, x)); }), 2); Z = blur(Z.map((z, i) => { const m = front - L * (0.5 * Math.abs(dz[i]) + 0.13 * Math.abs(dx[i])); return Math.max(-m, Math.min(m, z)); }), 2); }
  const [DX, DZ] = dirs();
  const onLand = (i: number) => beach && sp.mark[i] >= landFrom + 0.2 && sp.mark[i] <= landTo + 0.6;
  // 잠수 — 헤엄 구간 가운데 두 곳. 깊이는 수조의 45% · 몸길이 1.2 안, 장식 · 터널 위로
  let top = floor; for (const o of w.obstacles) if (o.kind !== "hall") top = Math.max(top, floor + o.h * Math.min(tall, 1.6)); if (hall) top = Math.max(top, floor + hall.h * tall);
  const depth = Math.max(0, Math.min(0.95 * L, 0.42 * (water - floor), swimY - (top + L * 0.36))), dive = new Array<number>(n).fill(0);
  if (depth > L * 0.25) { const ramp = Math.round((2.9 * depth) / ds), hold = Math.round(0.8 * per),  endSwim = beach ? sp.mark.findIndex((m) => m >= landFrom - 1.2) : n; for (const c of [0.28, 0.72]) { const s0 = Math.round(c * endSwim); for (let k = 0; k < 2 * ramp + hold; k++) { const i = (s0 + k) % n; if (beach && s0 + k > endSwim) break; dive[i] = Math.max(dive[i], k < ramp ? ease(0, ramp, k) : k < ramp + hold ? 1 : 1 - ease(0, ramp, k - ramp - hold)); } } }
  // 높이 — 앞발 · 뒷발 밑을 따로
  const sand = (x: number, z: number) => Math.max(w.heightAt(Math.max(-glass, Math.min(landRight, x)), Math.max(-front, Math.min(front, z))), floor), Sf: number[] = [], Sh: number[] = [];
  for (let i = 0; i < n; i++) { const F = swimY - depth * dive[i]; Sf.push(Math.max(F, sand(X[i] + DX[i] * L * FORE, Z[i] + DZ[i] * L * FORE) + H)); Sh.push(Math.max(F, sand(X[i] - DX[i] * L * HIND, Z[i] - DZ[i] * L * HIND) + H)); }
  // 둑을 올라설 때 앞몸이 먼저 들린다 — 앞은 조금 일찍, 뒤는 조금 늦게 고른다
  const sf = blur(Sf, per * 0.13), sh = blur(Sh, per * 0.13).map((v, i) => Math.max(v, sand(X[i] - DX[i] * L * HIND, Z[i] - DZ[i] * L * HIND) + H * 0.94));
  for (let i = 0; i < n; i++) sf[i] = Math.max(sf[i], sand(X[i] + DX[i] * L * FORE, Z[i] + DZ[i] * L * FORE) + H * 0.94);
  const sfb = blur(sf, per * 0.05), shb = blur(sh, per * 0.05), Yc = sfb.map((v, i) => (v * HIND + shb[i] * FORE) / (FORE + HIND)), slope = sfb.map((v, i) => Math.max(-0.75, Math.min(0.75, (v - shb[i]) / (L * (FORE + HIND)))));
  const touch = (c: number, x: number, z: number) => ease(-0.07 * L, -0.012 * L, sand(x, z) + H - c), gf = blur(X.map((x, i) => touch(sfb[i], x + DX[i] * L * FORE, Z[i] + DZ[i] * L * FORE)), per * 0.03), gh = blur(X.map((x, i) => touch(shb[i], x - DX[i] * L * HIND, Z[i] - DZ[i] * L * HIND)), per * 0.03);
  // 빠르기 — 헤엄 · 잠수 · 걷기, 굽이에서는 조금 천천히. 뭍에서 멈추는 곳: 다 올라와 몸 털기 → 냄새 맡기 → 둘러보기
  const cur = X.map((_, i) => { const k = Math.max(2, Math.round(per * 0.15)), b = (i + k) % n, c = (i - k + n) % n, d = Math.atan2(DX[c] * DZ[b] - DZ[c] * DX[b], DX[c] * DX[b] + DZ[c] * DZ[b]); return Math.abs(d) / ((2 * k) / per); });
  const speed = blur(X.map((_, i) => { const g = Math.min(gf[i], gh[i]), wet = lerp(SWIM_V, DIVE_V, dive[i]); return lerp(wet, WALK_V, Math.max(g, 0.6 * Math.max(gf[i], gh[i]))) / (1 + 0.16 * cur[i]); }), per * 0.15);
  type Stop = { i: number; sec: number; kind: "shake" | "sniff" | "look" | "rear" | "sleep"; lap?: number };
  const stops: Stop[] = [];
  if (beach) {
    let up = -1, down = -1; for (let i = 0; i < n; i++) if (onLand(i) && gh[i] > 0.97 && gf[i] > 0.97) { if (up < 0) up = i; down = i; }
    if (up >= 0) { const span = down - up; stops.push({ i: up + Math.round(0.1 * span), sec: 2.6, kind: "shake" }, { i: up + Math.round(0.42 * span), sec: 6.5, kind: "sniff", lap: 0 }, { i: up + Math.round(0.72 * span), sec: 8.5, kind: "rear", lap: 0 }, { i: up + Math.round(0.72 * span), sec: BEAR_NAP, kind: "sleep", lap: 1 }); }
  } else stops.push({ i: Math.round(0.33 * n), sec: 4, kind: "look" });
  // 길이 → 시간
  const rows: { i: number; v: number; look: number; sniff: number; shake: number; rear: number; sleep: number }[] = []; let s = 0, swimT = 0, all = 0; const brake = L * 0.16;
  // 모래사장이 있으면 두 바퀴가 한 표다(2026-12-29) — 첫 바퀴는 냄새 맡고 일어서고, 둘째 바퀴는 같은 뭍에서 몸을 말고 잔다(뭍에 있는 몫은 그대로)
  const total = n * ds;
  for (let lap = 0; lap < (beach ? 2 : 1); lap++) {
  const here = stops.filter((k) => k.lap === undefined || k.lap === lap), stopAt = new Map<number, Stop>(); for (const k of here) stopAt.set(k.i, k);
  let pi = 0; s = 0;
  while (s < total) {
    const i = Math.min(n - 1, Math.floor(s / ds)), fr = s / ds - i; let v = lerp(speed[i], speed[(i + 1) % n], fr) * L;
    for (const k of here) { const d = Math.abs(k.i * ds - s); if (d < brake) v *= Math.max(0.1, Math.sqrt(d / brake)); }
    for (; pi <= i; pi++) { const k = stopAt.get(pi); if (k) { const m = Math.round(k.sec / DT); for (let j = 0; j < m; j++) { const u = (j + 0.5) / m, env = ease(0, 0.18, u) * (1 - ease(0.82, 1, u)); rows.push({ i: pi, v: 0, look: k.kind === "look" || k.kind === "rear" ? ease(0.2, 0.35, u) * (1 - ease(0.7, 0.82, u)) * Math.sin((u - 0.2) * Math.PI * 3.2) : 0, rear: k.kind === "rear" ? ease(0, 0.22, u) * (1 - ease(0.85, 0.93, u)) : 0, sniff: k.kind === "sniff" ? env : 0, shake: k.kind === "shake" ? clamp01((u - 0.16) / 0.6) % 1 : 0, sleep: k.kind === "sleep" ? ease(0, 0.16, u) * (1 - ease(0.9, 1, u)) : 0 }); all += DT; if (!beach) swimT += DT; } } }
    rows.push({ i: i + fr, v, look: 0, sniff: 0, shake: 0, rear: 0, sleep: 0 }); all += DT; if (gf[i] < 0.5 && gh[i] < 0.5) swimT += DT; s += v * DT;
  }
  }
  const N = rows.length, A = new Float32Array(N * COLS), val = (v: number[], f: number) => { const i = Math.floor(f), t = f - i; return lerp(v[i % n], v[(i + 1) % n], t); };
  for (let k = 0; k < N; k++) {
    const r = rows[k], o = k * COLS, dx = val(DX, r.i), dz = val(DZ, r.i), hl = Math.hypot(dx, dz) || 1, sl = val(slope, r.i), g = Math.max(val(gf, r.i), val(gh, r.i)), dv = val(dive, r.i);
    // 잠수 길의 기울기 — 길이를 따라 잰 오르내림. 수면에선 머리 쪽이 조금 들린다
    const kk = Math.max(1, Math.round(per * 0.1)), yi = Math.round(r.i) % n, climb = (Yc[(yi + kk) % n] - Yc[(yi - kk + n) % n]) / (2 * kk * ds), pitch = g > 0.02 ? lerp(climb, sl, ease(0.02, 0.4, g)) : climb + 0.06 * (1 - dv);
    A[o] = val(X, r.i); A[o + 1] = val(Yc, r.i); A[o + 2] = val(Z, r.i); A[o + 3] = dx / hl; A[o + 4] = Math.max(-0.75, Math.min(0.75, pitch)); A[o + 5] = dz / hl; A[o + 7] = val(gf, r.i); A[o + 8] = val(gh, r.i); A[o + 9] = ease(0.12, 0.6, dv); A[o + 10] = r.look; A[o + 11] = r.sniff; A[o + 12] = r.shake; A[o + 15] = r.rear; A[o + 17] = r.sleep;
    { const x = A[o], y = A[o + 1], z = A[o + 2], m = Math.sqrt(1 + A[o + 4] * A[o + 4]), at = (d: number) => (sand(x + (A[o + 3] * d * L) / m, z + (A[o + 5] * d * L) / m) + H - (y + (A[o + 4] * d * L) / m)) / L; A[o + 13] = Math.max(-0.09, Math.min(0.1, at(FORE))); A[o + 14] = Math.max(-0.09, Math.min(0.1, at(-HIND))); }
  }
  for (let k = 0; k < N; k++) { const b = ((k + 2) % N) * COLS, c = ((k - 2 + N) % N) * COLS; A[k * COLS + 6] = -Math.atan2(A[c + 3] * A[b + 5] - A[c + 5] * A[b + 3], A[c + 3] * A[b + 3] + A[c + 5] * A[b + 5]) / (4 * DT); }
  // 뭍에 올 참 — 올라서기 14초 전부터 비켜나기 시작해 5초 전엔 다 비키고, 물에 들어가고 3초 뒤부터 10초에 걸쳐 돌아온다
  for (let k = 0; k < N; k++) if (A[k * COLS + 7] > 0.5 || A[k * COLS + 8] > 0.5) for (let j = -150; j <= 140; j++) { const w = j < 0 ? ease(-14, -5, j * DT) : 1 - ease(3, 13, j * DT), o = (((k + j) % N) + N) % N * COLS + 16; if (w > A[o]) A[o] = w; }
  // 뭍에서 곰 몸이 차지하는 줄의 앞쪽 끝(2026-12-24) — 발이 모래에 닿은 줄마다 몸 가운데 z + 몸이 z 로 뻗은 만큼(길이의 절반 · 폭 0.2)
  let lane = -Infinity; for (let k = 0; k < N; k++) { const o = k * COLS; if (A[o + 7] > 0.02 || A[o + 8] > 0.02) lane = Math.max(lane, A[o + 2] + L * (0.5 * Math.abs(A[o + 5]) + 0.2 * Math.abs(A[o + 3]))); }
  return { n: N, period: N * DT, a: A, swim: swimT / all, lane };
}

const TABLES = new Map<string, { t: Table; obs: readonly Obstacle[] }>();
/** 이 수조 · 몸길이의 한 바퀴 표 — 처음 볼 때 한 번 짓는다 */
export function bearTable(L: number, w: BearWorld): Table {
  const key = [L.toFixed(2), w.wide.toFixed(3), w.tall.toFixed(3), w.deep.toFixed(3), w.shore ? 1 : 0, w.beachRight?.toFixed(2) ?? "-", w.hall?.kind ?? "-"].join("|"), hit = TABLES.get(key);
  if (hit && hit.obs === w.obstacles) return hit.t;
  if (TABLES.size > 12) TABLES.clear();
  const t = build(L, w); TABLES.set(key, { t, obs: w.obstacles }); return t;
}
/** 북극곰이 뭍에서 한 번 자는 시간(초) */
export const BEAR_NAP = 18;
const G = (): Gait => ({ f: 0, h: 0, dive: 0, look: 0, sniff: 0, rear: 0, shake: 0, gf: 0, gh: 0 });
const land0 = (g: Gait) => Math.min(g.f, g.h);
/** 시각 → 표의 줄(소수) */
const rowAt = (t: Table, id: number, seconds: number, share: number, count: number) => { const h = (Math.imul(id, 2654435761) >>> 0) / 4294967296, u = (seconds / DT + t.n * (h * (count > 1 ? 0 : 1) + share / Math.max(1, count))) % t.n; return u < 0 ? u + t.n : u; };
/** 포유류 가족(북극곰 어미 · 새끼, 2026-12-10) — 어미 표의 현재 자리 pMom 에서 경로 거리(호길이) targetDist 만큼 뒤따르는 줄(소수)을 찾는다.
 *  어미가 멈춰 냄새 맡거나 일어서면(이동 거리 0) 정지 구간을 저절로 건너뛰어 어미 바로 뒤에 멈춰 서므로 절대 겹치지 않는다 */
function bearFollowRow(t: Table, pMom: number, targetDist: number): number {
  const N = t.n, A = t.a;
  let cur = Math.floor(pMom) % N;
  const frac = pMom - Math.floor(pMom);
  const next = (cur + 1) % N;
  let px = A[cur * COLS] + (A[next * COLS] - A[cur * COLS]) * frac;
  let pz = A[cur * COLS + 2] + (A[next * COLS + 2] - A[cur * COLS + 2]) * frac;
  let dist = 0;
  const maxSteps = Math.max(1, Math.floor(N * 0.45));
  for (let step = 0; step < maxSteps; step++) {
    const nx = A[cur * COLS], nz = A[cur * COLS + 2];
    const seg = Math.hypot(px - nx, pz - nz);
    if (dist + seg >= targetDist && seg > 1e-6) {
      const need = (targetDist - dist) / seg;
      const prevFrac = step === 0 ? frac : 1;
      const res = cur + prevFrac * (1 - need);
      return ((res % N) + N) % N;
    }
    dist += seg;
    px = nx; pz = nz;
    cur = (cur - 1 + N) % N;
  }
  return cur;
}
/** 북극곰이 뭍에 올 참이거나 있는 정도(0 ~ 1) — 물범 · 펭귄처럼 모래사장에서 쉬던 동물이 그만큼 물로 비킨다(진짜로도 달아난다. 2026-12-03 — 좁은 모래사장에서 곰이 쉬던 몸을 뚫고 지나갔다) */
export function bearNear(id: number, seconds: number, L: number, w: BearWorld, share: number, count: number, leader?: { id: number; L: number }): number {
  if (!w.shore) return 0;
  const useFam = !!leader && share > 0;
  const t = bearTable(leader ? leader.L : L, w);
  const pMom = leader ? rowAt(t, leader.id, seconds, 0, 1) : rowAt(t, id, seconds, share, count);
  const p = useFam ? bearFollowRow(t, pMom, share * 0.54 * (leader!.L + L)) : pMom;
  const i = Math.floor(p) % t.n, f = p - Math.floor(p);
  return lerp(t.a[i * COLS + 16], t.a[((i + 1) % t.n) * COLS + 16], f);
}
/** 북극곰이 뭍에서 걷는 줄의 앞쪽 끝(월드 z) — 이보다 앞(+z)에 자리 잡은 동물은 곰과 닿지 않는다. 뭍이 없으면 -Infinity */
export const bearLane = (L: number, w: BearWorld): number => (w.shore ? bearTable(L, w).lane : -Infinity);
/** 시각 seconds 의 자리 · 방향(월드). leader 를 주면(북극곰 가족) 어미 길을 호길이 간격으로 뒤따른다. 돌려주는 값 = 뭍에 있는 정도(0 ~ 1) */
export function bearCourse(id: number, seconds: number, L: number, w: BearWorld, share: number, count: number, c: Course & { gait?: Gait }, leader?: { id: number; L: number }): number {
  const useFam = !!leader && share > 0;
  const leadL = leader ? leader.L : L;
  const t = bearTable(leadL, w);
  const pMom = leader ? rowAt(t, leader.id, seconds, 0, 1) : rowAt(t, id, seconds, share, count);
  // 뒤따르는 곰은 저마다 다르게(2026-12-29) — 간격이 늘었다 줄었다 하고, 물에선 옆 · 아래로 비껴 헤엄친다(예전엔 같은 길을 똑같이 되풀이했다)
  const own = useFam ? ((Math.imul(id, 2654435761) >>> 0) / 4294967296) * 6.283 : 0;
  const p = useFam ? bearFollowRow(t, pMom, share * 0.54 * (leadL + L) * (1.13 + 0.08 * Math.sin(seconds * 0.17 + own))) : pMom;
  const i = Math.floor(p) % t.n, f = p - Math.floor(p), a = i * COLS, b = ((i + 1) % t.n) * COLS, A = t.a;
  const z0 = ((i - 1 + t.n) % t.n) * COLS, z3 = ((i + 2) % t.n) * COLS, f2 = f * f, f3 = f2 * f;
  // 자리는 3차로 이어 빠르기가 0.1초마다 꺾이지 않게
  const cub = (k: number) => { const m1 = (A[b + k] - A[z0 + k]) / 2, m2 = (A[z3 + k] - A[a + k]) / 2; return (2 * f3 - 3 * f2 + 1) * A[a + k] + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * A[b + k] + (f3 - f2) * m2; }, lin = (k: number) => A[a + k] + (A[b + k] - A[a + k]) * f;
  c.x = cub(0); c.y = cub(1); c.z = cub(2); c.dx = lin(3); c.dy = lin(4); c.dz = lin(5); c.turn = lin(6);
  const g = (c.gait ??= G()); g.f = lin(7); g.h = lin(8); g.dive = lin(9); g.look = lin(10); g.sniff = lin(11); g.shake = A[a + 12] > 0 && A[b + 12] > 0 ? lin(12) : 0; g.gf = lin(13); g.gh = lin(14); g.rear = lin(15); g.sleep = lin(17);
  // 새끼가 어미 표를 따를 때는 제 다리 길이(BEAR_SOLE) · 수면 잠김(BEAR_FLOAT)으로 높이를 맞춰 발이 정확히 모래에 닿고 머리가 수면에 뜬다
  if (useFam && L !== leadL) {
    const gr = Math.max(g.f, g.h);
    c.y += lerp(BEAR_FLOAT * (leadL - L), BEAR_SOLE * (L - leadL), gr);
  }
  if (useFam) {
    const wet = 1 - ease(0, 0.15, Math.max(g.f, g.h)), h = Math.hypot(c.dx, c.dz) || 1, sx = -c.dz / h, sz = c.dx / h, side = L * 0.24 * wet * Math.sin(seconds * 0.29 + own * 2), v = L * 0.24 * wet * 0.29 * Math.cos(seconds * 0.29 + own * 2) / (0.35 * L);
    c.x += sx * side; c.z += sz * side; c.y -= L * 0.09 * wet * (0.5 + 0.5 * Math.sin(seconds * 0.23 + own)); c.dx += sx * v; c.dz += sz * v; const n = Math.hypot(c.dx, c.dy, c.dz) || 1; c.dx /= n; c.dy /= n; c.dz /= n;
    // 어미가 멈춰 냄새 맡거나 일어선 동안 새끼는 제 할 일 — 둘러보고, 모래를 파고, 잠깐 일어서 본다
    const j = Math.floor(pMom) % t.n * COLS, stop = Math.max(A[j + 11], A[j + 15]) * land0(g), turn = Math.sin(seconds * 0.45 + own);
    g.look = lerp(g.look, 0.9 * Math.sin(seconds * 0.8 + own * 3), stop); g.sniff = Math.max(g.sniff, stop * ease(0.35, 0.7, turn)); g.rear = Math.max(g.rear, stop * ease(0.5, 0.85, -turn) * 0.8); g.sleep = Math.max(g.sleep, A[j + 17] * land0(g));
  }
  const land = Math.min(g.f, g.h);
  c.land = land; c.sleep = g.sleep ?? 0; c.effort = 1; c.amp = 1 - 0.6 * land; c.pulse = 0; c.ground = 0; c.puff = -1; c.hover = 0; c.feed = 0; c.upright = 0; c.belly = 0; c.vtop = L * 0.5;
  // 물속으로 들어갈 때 털 사이 공기가 거품 줄로 빠져나온다(엔진의 거품 줄)
  c.burst = g.dive > 0.02 && g.dive < 0.98 && c.dy < -0.12 ? 0.6 : 0;
  return land;
}
