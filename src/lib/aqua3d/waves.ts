/** 물결 그림(2026-12-05) [사용자: "물 하고 해변쪽 훨씬 더 진짜처럼 업그레이드"]
 *
 *  예전 수면 · 바닥 일렁임은 sin 몇 개를 곱한 식이라 흰 실과 점이 떠 있는 무늬로 보였다. 이제 파도 하나를 정해 놓고(이어 붙는 파도 70개의 합)
 *   ① 그 기울기를 그림으로 — 수면의 반사 · 굴절 · 거품이 읽는다(WAVE: rg = 기울기, b = 높이, a = 거품 무늬)
 *   ② 그 파도가 햇빛을 꺾어 바닥에 모으는 자리를 빛알 하나하나 따라가 그림으로 — 바닥 · 물고기 · 장식의 일렁임이 읽는다(CAUSTIC: rgb = 빨강 · 초록 · 파랑이 꺾이는 만큼 조금씩 다른 자리)
 *  수조를 처음 열 때 한 번 굽는다(모듈에 둔다 — 다시 열 때는 그대로). 같은 씨앗 = 같은 그림이라 시험도 같은 배열을 읽는다.
 *  three 를 모르는 순수 계산이다. 텍스처는 waterlight.ts 가 만든다. */

export const WAVE_SIZE = 256;
/** 그림 한 장이 덮는 월드 길이 — 바닥 일렁임의 그물코가 1 ~ 1.5 칸이 되게(물고기 몸길이쯤) */
export const CAUSTIC_TILE = 7.5;
export const WAVE_TILE = 9;

const rnd = (n: number) => { const x = Math.sin(n * 91.345 + 47.853) * 43758.5453; return x - Math.floor(x); };

type Wave = { i: number; j: number; a: number; p: number };
/** 이어 붙는 파도들 — 한 장 안에 정수 번 들어가는 파도만. 가로세로 어느 쪽으로도 고르게(그물 무늬), 잔물결일수록 낮게 */
function waveSet(seed: number, count: number, kMin: number, kMax: number, slope: number): Wave[] {
  const out: Wave[] = [];
  for (let n = 0, tries = 0; n < count && tries < count * 20; tries++) {
    const ang = rnd(seed + tries * 3.1) * Math.PI * 2, k = kMin + (kMax - kMin) * rnd(seed + tries * 5.7 + 1) ** 1.6;
    const i = Math.round(Math.cos(ang) * k), j = Math.round(Math.sin(ang) * k), len = Math.hypot(i, j);
    if (len < kMin - 0.5 || (i === 0 && j === 0)) continue;
    out.push({ i, j, a: len ** -slope, p: rnd(seed + tries * 7.3 + 2) * Math.PI * 2 }); n++;
  }
  return out;
}
/** 높이 · 기울기 — sin(a+b) 를 가로 · 세로 표로 나눠 파도마다 곱셈 몇 번으로 */
function field(waves: Wave[], size: number) {
  const h = new Float32Array(size * size), gx = new Float32Array(size * size), gz = new Float32Array(size * size);
  const sx = new Float32Array(size), cx = new Float32Array(size), TAU = Math.PI * 2;
  for (const w of waves) {
    for (let x = 0; x < size; x++) { const t = TAU * w.i * x / size; sx[x] = Math.sin(t); cx[x] = Math.cos(t); }
    for (let y = 0; y < size; y++) {
      const t = TAU * w.j * y / size + w.p, sy = Math.sin(t), cy = Math.cos(t);
      for (let x = 0; x < size; x++) {
        const s = sx[x] * cy + cx[x] * sy, c = cx[x] * cy - sx[x] * sy, k = y * size + x;
        h[k] += w.a * s; gx[k] += w.a * w.i * c; gz[k] += w.a * w.j * c;
      }
    }
  }
  return { h, gx, gz };
}
const rms = (a: Float32Array) => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); };

