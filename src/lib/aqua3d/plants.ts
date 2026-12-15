/** 물풀(2026-12-16) — 꾸미기 물풀 아홉 종을 새로 지었다. 예전 모델은 검은 종이를 오린 것 같았다(잎이 두꺼운 판 · 잎맥 없음 · 빛이 안 비침 · 통째로 까딱임).
 *  기준은 가게 카드 그림(public/aqua/decor/<key>.webp) — 다시마의 넓은 가죽 띠, 미역의 갈라진 잎, 파래의 비치는 주름, 나사말의 가는 잎, 자바 펀 · 아누비아스의 잎맥, 로탈라의 붉은 끝, 빛나는 켈프, 수련.
 *  한 그루 = 형상 하나 · 재질 하나(그리기 한 번). 형상 · 재질은 종마다 한 번 지어 나눠 쓴다(glbShared — 수조가 닫혀도 남고, 셋부터 한 묶음으로 그린다).
 *  - 휨: 물살(ocean.ts)이 밀고 지나가는 물고기가 헤친다. 길이를 지키며 휘어(옆으로 간 만큼 내려온다) 고무줄처럼 늘어나지 않는다.
 *  - 빛: 얇은 잎은 뒤에서 오는 빛이 비친다(aPlant.w). 잎맥 · 주름 얼룩은 조각 셰이더가 잎 좌표로 그린다(그림 파일 없음).
 *  셰이더 원문은 ASCII 만. 같은 key = 같은 모습(난수 없음). */
import * as T from "three";
import { FLEX, OCEAN_VERTEX, bindOcean } from "./ocean.ts";
import { SUN_DIR, WATER_LIGHT } from "./waterlight.ts";

export const PLANT_KEYS = ["dasima", "sea_mustard", "sea_lettuce", "vallisneria", "java_fern", "anubias", "red_rotala", "glow_kelp", "water_lily"] as const;
export type PlantKey = (typeof PLANT_KEYS)[number];
export const isPlant = (key: string): key is PlantKey => (PLANT_KEYS as readonly string[]).includes(key);

type V3 = [number, number, number];
/** 잎 무늬 — 0 나란히맥(풀) · 1 깃꼴맥(넓은 잎) · 2 주름진 바닷말 · 3 돌 · 줄기(무늬 없음) · 4 꽃잎 */
type Pattern = 0 | 1 | 2 | 3 | 4;
const rnd = (i: number, k = 0) => (((Math.imul(i * 7919 + k * 104729 + 17, 2654435761) >>> 0) % 10007) / 10007);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (h: number): V3 => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

