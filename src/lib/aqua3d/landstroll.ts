/** 뭍에서 걷는 길(2026-12-28) [사용자: "해변에서 이동이 가능한 모든 개체들은 지금 해변에서 걸음이 너무 어색해 실제로 땅에 닿지 않는듯한 움직임이야 모두 개선해봐"]
 *  예전엔 자리를 사인파(좌우 · 앞뒤 따로)로 흔들고 머리 방향은 다른 식으로 정했다 — 재 보니 몸이 보는 쪽과 실제로 가는 쪽이 가운데값 15 ~ 48° 어긋나 옆으로 미끄러졌고,
 *  갓파 · 유진은 걷기 시작 · 끝 38% 동안 다른 쪽을 보며 옆걸음했고, 물가에서 쉼터까지 5초에 몸길이 10배 넘게 미끄러져 올라갔다. 발이 아무리 잘 디뎌도 땅에 안 닿은 것처럼 보인다.
 *  이제 몸을 한 대의 외바퀴처럼 굴린다: 늘 보는 쪽으로만 나아가고, 방향은 정해진 빠르기 안에서 돌고, 많이 틀어야 하면 서서 돈다. 빠르기는 몸길이(그려진 크기) 배라 작게 그려진 몸도 제 걸음으로 걷는다.
 *  뭍에 올라와 있는 한 번(dur 초)을 0.1초 표로 지어 두고 시각으로 읽는다 — 물가 앞(entry)에서 뭍 쪽을 보고 시작해, 쉼터로 걸어가 둘레를 거닐다 서다 하고, 때가 되면 물가로 돌아와 물 쪽을 보고 끝난다.
 *  같은 값 = 같은 길(Math.random 없음). */

import { strayCost, type Avoid } from "./beachspots.ts";
/** 마른 모래 — 월드(가로 x · 앞뒤 z). xMin 은 앞뒤에 따라 다르다(물가가 비스듬하다) */
export type StrollArea = { xMin: (z: number) => number; xMax: number; zMin: number; zMax: number };
export type StrollSpec = {
  seed: number; dur: number; /** 그려진 몸길이 */ L: number; /** 걷는 빠르기(몸길이 배/초) */ v: number;
  area: StrollArea; /** 물가 앞 마른 자리의 가로 — 앞뒤 z 에서 */ entry: (z: number) => number;
  /** 쉼터 */ x: number; z: number; /** 쉼터 둘레로 거니는 반지름(몸길이 배) */ range: number;
  /** 서 있는 몫(0 ~ 0.85) */ stand: number;
  /** 남이 누운 자리(2026-12-29) — 갈 곳과 물가로 드나드는 줄을 이 자리들을 비켜 고른다. 안 주면 예전 그대로 */ avoid?: readonly Avoid[];
  /** 사람 몸(갓파 · 유진) — k 번째로 갈 곳 · 서 있는 초 · 서서 보는 방향(서 있은 초마다) */
  human?: { goal: (k: number) => [number, number]; stop: (k: number) => number; face: (k: number, t: number) => number };
};
/** a 는 몸이 보는 각(이어진 값 — x = cos a, z = sin a) · v 는 빠르기(월드/초) · k 는 몇 번째 멈춤인가 */
export type StrollPlan = { n: number; dur: number; x: Float32Array; z: Float32Array; a: Float32Array; v: Float32Array; k: Uint16Array; /** 누워 자는 정도(0 ~ 1) */ s: Float32Array };
export type StrollPose = { x: number; z: number; a: number; v: number; k: number; /** 누워 자는 정도(0~1) */ s?: number };
/** 뭍에서 한 번 누워 자는 길이(초) — 머무는 시간의 3분의 1쯤. 짧게 머물면 안 잔다 */
export const LAND_NAP_MIN = 9, LAND_NAP_MAX = 26;

const DT = 0.1, clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ramp = (x: number) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const hash = (s: number, k: number) => { let h = (Math.imul((s | 0) ^ 0x3c6ef372, 2654435761) ^ Math.imul((k | 0) + 29, 2246822519)) >>> 0; h = Math.imul(h ^ (h >>> 15), 3266489917) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** 물가에 일찍 닿아 물을 보고 선 채 기다리는 초(끝에서부터 거의 안 움직인 시간) */
export function idleTail(p: StrollPlan): number { let i = p.n; while (i > 0 && Math.hypot(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1]) < 1e-3 * DT) i--; return (p.n - i) * DT; }
/** 돌아서는 때를 늦춰 물가에서 멈칫하는 시간을 줄인 길(2026-12-30) — 예전엔 넉넉히 잡은 여유가 그대로 남아 물 앞에서 5 ~ 7초를 굳은 채 서 있다가 들어갔다.
 *  남은 만큼 늦게 떠나 보고, 못 닿으면(끝이 물가가 아니면) 그 전 길을 쓴다 */