/** 빛알 — 수면 한 칸에서 떨어진 빛이 기울기만큼 옆으로 가 닿는 자리. 초점 깊이 focus 는 그물이 가장 또렷한 값(그림 폭의 비율) */
function photons(gx: Float32Array, gz: Float32Array, size: number, focus: number): Float32Array {
  const out = new Float32Array(size * size), sub = 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const x1 = (x + 1) % size, y1 = (y + 1) % size;
    const a = y * size + x, b = y * size + x1, c = y1 * size + x, d = y1 * size + x1;
    for (let sy = 0; sy < sub; sy++) for (let sx = 0; sx < sub; sx++) {
      const u = (sx + 0.5) / sub, v = (sy + 0.5) / sub, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v;
      const px = x + u - (gx[a] * w0 + gx[b] * w1 + gx[c] * w2 + gx[d] * w3) * focus * size;
      const pz = y + v - (gz[a] * w0 + gz[b] * w1 + gz[c] * w2 + gz[d] * w3) * focus * size;
      const ix = Math.floor(px - 0.5), iz = Math.floor(pz - 0.5), fx = px - 0.5 - ix, fz = pz - 0.5 - iz;
      const m = size - 1, X0 = ix & m, X1 = (ix + 1) & m, Z0 = (iz & m) * size, Z1 = ((iz + 1) & m) * size;
      out[Z0 + X0] += (1 - fx) * (1 - fz); out[Z0 + X1] += fx * (1 - fz); out[Z1 + X0] += (1 - fx) * fz; out[Z1 + X1] += fx * fz;
    }
  }
  for (let k = 0; k < out.length; k++) out[k] /= sub * sub; // 평균 1
  return out;
}

export type WavePixels = { size: number; wave: Uint8Array; caustic: Uint8Array };
let cache: WavePixels | null = null;
export function wavePixels(): WavePixels {
  if (cache) return cache;
  const size = WAVE_SIZE, n = size * size, wave = new Uint8Array(n * 4), caustic = new Uint8Array(n * 4);
  // ① 수면 — 너울에서 잔물결까지 넓은 띠
  const s = field(waveSet(11, 70, 2, 26, 1.75), size), gr = 1 / (rms(s.gx) * 3.2), gz = 1 / (rms(s.gz) * 3.2), hr = 1 / (rms(s.h) * 3);
  // 거품 — 높이가 다른 방울 무늬: 둥근 빈 칸이 뚫린 그물(물가에서 빠지는 거품이 이렇다)
  const cells: number[] = [], G = 22;
  for (let i = 0; i < G * G; i++) cells.push((i % G + rnd(i * 2.3 + 5)) / G, (Math.floor(i / G) + rnd(i * 4.1 + 9)) / G);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x, o = k * 4, u = x / size, v = y / size, cx = Math.floor(u * G), cy = Math.floor(v * G);
    let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = (((cy + j + G) % G) * G + (cx + i + G) % G) * 2;
      let dx = Math.abs(cells[c] - u), dy = Math.abs(cells[c + 1] - v); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy;
      const d = Math.hypot(dx, dy) * G; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const lace = Math.max(0, 1 - (d2 - d1) * 2.6);
    wave[o] = Math.max(0, Math.min(255, (s.gx[k] * gr * 0.5 + 0.5) * 255)); wave[o + 1] = Math.max(0, Math.min(255, (s.gz[k] * gz * 0.5 + 0.5) * 255));
    wave[o + 2] = Math.max(0, Math.min(255, (s.h[k] * hr * 0.5 + 0.5) * 255)); wave[o + 3] = lace * 255;
  }
  // ② 바닥 — 빛을 모으는 건 중간 크기 파도다(너울은 너무 완만하고 잔물결은 흩뜨리기만 한다). 물에서 파란빛이 조금 더 꺾인다
  const c = field(waveSet(29, 46, 3, 11, 2.1), size), focus = 0.030 / rms(c.gx);
  for (let ch = 0; ch < 3; ch++) {
    const light = photons(c.gx, c.gz, size, focus * [0.955, 1, 1.05][ch]);
    // 평균(1)은 고른 빛이라 빼고 모인 몫만 — 밝은 줄은 1 근처, 어두운 칸은 0
    for (let k = 0; k < n; k++) caustic[k * 4 + ch] = Math.max(0, Math.min(1, (light[k] - 0.62) / 2.9)) ** 0.8 * 255;
  }
  for (let k = 0; k < n; k++) caustic[k * 4 + 3] = 255;
  return (cache = { size, wave, caustic });
}
/** CPU 에서 그림 읽기(0~1, 두 줄 섞기 · 이어 붙기) — 시험 · 밝기 재기용 */
export function readTile(px: Uint8Array, size: number, u: number, v: number, ch: number): number {
  const x = (u - Math.floor(u)) * size - 0.5, y = (v - Math.floor(v)) * size - 0.5, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, m = size - 1;
  const at = (a: number, b: number) => px[((b & m) * size + (a & m)) * 4 + ch] / 255;
  return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
}