class Build {
  p: number[] = []; c: number[] = []; s: number[] = []; b: number[] = []; index: number[] = []; blades = 0;
  vert(p: V3, c: V3, across: number, along: number, pattern: Pattern, thin: number, phase: number, flutter: number) {
    this.p.push(...p); this.c.push(...c); this.s.push(across, along, pattern, thin); this.b.push(phase, flutter); return this.p.length / 3 - 1;
  }
  /** 잎 한 장 — at 에서 az 쪽으로 lean 만큼 기울어 솟아 arch 만큼 휘어진다 */
  blade(o: { at: V3; az: number; lean: number; arch: number; len: number; width: (v: number) => number; color: (v: number, s: number) => V3; pattern: Pattern; thin: number; rows?: number; cols?: number; twist?: number; cup?: number; ruffle?: number; waves?: number; notch?: number; flutter?: number; roll?: number }) {
    const rows = o.rows ?? 14, cols = o.cols ?? 4, id = this.blades++, phase = rnd(id, 3) * 6.283, fx = Math.cos(o.az), fz = Math.sin(o.az), start = this.p.length / 3;
    let x = o.at[0], y = o.at[1], z = o.at[2]; const ang = o.lean, step = o.len / rows;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows; if (j) { const a = ang + (o.arch * (v - 0.5 / rows)); x += Math.sin(a) * fx * step; y += Math.cos(a) * step; z += Math.sin(a) * fz * step; }
      const a = ang + o.arch * v, tw = (o.roll ?? 0) + (o.twist ?? 0) * v + 0.25 * Math.sin(v * 5 + phase) * (o.twist ? 1 : 0.3), ct = Math.cos(tw), st = Math.sin(tw);
      // 잎의 세 축 — 길이(t) · 폭(sx) · 두께(n)
      const n: V3 = [Math.cos(a) * fx, -Math.sin(a), Math.cos(a) * fz], sd: V3 = [-fz, 0, fx];
      const S: V3 = [sd[0] * ct + n[0] * st, n[1] * st, sd[2] * ct + n[2] * st], Nn: V3 = [n[0] * ct - sd[0] * st, n[1] * ct, n[2] * ct - sd[2] * st];
      const w0 = o.width(v);
      for (let i = 0; i <= cols; i++) {
        const s = (i / cols) * 2 - 1, e = Math.abs(s), k = v * (o.waves ?? 0) * 6.283 + (s > 0 ? 1.9 : 0) + phase;
        const w = w0 * (1 - (o.notch ?? 0) * e * (0.5 + 0.5 * Math.sin(k * 0.5 + (s > 0 ? 1 : 2.6)))), off = (o.cup ?? 0) * w0 * e * e + (o.ruffle ?? 0) * w0 * e * e * Math.sin(k) * Math.min(1, v * 5);
        this.vert([x + S[0] * s * w + Nn[0] * off, y + S[1] * s * w + Nn[1] * off, z + S[2] * s * w + Nn[2] * off], o.color(v, s), s, v, o.pattern, o.thin, phase, (o.flutter ?? 0.02) * o.len * v * (0.4 + 0.6 * e));
        if (j && i) { const q = start + j * (cols + 1) + i; this.index.push(q - cols - 2, q - cols - 1, q - 1, q - cols - 1, q, q - 1); }
      }
    }
    return [x, y, z] as V3;
  }
  /** 줄기 — 점들을 잇는 관 */
  tube(points: V3[], radius: (v: number) => number, color: (v: number) => V3, sides = 5, phase = 0, flutter = 0) {
    const start = this.p.length / 3, n = points.length;
    for (let j = 0; j < n; j++) {
      const a = points[Math.max(0, j - 1)], b = points[Math.min(n - 1, j + 1)], t = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const s = new T.Vector3(0, 0, 1).cross(t); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); const u = new T.Vector3().crossVectors(t, s), v = j / (n - 1), r = radius(v);
      for (let i = 0; i <= sides; i++) { const g = (i / sides) * 6.2832, c = Math.cos(g) * r, d = Math.sin(g) * r;
        this.vert([points[j][0] + s.x * c + u.x * d, points[j][1] + s.y * c + u.y * d, points[j][2] + s.z * c + u.z * d], color(v), 0, v, 3, 0.12, phase, flutter * v);
        if (j && i) { const q = start + j * (sides + 1) + i; this.index.push(q - sides - 2, q - 1, q - sides - 1, q - sides - 1, q - 1, q); } }
    }
  }
  /** 둥근 덩이 — 뿌리 돌 · 공기주머니 */
  blob(at: V3, r: V3, color: (up: number, i: number) => V3, rough = 0, pattern: Pattern = 3, thin = 0, seg = 10) {
    const start = this.p.length / 3, rows = Math.max(4, Math.round(seg * 0.6)); let k = 0;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const a = (j / rows) * Math.PI, g = (i / seg) * 6.2832, nx = Math.sin(a) * Math.cos(g), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(g);
      const q = 1 + rough * (Math.sin(nx * 7 + at[0] * 9) * Math.cos(nz * 6 + 1) + 0.6 * Math.sin(ny * 9 + nx * 5));
      this.vert([at[0] + nx * r[0] * q, at[1] + ny * r[1] * q, at[2] + nz * r[2] * q], color(ny, k++), 0, 0.5 + ny * 0.5, pattern, thin, 0, 0);
      if (j && i) { const c = start + j * (seg + 1) + i; this.index.push(c - seg - 2, c - seg - 1, c - 1, c - seg - 1, c, c - 1); }
    }
  }
  done(stiff = 1): T.BufferGeometry {
    const g = new T.BufferGeometry(), n = this.p.length / 3;
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute("aPlant", new T.Float32BufferAttribute(this.s, 4)); g.setAttribute("aBlade", new T.Float32BufferAttribute(this.b, 2)); g.setIndex(this.index); g.computeVertexNormals();
    let H = 0, R = 0.01; for (let i = 0; i < n; i++) { H = Math.max(H, this.p[i * 3 + 1]); R = Math.max(R, Math.hypot(this.p[i * 3], this.p[i * 3 + 2])); }
    // 잎 끝이 한 점으로 모이면 법선이 0 이 되어 흰 점으로 터진다 — 위를 보게
    const nor = g.attributes.normal as T.BufferAttribute, col = g.attributes.color as T.BufferAttribute;
    for (let i = 0; i < n; i++) {
      if (!(Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) > 0.5)) nor.setXYZ(i, 0, 1, 0);
      // 다발 속은 어둡다 — 밑동 · 가운데일수록 다른 잎이 빛을 가린다
      const up = Math.min(1, this.p[i * 3 + 1] / (H * 0.6)), out = Math.min(1, Math.hypot(this.p[i * 3], this.p[i * 3 + 2]) / (R * 0.62)), ao = 0.3 + 0.7 * Math.min(1, 0.55 * up + 0.6 * out * up + 0.12 * out);
      col.setXYZ(i, col.getX(i) * ao, col.getY(i) * ao, col.getZ(i) * ao);
    }
    // x = 휘는 높이(그루 높이 × 몫) · y = 뿌리 0 ~ 끝 1. 돌(높이 0.16 안쪽)은 안 휜다
    const sway = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const u = Math.max(0, (this.p[i * 3 + 1] - 0.12) / (H - 0.12)); sway[i * 2] = H * u * stiff; sway[i * 2 + 1] = u; }
    g.setAttribute("aSway", new T.BufferAttribute(sway, 2)); g.computeBoundingBox(); g.computeBoundingSphere();
    // 화면 밖 빼기 — 다 휘었을 때까지 넓힌다(끝이 높이의 0.7 배까지 옆으로 · 물고기가 미는 몫)
    g.boundingSphere!.radius += H * 0.72 * stiff + 0.4; g.userData.plantHeight = H;
    return g;
  }
}