export const EDGE_WAIT = 0.8;
export function buildStroll(o: StrollSpec): StrollPlan {
  let best = walkStroll(o, 0), late = 0, wait = idleTail(best);
  for (let k = 0; k < 4 && wait > EDGE_WAIT + 0.4; k++) {
    const step = (wait - EDGE_WAIT) * (k < 2 ? 1 : 0.5), p = walkStroll(o, late + step), w = idleTail(p);
    const off = Math.abs(p.x[p.n] - o.entry(p.z[p.n])), face = Math.abs(Math.atan2(Math.sin(p.a[p.n] - Math.PI), Math.cos(p.a[p.n] - Math.PI)));
    if (off > o.L * 0.16 || face > 0.35 || w >= wait) break;
    best = p; late += step; wait = w;
  }
  return best;
}
function walkStroll(o: StrollSpec, late: number): StrollPlan {
  const n = Math.max(1, Math.ceil(o.dur / DT)), p: StrollPlan = { n, dur: o.dur, x: new Float32Array(n + 1), z: new Float32Array(n + 1), a: new Float32Array(n + 1), v: new Float32Array(n + 1), k: new Uint16Array(n + 1), s: new Float32Array(n + 1) };
  const { L, area } = o, V = o.v * L, W = clamp(2.4 * o.v, 0.55, 1.9), inX = (x: number, z: number) => clamp(x, Math.min(area.xMax, area.xMin(z)), area.xMax), inZ = (z: number) => clamp(z, area.zMin, area.zMax);
  const hz = inZ(o.z), av = o.avoid?.length ? o.avoid : undefined;
  // 물가로 드나드는 줄 — 곧장이 남의 자리에 막히면 앞뒤로 비켜난 줄을 고른다(가는 거리는 1.2배 안)
  const lane = (x: number, z: number) => { if (!av) return z; let best = z, cost = strayCost(av, x, z, o.entry(z), z); for (let k = 1; k <= 8 && cost > 0; k++) for (const s of [1, -1]) { const q = inZ(z + s * k * L * 0.35), ex1 = o.entry(q), dz = Math.abs(q - z); if (dz > 0.66 * Math.abs(x - ex1)) continue; const c = strayCost(av, x, z, ex1, q) + dz * 0.04; if (c < cost) { cost = c; best = q; } } return best; };
  const z0 = lane(inX(o.x, hz), hz), ex = o.entry(z0);
  // 물가까지 걷는 시간 + 도는 시간 — 비켜 돌아갈 줄이면 그 줄의 길이로(곧장이면 예전 식 그대로다)
  const back = (x: number, z: number) => { const q = lane(x, z); return Math.hypot(x - o.entry(q), z - q) / (V * 0.8) + Math.PI / W; };
  // 쉼터가 멀면 머무는 시간의 4분의 1 안에 걸어갈 수 있는 데까지만
  const far = Math.max(L * 1.2, V * o.dur * 0.26), hx = inX(Math.min(o.x, ex + far), hz);
  let x = ex, z = z0, a = 0, v = 0, w = 0, k = 0, gx = hx, gz = hz, mode = Math.hypot(hx - ex, hz - z0) > L * 0.4 || o.human ? 0 : 1, since = 0, wait = 1.5 + 2 * hash(o.seed, 1), leaving = false, tries = 0, nap = 0, slept = false;
  // 사람 몸의 k 번째로 갈 곳 — 남의 자리면 그 다음다음 곳을 본다
  const goal = (k: number): [number, number] => { let best: [number, number] = [x, z], cost = Infinity; for (let j = 0; j < (av ? 7 : 1); j++) { const [qx, qz] = o.human!.goal(k + j * 1009), z1 = inZ(qz), x1 = inX(qx, z1), c = strayCost(av, x, z, x1, z1); if (c < cost) { cost = c; best = [x1, z1]; } if (!c) break; } return best; };
  if (o.human) { [gx, gz] = goal(0); const d = Math.hypot(gx - x, gz - z), m = V * Math.min(11, o.dur * 0.24); if (d > m) { gx = x + ((gx - x) * m) / d; gz = z + ((gz - z) * m) / d; } }
  const next = () => {
    k++; tries = 0;
    if (o.human) { [gx, gz] = goal(k); const d = Math.hypot(gx - x, gz - z), m = V * 14; if (d > m) { gx = x + ((gx - x) * m) / d; gz = z + ((gz - z) * m) / d; } return; }
    // 셋 가운데 지금 보는 쪽에서 가장 덜 꺾이는 곳 — 제자리에서 뒤로 도는 일이 드물게
    let best = 1e9; for (let c = 0; c < (av ? 14 : 4); c++) {
      const c1 = c < 4 ? c : 1000 + c, t = hash(o.seed, k * 8 + c1) * Math.PI * 2, r = L * o.range * (0.45 + 0.55 * hash(o.seed, k * 8 + c1 + 4)) * (c < 8 ? 1 : 0.5), z1 = inZ(hz + Math.sin(t) * r), x1 = inX(hx + Math.cos(t) * r, z1), d = Math.hypot(x1 - x, z1 - z);
      const s = Math.abs(wrap(Math.atan2(z1 - z, x1 - x) - a)) + (d < L * 0.9 ? 3 * (1 - d / (L * 0.9)) : 0) + 5 * strayCost(av, x, z, x1, z1); if (s < best) { best = s; gx = x1; gz = z1; }
    }
  };
  for (let i = 0; i <= n; i++) {
    const t = i * DT; p.x[i] = x; p.z[i] = z; p.a[i] = a; p.v[i] = v; p.k[i] = k;
    p.s[i] = nap ? ramp((since - 0.9) / 1.6) * ramp((nap - 0.6 - since) / 1.1) : 0;
    // 돌아갈 때 — 물가까지 걷는 시간 + 도는 시간 + 여유
    if (!leaving && o.dur - t < (Math.hypot(x - o.entry(z), 0) * (av ? 1.2 : 1)) / (V * 0.8) + Math.PI / W + 2.6 - late && (!av || o.dur - t < back(x, z) + 2.6 - late)) { leaving = true; mode = 0; since = 0; gz = lane(x, z); gx = o.entry(gz); }
    const dx = gx - x, dz = gz - z, d = Math.hypot(dx, dz); let want = a, go = 0;
    if (mode === 0) {
      const near = leaving ? L * 0.12 : L * 0.3;
      if (d < near || since > (leaving ? 1e9 : 40)) { mode = 1; since = 0; const leg = Math.max(2, (L * o.range) / V), st = clamp(o.stand, 0, 0.85); wait = o.human ? o.human.stop(k) : Math.max(2.2, leg * (st / (1 - st)) * (0.55 + 0.9 * hash(o.seed, k * 8 + 7)));
        // 한 번 올라와 한 번 잔다 — 첫 멈춤은 둘러보고, 그다음 멈춤에 눕는다. 돌아갈 시간을 남기고 잘 수 있을 때만
        if (!slept && !leaving && t > o.dur * 0.2) { const room = o.dur - t - (back(x, z) + 5.5), len = Math.min(room, clamp(o.dur * (0.3 + 0.12 * hash(o.seed, 5)), LAND_NAP_MIN, o.human ? 10 : LAND_NAP_MAX)); if (len >= LAND_NAP_MIN) { slept = true; nap = wait = len; } } }
      else { const e = wrap(Math.atan2(dz, dx) - a); want = a + e; go = clamp((Math.cos(e) - 0.25) / 0.6, 0, 1) * clamp(d / (L * 0.7), 0.25, 1); if (d < L * 0.8 && Math.abs(e) > 0.6 && tries < 60) { go *= 0.4; tries++; } }
    }
    if (mode === 1) {
      if (leaving) want = a + wrap(Math.PI - a); else if (o.human) want = a + wrap(o.human.face(k, nap ? 0 : since) - a);
      if (!leaving && since > wait) { mode = 0; since = 0; nap = 0; next(); }
    }
    since += DT;
    // 도는 빠르기 · 걷는 빠르기 모두 서서히(가속 0.35 · 0.45초)
    const err = wrap(want - a); w += (clamp(err * 2.6, -W, W) - w) * (1 - Math.exp(-DT / 0.3)); if (Math.abs(w * DT) > Math.abs(err) && err * w > 0) w = err / DT;
    v += (go * V - v) * (1 - Math.exp(-DT / (go * V > v ? 0.5 : 0.22))); if (v < V * 0.004) v = 0;
    // 모래 끝 — 밖을 보고 다가가면 느려지고 서서 돈다. 예전엔 끝에 닿은 채 자리만 잘라 0.5초쯤 옆으로 밀렸다(끝을 따라 걷는 6° 안은 둔다)
    const am = a + (w * DT) / 2, sx = Math.cos(am), sz = Math.sin(am), edge = (room: number, out: number) => (out > 0.1 ? Math.max(0, room) / (out - 0.1) / 0.6 : 1e9), zl = Math.min(area.xMin(z), o.entry(z), ex);
    v = Math.min(v, edge(sz > 0 ? area.zMax - z : z - area.zMin, Math.abs(sz)), edge(sx > 0 ? Math.max(area.xMax, ex) - x : x - zl, Math.abs(sx)));
    a += w * DT; x += Math.cos(am) * v * DT; z += Math.sin(am) * v * DT;
    const zc = inZ(z), lo = Math.min(area.xMin(zc), o.entry(zc), ex); z = zc; x = clamp(x, lo, Math.max(area.xMax, ex));
  }
  return p;
}
export function readStroll(p: StrollPlan, t: number, out: StrollPose): StrollPose {
  const f = clamp(t, 0, p.dur) / DT, i = Math.min(p.n - 1, Math.floor(f)), u = Math.min(1, f - i), j = i + 1, m = (q: Float32Array) => q[i] + (q[j] - q[i]) * u;
  out.x = m(p.x); out.z = m(p.z); out.a = m(p.a); out.v = t <= 0 || t >= p.dur ? 0 : m(p.v); out.k = p.k[i]; out.s = t <= 0 || t >= p.dur ? 0 : m(p.s); return out;
}