const ROCK: V3 = hex(0x6f6c66), ROCK2: V3 = hex(0x3f3d3a), ROOT: V3 = hex(0x4a3420);
function base(B: Build, r: number, root: V3 = ROOT) {
  B.blob([0, 0.05, 0], [r, r * 0.46, r * 0.82], (up, i) => mix3(ROCK2, ROCK, Math.max(0, up) * 0.7 + 0.3 * rnd(i, 9)), 0.1, 3, 0, 12);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * (0.75 + 0.3 * rnd(i, 1)); B.tube([[Math.cos(a) * r * 0.2, r * 0.6, Math.sin(a) * r * 0.2], [Math.cos(a) * q * 0.7, r * 0.45, Math.sin(a) * q * 0.6], [Math.cos(a) * q, r * 0.1, Math.sin(a) * q * 0.85]], (v) => 0.022 * (1 - v * 0.6), () => root, 4); }
}

const MAKE: Record<PlantKey, () => T.BufferGeometry> = {
  // 다시마 — 넓고 두툼한 가죽 띠. 가운데 세로로 우묵한 골, 가장자리만 크게 물결친다
  dasima() {
    const B = new Build(), lo = hex(0x4a2c0c), mid = hex(0x7d5216), edge = hex(0xb9862c); base(B, 0.26);
    const L = [3.3, 2.7, 2.9, 2.2, 1.8, 2.45];
    L.forEach((len, i) => { const a = i * 2.4 + 0.5, r = 0.05; B.tube([[0, 0.1, 0], [Math.cos(a) * r, 0.22, Math.sin(a) * r], [Math.cos(a) * r * 2, 0.36, Math.sin(a) * r * 2]], () => 0.03, () => lo, 5);
      B.blade({ at: [Math.cos(a) * r * 2, 0.34, Math.sin(a) * r * 2], az: a, lean: 0.05 + 0.1 * rnd(i), arch: 0.28 + 0.3 * rnd(i, 2), len, rows: 34, cols: 8, width: (v) => 0.03 + 0.36 * Math.sin(Math.PI * Math.min(1, v * 0.99)) ** 0.55 * (1 - 0.18 * v) * Math.min(1, v * 4.5), twist: 0.7 * (i % 2 ? 1 : -1), roll: 1.3 + i, cup: 0.16, ruffle: 0.17, waves: len * 1.5, color: (v, s) => mix3(mix3(lo, mid, Math.min(1, v * 1.6)), edge, Math.abs(s) ** 2.2 * 0.75 + v * 0.18), pattern: 2, thin: 0.42, flutter: 0.022 }); });
    return B.done(1);
  },
  // 미역 — 가운데 굵은 줄기 양옆으로 갈라진 잎
  sea_mustard() {
    const B = new Build(), lo = hex(0x50320d), mid = hex(0x8a5d1a), edge = hex(0xc4913a); base(B, 0.24);
    for (let i = 0; i < 4; i++) { const a = i * 2.4 + 0.2, len = [2.8, 2.3, 2.0, 1.65][i];
      B.blade({ at: [Math.cos(a) * 0.05, 0.14, Math.sin(a) * 0.05], az: a, lean: 0.06 + 0.1 * i, arch: 0.35 + 0.1 * i, len, rows: 18, cols: 2, width: (v) => 0.05 * (1 - v * 0.6), roll: 1.4 + i, color: (v) => mix3(lo, edge, 0.35 + v * 0.3), pattern: 3, thin: 0.2, flutter: 0.01 });
      for (let j = 0; j < 11; j++) { const v = 0.16 + j * 0.078, s = j % 2 ? 1 : -1, h = 0.14 + len * v * 0.95, out = Math.sin(0.06 + 0.1 * i + (0.35 + 0.1 * i) * v * 0.5) * len * v, az = a + 1.57 + s * 1.57 + 0.5 * (rnd(i * 20 + j) - 0.5) + 0.35;
        B.blade({ at: [Math.cos(a) * (0.05 + out), h, Math.sin(a) * (0.05 + out)], az, lean: 0.75 + 0.2 * rnd(j, i), arch: -0.35 + 0.5 * rnd(j, 4), len: (0.82 - 0.42 * v) * (0.8 + 0.4 * rnd(j, 7)), rows: 12, cols: 6, width: (q) => 0.012 + 0.17 * Math.sin(Math.PI * Math.min(1, q * 0.86 + 0.14)) ** 0.7 * (1.1 - 0.4 * v), notch: 0.5, ruffle: 0.3, waves: 2.4, roll: 0.5 * s, color: (q, e) => mix3(mid, edge, Math.abs(e) * 0.5 + q * 0.4), pattern: 2, thin: 0.5, flutter: 0.05 }); } }
    return B.done(1);
  },
  // 파래 — 얇고 비치는 주름 잎이 수북하다
  sea_lettuce() {
    const B = new Build(), lo = hex(0x2c4a12), mid = hex(0x55762a), edge = hex(0x8fa84e); base(B, 0.3);
    for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.17 * Math.sqrt(rnd(i, 5)), len = 0.75 + 0.6 * rnd(i, 6) * (1 - r);
      B.blade({ at: [Math.cos(a) * r, 0.13, Math.sin(a) * r], az: a, lean: 0.12 + 1.1 * r + 0.45 * rnd(i), arch: 0.35 + 0.5 * rnd(i, 2), len, rows: 16, cols: 8, width: (v) => 0.05 + 0.27 * Math.sin(Math.PI * Math.min(1, v * 0.72 + 0.1)) * (0.8 + 0.4 * rnd(i, 8)), notch: 0.22, ruffle: 0.36, waves: 2.6, roll: rnd(i, 11) * 3, cup: 0.2, color: (v, s) => mix3(mix3(lo, mid, Math.min(1, v * 1.7)), edge, Math.abs(s) ** 2 * 0.5 + v * 0.35), pattern: 2, thin: 0.36, flutter: 0.05 }); }
    return B.done(0.8);
  },
  // 나사말 — 가늘고 긴 잎 다발
  vallisneria() {
    const B = new Build(), lo = hex(0x254a16), mid = hex(0x40752a), tip = hex(0x86ad4c); B.blob([0, 0.05, 0], [0.15, 0.09, 0.13], (up, i) => mix3(ROOT, hex(0x7a5c36), rnd(i)), 0.14);
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 0.11 * Math.sqrt(rnd(i, 5));
      B.blade({ at: [Math.cos(a) * r, 0.07, Math.sin(a) * r], az: a, lean: 0.05 + 0.2 * rnd(i), arch: 0.3 + 0.75 * rnd(i, 2) ** 1.6, len: 1.25 + 1.25 * rnd(i, 6), rows: 14, cols: 2, width: (v) => 0.034 * (1 - v ** 3 * 0.85), cup: 0.35, twist: 1.4 * (rnd(i, 8) - 0.5), roll: 1.5 * rnd(i, 9), color: (v, s) => mix3(mix3(lo, mid, Math.min(1, v * 2)), tip, v * 0.55 + (s === 0 ? 0.12 : 0)), pattern: 0, thin: 0.45, flutter: 0.03 }); }
    return B.done(1);
  },
  // 자바 펀 — 검은 뿌리줄기에서 창끝 잎이 아치로
  java_fern() {
    const B = new Build(), lo = hex(0x1a3d14), mid = hex(0x2f5e22), tip = hex(0x638a3a); B.tube([[-0.28, 0.07, 0.03], [-0.1, 0.1, -0.03], [0.12, 0.09, 0.03], [0.3, 0.06, -0.02]], () => 0.05, () => hex(0x35260f), 6);
    for (let i = 0; i < 22; i++) { const a = i * 2.9; B.tube([[rnd(i) * 0.5 - 0.25, 0.07, 0], [rnd(i) * 0.6 - 0.3 + Math.cos(a) * 0.08, 0.04, Math.sin(a) * 0.12], [rnd(i) * 0.6 - 0.3 + Math.cos(a) * 0.14, 0.01, Math.sin(a) * 0.22]], () => 0.009, () => hex(0x2c1e10), 3); }
    for (let i = 0; i < 17; i++) { const a = i * 2.4 + 0.4, x = -0.24 + 0.48 * rnd(i, 5);
      B.blade({ at: [x, 0.09, 0.03 * Math.sin(a)], az: a, lean: 0.12 + 0.42 * rnd(i), arch: 0.5 + 0.85 * rnd(i, 2), len: 0.75 + 0.85 * rnd(i, 6), rows: 13, cols: 4, width: (v) => 0.016 + 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, v * 1.12 - 0.13))) ** 0.85, cup: 0.24, ruffle: 0.16, waves: 2.2, color: (v, s) => mix3(mix3(lo, mid, v * 0.9), tip, Math.abs(s) * 0.22 + v * 0.22), pattern: 1, thin: 0.3, flutter: 0.018 }); }
    return B.done(0.7);
  },
  // 아누비아스 — 잎자루 끝의 넓고 윤나는 잎
  anubias() {
    const B = new Build(), lo = hex(0x11401a), mid = hex(0x276b29), tip = hex(0x5fa044); B.blob([0, 0.07, 0], [0.2, 0.1, 0.16], (up, i) => mix3(ROOT, hex(0x7d6236), rnd(i)), 0.16);
    for (let i = 0; i < 22; i++) { const a = i * 2.4, R = 0.1 + 0.4 * rnd(i, 5), h = 0.32 + 0.95 * rnd(i, 6) * (1.15 - R), top: V3 = [Math.cos(a) * R, h, Math.sin(a) * R];
      B.tube([[Math.cos(a) * 0.05, 0.1, Math.sin(a) * 0.05], [Math.cos(a) * R * 0.45, h * 0.55, Math.sin(a) * R * 0.45], top], (v) => 0.02 - 0.007 * v, () => hex(0x3f6a24), 5);
      B.blade({ at: top, az: a, lean: 0.35 + 0.7 * rnd(i), arch: 1.0, len: 0.52 + 0.2 * rnd(i, 8), rows: 12, cols: 6, width: (v) => 0.2 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) ** 0.75 * (1.12 - 0.5 * v), cup: 0.22, ruffle: 0.07, waves: 1.4, color: (v, s) => mix3(mix3(lo, mid, 0.35 + v * 0.5), tip, Math.abs(s) ** 3 * 0.35), pattern: 1, thin: 0.42, flutter: 0.012 }); }
    return B.done(0.5);
  },
  // 레드 로탈라 — 마주나는 작은 잎, 위로 갈수록 붉다
  red_rotala() {
    const green = hex(0x5d7530), red = hex(0xa3343a), pink = hex(0xd8707c), B = new Build();
    for (let i = 0; i < 19; i++) { const a = i * 2.4, r = 0.34 * Math.sqrt((i + 0.5) / 19), H = 1.55 * (1 - r * 0.85) * (0.82 + 0.3 * rnd(i, 6)), lx = Math.cos(a) * r * 0.45, lz = Math.sin(a) * r * 0.45, at = (v: number): V3 => [Math.cos(a) * r + lx * v * v, H * v, Math.sin(a) * r + lz * v * v];
      B.tube([at(0), at(0.35), at(0.7), at(1)], () => 0.012, (v) => mix3(hex(0x6d5a26), red, v), 4);
      const K = Math.round(H / 0.105);
      for (let j = 1; j <= K; j++) { const v = j / K, q = at(v), c = mix3(mix3(green, red, Math.min(1, v * 1.7)), pink, Math.max(0, v - 0.6) * 1.8), big = 0.2 * (1 - 0.45 * v) * (j === K ? 0.6 : 1);
        for (const s of [0, 1]) B.blade({ at: q, az: j * 1.57 + s * Math.PI + a, lean: 0.95 - 0.6 * v ** 3, arch: 0.4, len: big, rows: 3, cols: 2, width: (t) => 0.038 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15)), cup: 0.3, color: (t) => mix3(c, pink, t * 0.25 * v), pattern: 0, thin: 0.45, flutter: 0.02 }); } }
    return B.done(0.75);
  },
  // 발광 켈프 — 물결치는 긴 잎과 공기주머니, 끝으로 갈수록 청록에서 보라로 빛난다
  glow_kelp() {
    const B = new Build(), lo = hex(0x15306b), mid = hex(0x1a9fc4), tip = hex(0x8f5be8); base(B, 0.28, hex(0x2a2350));
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + 0.3, len = [3.4, 2.7, 2.95, 2.1, 2.4, 1.6, 1.9][i], r = 0.1;
      B.blade({ at: [Math.cos(a) * r, 0.13, Math.sin(a) * r], az: a, lean: 0.06 + 0.1 * rnd(i), arch: 0.35 + 0.3 * rnd(i, 2), len, rows: 24, cols: 4, width: (v) => 0.03 + 0.13 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.06)) ** 0.8, twist: 3.4 * (i % 2 ? 1 : -1), ruffle: 0.28, waves: len * 1.6, color: (v, s) => mix3(mix3(lo, mid, Math.min(1, v * 1.9)), tip, Math.max(0, v - 0.45) * 1.6 + Math.abs(s) * 0.12), pattern: 2, thin: 1.22, flutter: 0.03 });
      for (let j = 0; j < 4; j++) { const v = 0.2 + j * 0.16, h = 0.13 + len * v * 0.97, o = r + len * v * (0.08 + 0.12 * v); B.blob([Math.cos(a) * o + 0.09 * Math.cos(a + 1.6 + j), h, Math.sin(a) * o + 0.09 * Math.sin(a + 1.6 + j)], [0.045, 0.062, 0.045], () => mix3(mid, tip, v + 0.2), 0, 3, 1.7, 7); } }
    return B.done(1);
  },
  // 수련 — 잎자루 끝의 둥근 잎과 분홍 꽃
  water_lily() {
    const B = new Build(), pad = hex(0x2f6427), rim = hex(0x7aa53e), stem = hex(0x7b6a30); B.blob([0, 0.09, 0], [0.17, 0.15, 0.15], (up, i) => mix3(ROOT, hex(0x8a6a44), rnd(i)), 0.12);
    const stalk = (top: V3, phase: number) => B.tube([[0, 0.16, 0], [top[0] * 0.22, top[1] * 0.45, top[2] * 0.22], [top[0] * 0.7, top[1] * 0.82, top[2] * 0.7], top], (v) => 0.024 - 0.006 * v, (v) => mix3(stem, rim, v * 0.5), 5, phase);
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + 0.9, R = 0.42 + 0.24 * rnd(i, 5), h = 0.75 + 0.5 * rnd(i, 6), r = 0.27 + 0.09 * rnd(i, 7), c: V3 = [Math.cos(a) * R, h, Math.sin(a) * R]; stalk(c, i);
      // 둥근 잎 — 한쪽이 트인 원판, 가장자리가 조금 들린다
      const start = B.p.length / 3, seg = 22; B.vert(c, mix3(pad, rim, 0.5), 0, 0, 1, 0.5, i, 0.01);
      for (let k = 0; k <= seg; k++) for (let q = 1; q <= 3; q++) { const g = a + 0.16 + (k / seg) * (6.2832 - 0.32), t = q / 3, w = 0.012 * Math.sin(k * 1.9) * t; B.vert([c[0] + Math.cos(g) * r * t, c[1] + 0.035 * t * t + w, c[2] + Math.sin(g) * r * t], mix3(pad, rim, t ** 4 * 0.8), Math.sin(k * 1.3) * 0.5, t, 1, 0.55, i, 0.012 * t);
        const n = start + 1 + k * 3 + (q - 1); if (k) { if (q === 1) B.index.push(start, n, n - 3); else B.index.push(n - 1, n, n - 4, n, n - 3, n - 4); } } }
    const top: V3 = [0.04, 1.5, 0.02]; stalk(top, 9); const deep = hex(0xe0608d), pale = hex(0xfbd2de);
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 9 - ring; i++) { const a = (i / (9 - ring)) * 6.2832 + ring * 0.35; B.blade({ at: top, az: a, lean: 1.15 - ring * 0.36, arch: -0.5, len: 0.34 - ring * 0.045, rows: 6, cols: 2, width: (v) => 0.066 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.13)), cup: 0.35, color: (v) => mix3(pale, deep, 0.25 + v * 0.6), pattern: 4, thin: 0.8, flutter: 0.01 }); }
    B.blob([top[0], top[1] + 0.06, top[2]], [0.055, 0.05, 0.055], () => hex(0xf3b21e), 0.1, 3, 0.3, 8);
    return B.done(0.6);
  },
};

const VERT = `#include <common>
attribute vec4 aPlant;attribute vec2 aBlade;attribute vec2 aSway;varying vec4 vPlant;varying float vPlantUp;uniform float aquaTime;uniform float aquaTop;
${OCEAN_VERTEX}`;
/** 휨 — 물살의 기움을 월드에서 읽어 그루 좌표로 돌려 넣는다(꾸미기에서 돌려 놓은 그루도 물살 쪽으로 눕는다). 길이를 지키게 옆으로 간 만큼 내려온다. 물 밖(해변)의 잎은 물살을 안 타고, 유리에 붙은 물풀은 유리에 눌린다(수조 크기는 물 칸의 상자) */
const BEND = `#include <begin_vertex>
{
  mat4 aqM=modelMatrix;
  #ifdef USE_INSTANCING
  aqM=modelMatrix*instanceMatrix;
  #endif
  vec3 aqO=(aqM*vec4(0.,0.,0.,1.)).xyz;vec3 aqP=(aqM*vec4(transformed,1.)).xyz;float aqS=max(length(aqM[0].xyz),1e-4);
  float aqPh=dot(aqO.xz,vec2(1.9,1.3));float aqU=aSway.y;
  vec2 calm=vec2(sin(aquaTime*.8+aqPh-aqU*1.1),.55*sin(aquaTime*.57+aqPh*1.3+2.-aqU*.9))*.14;
  vec3 f=aquaTilt(vec3(aqO.x,aqP.y,aqO.z));
  float wet=mix(1.,smoothstep(.35,-.25,aqP.y-aquaTop),aquaOcean);
  vec2 tilt=mix(calm,f.xy+calm*.25,aquaOcean)*mix(.12,1.,wet);f.z*=wet;
  float h=aSway.x*aqS;
  vec3 d=vec3(tilt.x,0.,tilt.y)*aqU*h*${FLEX.toFixed(2)};
  float fl=aBlade.y*aqS*(.55+1.6*f.z*aquaOcean);
  d.x+=fl*sin(aquaTime*1.7+aBlade.x+aPlant.y*4.);d.z+=fl*cos(aquaTime*1.35+aBlade.x*1.7+aPlant.y*3.4);
  d+=aquaPart(aqP+d,aqU)*aquaOcean;
  float l=length(d.xz),m=min(l,h*.86);if(l>1e-5){d.xz*=m/l;d.y-=h>1e-4?h-sqrt(max(h*h-m*m,0.)):0.;}

  if(aquaOcean>.5){vec2 lo=aquaFlowMin.xz+.06,hi=aquaFlowMin.xz+1./aquaFlowInv.xz-.06;d.xz+=clamp(aqP.xz+d.xz,min(lo,aqP.xz),max(hi,aqP.xz))-(aqP.xz+d.xz);}
  transformed+=(d*mat3(aqM))/(aqS*aqS);
  vPlant=aPlant;vPlantUp=aqU;
}`;
/** 잎맥 · 얼룩 — 잎 좌표(x 폭 -1~1 · y 길이 0~1)로 그린다. 멀어서 한 줄이 한 픽셀보다 좁아지면 스스로 사라진다(fwidth) */
const LEAF = `#include <color_fragment>
{
  float s=vPlant.x,v=vPlant.y,k=vPlant.z;float e=abs(s);
  if(k<.5){float q=s*9.;float fw=fwidth(q);diffuseColor.rgb*=1.-.2*(1.-smoothstep(.3,1.,fw))*(.5+.5*cos(q*6.283));diffuseColor.rgb*=1.+.25*smoothstep(.16,0.,e);}
  else if(k<1.5){float q=v*11.-e*2.6;float fw=fwidth(q);float ln=1.-smoothstep(.0,.14+fw,abs(fract(q)-.5));float seen=1.-smoothstep(.35,1.1,fw);diffuseColor.rgb*=1.+.34*ln*seen;diffuseColor.rgb*=1.-.16*seen*sin(fract(q)*3.1416);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.03,.05,.01),smoothstep(.1,.02,e)*.75);}
  else if(k<2.5){float n=sin(s*7.+v*23.)*sin(v*41.-s*9.)+.6*sin(v*83.+s*17.);diffuseColor.rgb*=1.+.11*n;diffuseColor.rgb*=1.-.22*smoothstep(.24,.02,e)*(1.-v);}
  else if(k>3.5){diffuseColor.rgb*=1.-.1*(.5+.5*cos(s*24.));}
}`;
/** 잎에 비치는 빛 — 뒤쪽(수면의 해)에서 오는 빛이 얇은 잎을 지나온다. 위쪽 잎일수록 밝고, 깊은 물 · 탁한 물에선 준다 */
const GLOW = `#include <emissivemap_fragment>
{
  vec3 aqV=normalize(vViewPosition);vec3 aqL=normalize((viewMatrix*vec4(aquaPlantSun,0.)).xyz);
  float thru=pow(clamp(dot(aqV,-aqL),0.,1.),2.2);float back=clamp(-dot(normal,aqL),0.,1.);
  float lit=(.16+.62*back+.55*thru)*(.45+.55*vPlantUp)*aquaClarity;
  vec3 c=diffuseColor.rgb;totalEmissiveRadiance+=mix(c,c*c*2.4+c*.25,.35)*vPlant.w*lit*1.5;
  totalEmissiveRadiance+=c*max(0.,vPlant.w-1.)*(1.5+.9*sin(aquaTime*.7-vPlant.y*7.))*(.25+.75*smoothstep(.1,.95,abs(vPlant.x)+step(2.5,vPlant.z)));
}`;
const KEY = "aqua-plant-v1";
function plantMaterial(key: PlantKey): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: key === "anubias" ? 0.34 : key === "dasima" || key === "glow_kelp" ? 0.42 : 0.58, metalness: 0 });
  m.name = `plant-${key}`;
  m.onBeforeCompile = (shader) => {
    bindOcean(shader.uniforms as Record<string, T.IUniform>);
    shader.uniforms.aquaTime = WATER_LIGHT.aquaTime; shader.uniforms.aquaTop = WATER_LIGHT.aquaTop; shader.uniforms.aquaClarity = WATER_LIGHT.aquaClarity; shader.uniforms.aquaPlantSun = { value: SUN_DIR };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", VERT).replace("#include <begin_vertex>", BEND);
    // 조각 쪽 aquaTime · aquaClarity 는 물속 빛(waterLit)이 선언한다 — 안 단 곳(상점 미리보기)에선 여기서 선언해야 해 이름이 겹치지 않게 전처리로 가른다
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vPlant;varying float vPlantUp;uniform vec3 aquaPlantSun;\n/*aqua-plant-uniforms*/")
      .replace("#include <color_fragment>", LEAF).replace("#include <emissivemap_fragment>", GLOW);
    if (!m.userData.aquaLit) shader.fragmentShader = shader.fragmentShader.replace("/*aqua-plant-uniforms*/", "uniform float aquaTime;uniform float aquaClarity;");
  };
  m.customProgramCacheKey = () => `${KEY}|${m.userData.aquaLit ? 1 : 0}`;
  return m;
}

const shapes = new Map<PlantKey, T.BufferGeometry>(), skins = new Map<string, T.MeshStandardMaterial>();
/** 물풀 한 그루 — 형상 · 재질은 나눠 쓴다. preview 는 물속 빛을 안 다는 상점 미리보기(재질이 따로여야 한다 — 한 재질에 물속 빛이 한 번 달리면 안 떨어진다) */
export function makePlant(key: PlantKey, preview = false): T.Mesh {
  let g = shapes.get(key); if (!g) shapes.set(key, (g = MAKE[key]()));
  const id = `${key}${preview ? "|p" : ""}`; let m = skins.get(id); if (!m) skins.set(id, (m = plantMaterial(key)));
  const mesh = new T.Mesh(g, m); mesh.name = `plant-${key}`; mesh.userData.glbShared = true; mesh.userData.plant = true; return mesh;
}
/** 셰이더 원문(시험용) */
export const PLANT_GLSL = [VERT, BEND, LEAF, GLOW];
