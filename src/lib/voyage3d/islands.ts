/* 섬 — 땅은 voyage.placeHeight 그대로 올리고(배가 부딪히는 곳과 보이는 곳이 같다), 그 위에 곳마다 다른 것을 세운다. 낚시터 배경 그림의 알아볼 만한 것들이 기준이다. */
import * as T from "three";
import { PLACES, fbm, noise2, placeHeight, type Biome, type Place } from "../voyage.ts";
import { PIER_LEN, QUAY_Y, moleLine, moleSides, pierBoats, quayLine, squidBoats, type QuayLine } from "../quay.ts";
import { Cards, PLANTS, bamboo, broad, leaf, lumpy, rngOf, type Plant } from "./foliage.ts";
import { Kit, fade, hullDeck, hullGeo, hullHalf, solid, type HullSpec } from "./kit.ts";
import { lite, liteGrid, type Swap } from "./lite.ts";
import { ROPE, RUBBER, below, bulwark, deckY, floor, hullSide, skin, weather } from "./boatparts.ts";
import { prop } from "./props.ts";
import { dress, glassMat, groundMat as makeGround, leafMat, lit } from "./matter.ts";
import { loopRate } from "./sealoop.ts";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cape } from "./cape.ts";
import { cragWall, crystal, type Ledge } from "./crags.ts";

const C = (h: number) => new T.Color(h);
type Skin = { low: number; high: number; rock: number; dark: number; sand: number; top?: number; topAt?: number };
const SKIN: Record<Biome, Skin> = {
  home: { low: 0x6fae4e, high: 0x3f8040, rock: 0xa79c8c, dark: 0x6f675e, sand: 0xd9c79c }, river: { low: 0x8cc05a, high: 0x4f9447, rock: 0x9c968a, dark: 0x6b665e, sand: 0xdccb9f },
  willow: { low: 0x96bd5c, high: 0x5f9a48, rock: 0xa09a8c, dark: 0x6f6a60, sand: 0xcdbb8f }, wetland: { low: 0x9aa858, high: 0x6f9148, rock: 0x7c755f, dark: 0x5b5745, sand: 0x8f8560 },
  lake: { low: 0x5f9c55, high: 0x2f6a4b, rock: 0x8d958f, dark: 0x5c6766, sand: 0xc2b892 }, valley: { low: 0x5d9b4c, high: 0x2f6b3d, rock: 0x9a9a98, dark: 0x5f6264, sand: 0xb4ad9c },
  hall: { low: 0x79b95a, high: 0x3d8b48, rock: 0xaaa394, dark: 0x746e62, sand: 0xe4d6ac }, gorge: { low: 0x5b9450, high: 0x3b7147, rock: 0xa8a29a, dark: 0x66625e, sand: 0xc4b99c },
  harbor: { low: 0x77ad55, high: 0x3f7f43, rock: 0xa59a8a, dark: 0x6d655b, sand: 0xd6c69e }, reef: { low: 0x62a253, high: 0x34743f, rock: 0x6d6862, dark: 0x3e3c3b, sand: 0xe9dcae },
  cliff: { low: 0x5f9f4b, high: 0x2f733c, rock: 0x96826c, dark: 0x57493e, sand: 0xb5a88c }, temple: { low: 0x62964a, high: 0x356b3b, rock: 0x9c9080, dark: 0x5d544a, sand: 0xcdb995 },
  ice: { low: 0xf4fafe, high: 0xffffff, rock: 0xbfe3f2, dark: 0x6fb4d6, sand: 0xdff1f8 }, squid: { low: 0x6a9a52, high: 0x3b6f44, rock: 0x8f8b86, dark: 0x5a5856, sand: 0xc9bb98 },
  abyss: { low: 0x3a3f4b, high: 0x2a2f3b, rock: 0x343844, dark: 0x191c26, sand: 0x3f4450 }, basalt: { low: 0x7fb04b, high: 0x4c8a3c, rock: 0x3c3d42, dark: 0x1f2024, sand: 0x56534e },
  cape: { low: 0x86b85a, high: 0x5f9a4c, rock: 0xa39c8f, dark: 0x625c54, sand: 0xf1e7d2 },
};

/** 곳마다 다른 벽 색(crags 의 OWN 과 짝) — 문섬은 검은 현무암, 단양은 밝은 석회암, 화천은 푸른 기 도는 화강암 */
const WALL_OF: Record<string, Partial<Skin>> = { reef: { rock: 0x4a4b50, dark: 0x232428 }, sanriver: { rock: 0xd2c6ae, dark: 0x8d8271 }, hwacheon: { rock: 0x9aa3ad, dark: 0x565e69 } };

/** 나무 · 집 밑은 어둡다(그림자를 따로 그리지 않는 대신) — [x, z, 반지름, 세기] */
type Shade = [number, number, number, number];
/** 이보다 깊은 땅은 그물에서 뺀다(가장 큰 파도 골보다 아래) */
const DEEP = -4.5;
function ground(p: Place, mat: T.Material, fine: boolean, under: readonly Shade[], sink?: (a: number, r: number) => number): T.Mesh {
  const cell = 8, near = new Map<string, Shade[]>(); for (const u of under) for (let i = Math.floor((u[0] - u[2]) / cell); i <= Math.floor((u[0] + u[2]) / cell); i++) for (let k = Math.floor((u[1] - u[2]) / cell); k <= Math.floor((u[1] + u[2]) / cell); k++) { const key = `${i},${k}`, l = near.get(key); if (l) l.push(u); else near.set(key, [u]); }
  const rings = fine ? 60 : 40, seg = fine ? 128 : 84, R = p.r * 1.5, pos: number[] = [], col: number[] = [], idx: number[] = [], sk = SKIN[p.biome];
  const at = (x: number, z: number) => placeHeight(p, p.x + x, p.z + z), veg = p.biome === "ice" || p.biome === "abyss" ? C(0xffffff) : new T.Color(0.74, 0.46, 0.62), low = C(sk.low).multiply(veg), high = C(sk.high).multiply(veg), rock = C(sk.rock), dark = C(sk.dark), sand = C(sk.sand), c = new T.Color(), q = new T.Color();
  for (let i = 0; i <= rings; i++) for (let k = 0; k < seg; k++) {
    const r = R * (i / rings) ** 0.86 + 0.01, a = k / seg * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, h = Math.max(-7, at(x, z)); pos.push(x, sink ? h - sink(a, r) : h, z);
    const e = 1.4, sx = at(x + e, z) - at(x - e, z), sz = at(x, z + e) - at(x, z - e), slope = Math.hypot(sx, sz) / (2 * e), n = fbm((p.x + x) / 13, (p.z + z) / 13, p.seed + 40), t = Math.max(0, Math.min(1, h / Math.max(6, p.tall)));
    c.copy(low).lerp(high, Math.max(0, Math.min(1, n * 1.5 - 0.25 + t * 0.25)));
    /* 검은 섬은 풀밭 둔덕이 잘아서, 같은 기준이면 꼭대기가 검은 줄무늬가 된다 */ const steep = Math.max(0, Math.min(1, (slope - (p.biome === "cape" ? 0.95 : p.biome === "basalt" ? 0.62 + 0.75 * Math.max(0, Math.min(1, (t - 0.45) * 5)) : 0.62)) / 0.5)); q.copy(dark).lerp(rock, Math.max(0, Math.min(1, n * 1.5 - 0.2 + t * 0.35))); if (p.biome !== "ice") c.lerp(q, steep); else c.lerp(q, Math.min(1, steep * 0.9));
    if (p.biome === "gorge" && p.key === "hwacheon" && h > 9) c.lerp(C(0xf3f8fc), Math.min(1, (h - 9) / 7) * (1 - steep * 0.7));
    const bn = (n - 0.5) * 0.72 + (noise2((p.x + x) / 5.5, (p.z + z) / 5.5, p.seed + 91) - 0.5) * 0.42;
    const wild = p.biome === "cape";
    if (wild && h > 1.6) { // 핀보스 — 잿빛 도는 덤불 · 마른 풀 · 드러난 사암이 얼룩진다. 벼랑 밑은 너덜 줄기가 흘러내린다
      const f = fbm(x / 9, z / 9, p.seed + 77), g2 = noise2(x / 4.6, z / 4.6, p.seed + 78), a2 = noise2(Math.atan2(z, x) * 17, 3.3, p.seed + 79); c.lerp(q.copy(C(0x6f7f4a)).multiply(veg), Math.max(0, Math.min(1, (f - 0.4) * 3.4)) * 0.75); c.lerp(q.copy(C(0xb59a5c)).multiply(veg), Math.max(0, Math.min(1, (0.44 - f) * 4)) * 0.5); c.lerp(q.copy(dark).lerp(rock, 0.55), Math.max(0, Math.min(1, (g2 - 0.66) * 6 + Math.max(0, h - 11) * 0.09 * (a2 > 0.52 ? 1 : 0))) * 0.8);
    }
    const beach = Math.max(0, 1 - Math.abs(h + bn - (wild ? 0.95 : 0.52)) / (wild ? 1.75 : 1.15)) * (1 - steep); c.lerp(sand, Math.min(1, beach * 1.2)); if (h < 0.25) c.lerp(q.copy(sand).multiplyScalar(0.62), Math.min(1, (0.25 - h) * 0.9)); if (h < 1.1 && steep > 0.3) c.multiplyScalar(0.72);
    { let ao = 1; for (const [ux, uz, ur, uk] of near.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []) { const d = Math.hypot(x - ux, z - uz) / ur; if (d < 1) ao *= 1 - uk * (1 - d * d); } c.multiplyScalar(Math.max(0.34, ao)); }
    col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, d = (i + 1) * seg + k, e = (i + 1) * seg + (k + 1) % seg, y = (j: number) => pos[j * 3 + 1]; /* 물 밑 땅(2026-12-31) — 바다는 불투명해서 네 귀가 모두 4.5m 아래면 아무도 못 본다. 땅 삼각형의 3분의 1이었다 */ if (Math.max(y(a), y(b), y(d), y(e)) < DEEP) continue; /* 높이가 비슷한 두 점을 잇는 쪽으로 가른다 — 한쪽으로만 가르면 물가 비탈이 톱니로 보인다 */ if (Math.abs(y(a) - y(e)) < Math.abs(y(b) - y(d)) || (Math.abs(Math.abs(y(a) - y(e)) - Math.abs(y(b) - y(d))) < 0.02 && (i + k) % 2)) idx.push(a, b, e, a, e, d); else idx.push(a, b, d, b, e, d); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
}
/* ── 나무 · 바위 ─────────────────────────────── */
type Spread = { kind: string; n: number; min: number; max: number; lo: number; hi: number; tint?: number; slope?: number; in?: number; out?: number };
const PLANT: Partial<Record<Biome, readonly Spread[]>> = {
  home: [{ kind: "bush", n: 46, min: 1.6, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "pine", n: 34, min: 3.4, max: 40, lo: 0.9, hi: 1.5 }, { kind: "broad", n: 26, min: 3.4, max: 40, lo: 0.9, hi: 1.4 }, { kind: "rock", n: 16, min: -1, max: 0.8, lo: 0.8, hi: 2.2, tint: 0xa79c8c, slope: 9 }],
  river: [{ kind: "bush", n: 40, min: 1.4, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "willow", n: 16, min: 0.9, max: 4, lo: 0.9, hi: 1.5 }, { kind: "broad", n: 46, min: 2, max: 40, lo: 0.9, hi: 1.6 }, { kind: "reed", n: 40, min: -0.3, max: 1, lo: 0.8, hi: 1.3 }],
  willow: [{ kind: "bush", n: 46, min: 1.4, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "willow", n: 22, min: 0.9, max: 5, lo: 0.9, hi: 1.5 }, { kind: "broad", n: 44, min: 2.6, max: 40, lo: 1, hi: 1.7 }, { kind: "reed", n: 60, min: -0.4, max: 1, lo: 0.8, hi: 1.3 }],
  wetland: [{ kind: "reed", n: 230, min: -0.5, max: 2.2, lo: 0.9, hi: 1.7, slope: 9 }, { kind: "willow", n: 9, min: 1.4, max: 9, lo: 0.8, hi: 1.3 }],
  lake: [{ kind: "bush", n: 50, min: 1.4, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "fir", n: 120, min: 1.6, max: 60, lo: 0.9, hi: 1.8, slope: 1.3 }, { kind: "broad", n: 22, min: 1, max: 9, lo: 0.9, hi: 1.4 }],
  valley: [{ kind: "bush", n: 50, min: 1.6, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "fir", n: 80, min: 2, max: 60, lo: 0.9, hi: 1.7, slope: 1.3 }, { kind: "broad", n: 36, min: 1.5, max: 20, lo: 0.9, hi: 1.5 }, { kind: "rock", n: 46, min: -1.4, max: 2.5, lo: 0.8, hi: 3, tint: 0x9a9a98, slope: 9 }],
  hall: [{ kind: "bush", n: 36, min: 1.2, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "palm", n: 46, min: 1, max: 12, lo: 0.9, hi: 1.5 }, { kind: "broad", n: 24, min: 2, max: 12, lo: 0.9, hi: 1.4 }],
  gorge: [{ kind: "bush", n: 44, min: 1.6, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "fir", n: 90, min: 2, max: 60, lo: 0.9, hi: 1.7, slope: 1.2 }, { kind: "rock", n: 26, min: -1.2, max: 2, lo: 1, hi: 3, tint: 0xa8a29a, slope: 9 }],
  harbor: [{ kind: "bush", n: 46, min: 1.6, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "pine", n: 40, min: 4, max: 40, lo: 0.9, hi: 1.5, in: 0.5 }, { kind: "broad", n: 28, min: 4, max: 40, lo: 0.9, hi: 1.4, in: 0.5 }],
  reef: [{ kind: "column", n: 60, min: 0.6, max: 6, lo: 0.8, hi: 1.5, tint: 0x8a7f73, slope: 0.9 }, { kind: "bush", n: 60, min: 3, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "palm", n: 22, min: 1, max: 60, lo: 0.9, hi: 1.4, slope: 1 }, { kind: "broad", n: 44, min: 4, max: 60, lo: 0.8, hi: 1.3, slope: 1.1 }, { kind: "rock", n: 70, min: -2.5, max: 4, lo: 0.9, hi: 3.6, tint: 0x8a827a, slope: 99 }],
  cliff: [{ kind: "bush", n: 70, min: 6, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "pine", n: 90, min: 8, max: 99, lo: 0.9, hi: 1.6, slope: 1.4 }, { kind: "broad", n: 60, min: 6, max: 99, lo: 0.8, hi: 1.4, slope: 1.4 }, { kind: "rock", n: 60, min: -4, max: 2, lo: 1.2, hi: 4.5, tint: 0x8c7863, slope: 99 }],
  temple: [{ kind: "bush", n: 50, min: 3, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "pine", n: 70, min: 4, max: 60, lo: 0.9, hi: 1.6, slope: 1.5 }, { kind: "rock", n: 80, min: -3, max: 3, lo: 1.2, hi: 4, tint: 0x9c9080, slope: 99 }],
  ice: [{ kind: "floe", n: 70, min: -26, max: -1.5, lo: 1, hi: 4.5, slope: 99, out: 1.9 }, { kind: "berg", n: 16, min: -26, max: -3, lo: 2.4, hi: 7, slope: 99, out: 1.9 }],
  squid: [{ kind: "bush", n: 40, min: 1.6, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "pine", n: 46, min: 4, max: 40, lo: 0.9, hi: 1.5, in: 0.5 }],
  abyss: [{ kind: "rock", n: 60, min: -6, max: 3, lo: 1.4, hi: 5, tint: 0x3b4050, slope: 99 }],
  cape: [{ kind: "bush", n: 72, min: 3, max: 24, lo: 0.8, hi: 2.1, slope: 1.3, tint: 0x8d9a62 }],
  basalt: [{ kind: "bush", n: 60, min: 4, max: 99, lo: 0.7, hi: 1.7, slope: 1.2 }, { kind: "column", n: 230, min: -4, max: 7, lo: 1, hi: 2, tint: 0x8d8276, slope: 99 }, { kind: "broad", n: 70, min: 4, max: 60, lo: 0.8, hi: 1.4, slope: 1.2 }, { kind: "saguaro", n: 30, min: 3, max: 60, lo: 0.9, hi: 1.6, slope: 1.2 }],
};
function plants(p: Place, lib: Map<string, Plant[]>, mat: T.Material, leaves: T.Material, under: Shade[]): T.Object3D[] {
  const out: T.Object3D[] = [], M = new T.Matrix4(), q = new T.Quaternion(), tip = new T.Quaternion(), lean = new T.Euler(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), s = new T.Vector3(), col = new T.Color();
  for (const [j, d] of (PLANT[p.biome] ?? []).entries()) {
    const rnd = rngOf(p.seed * 977 + j * 131 + 5), list: T.Matrix4[] = [], tints: T.Color[] = [];
    for (let tries = 0; tries < d.n * 14 && list.length < d.n; tries++) {
      const r = p.r * (d.out ?? 1.12) * Math.sqrt(rnd()), a = rnd() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, h = placeHeight(p, p.x + x, p.z + z); if (h < d.min || h > d.max) continue;
      const e = 1, sl = Math.hypot(placeHeight(p, p.x + x + e, p.z + z) - placeHeight(p, p.x + x - e, p.z + z), placeHeight(p, p.x + x, p.z + z + e) - placeHeight(p, p.x + x, p.z + z - e)) / 2; if (sl > (d.slope ?? 0.9)) continue;
      if (d.in && r > p.r * (1 - d.in) + 8) continue;
      // 낚시 자리 한가운데는 비워 둔다 — 배가 멈추는 곳에 얼음 · 바위가 겹치지 않게
      const zx = Math.cos(p.face) * (p.r + 40), zz = Math.sin(p.face) * (p.r + 40); if (h < -1 && Math.hypot(x - zx, z - zz) < 34) continue;
      if (d.kind === "broad" && noise2((p.x + x) / 16, (p.z + z) / 16, p.seed) < 0.36) continue;
      const k = d.lo + (d.hi - d.lo) * rnd();
      // 기둥은 둘레에서 가장 낮은 땅까지 내려 박는다 — 벼랑에 걸치면 밑동이 허공에 떴다
      let foot = h; if (d.kind === "column") for (let i = 0; i < 6; i++) foot = Math.min(foot, placeHeight(p, p.x + x + Math.cos(i * 1.047) * k * 1.3, p.z + z + Math.sin(i * 1.047) * k * 1.3)); if (h - foot > 7) continue;
      const tall = d.kind === "column" ? 2 + rnd() * 3.2 + Math.max(0, h) * 0.08 + h - foot : k; v.set(x, d.kind === "floe" ? -0.05 : d.kind === "berg" ? -0.2 * k : d.kind === "column" ? foot - 2.4 : h - 0.12, z); q.setFromAxisAngle(up, rnd() * 6.28); if (d.kind === "rock") q.multiply(tip.setFromEuler(lean.set((rnd() - 0.5) * 1.5, 0, (rnd() - 0.5) * 1.5))); /* 같은 바위도 기울여 놓으면 다른 바위로 보인다 */ s.set(k, tall, k); list.push(M.clone().compose(v, q, s)); const tint = col.setHex(d.tint ?? 0xffffff).clone().multiplyScalar(0.86 + rnd() * 0.28);
      // 숲이 한 색이면 장난감 같다 — 자리로 정한 결(난수를 더 쓰지 않는다)로 누런 나무 · 푸른 나무를 섞는다. 바위 · 얼음 · 기둥(tint 가 있는 것)은 그대로
      if (d.tint === undefined && d.kind !== "rock") { const hv = noise2((p.x + x) / 21, (p.z + z) / 21, p.seed + 7), dry = Math.max(0, Math.min(1, (hv - 0.35) * 2.2)); tint.multiply(new T.Color(1.12 - 0.26 * dry, 1.04 - 0.08 * dry, 0.78 + 0.22 * dry)); }
      tints.push(tint);
    }
    if (!list.length) continue;
    let vars = lib.get(d.kind); if (!vars) { const made = PLANTS[d.kind](); lib.set(d.kind, vars = Array.isArray(made) ? made : [made]); }
    const wide = { broad: 2.3, pine: 2, fir: 1.8, willow: 2.4, palm: 1.6, bush: 1.1, rock: 1.6 }[d.kind]; if (wide) for (const x of list) { const e = x.elements, k = Math.hypot(e[0], e[1], e[2]); under.push([e[12], e[14], wide * k * 1.15, d.kind === "rock" ? 0.35 : 0.5]); }
    // 모양이 여럿이면 자리로 고른다(난수를 더 쓰지 않아 자리 · 크기는 예전 그대로) — 이름은 종류 그대로라 그늘 · 그리는 거리가 같다
    const pick = list.map((x) => { const e = x.elements; return Math.abs(Math.floor(e[12] * 0.37 + e[14] * 0.61)) % vars.length; });
    for (const [vi, g] of vars.entries()) { const mine = list.flatMap((x, i) => (pick[i] === vi ? [i] : [])); if (!mine.length) continue; for (const [geo, mt] of [[g.wood, mat], [g.leaf, leaves]] as const) { if (!geo) continue; const m = new T.InstancedMesh(geo, mt, mine.length); mine.forEach((i, j) => { m.setMatrixAt(j, list[i]); m.setColorAt(j, tints[i]); }); m.castShadow = false; m.receiveShadow = false; m.computeBoundingSphere(); m.name = d.kind; out.push(m); } }
  }
  return out;
}

/* ── 사람이 지은 것 ───────────────────────────── */
const WALL = [0xe6e0d4, 0xdcc9a6, 0xd3b3a0, 0xb9cacb, 0xdfd6ba, 0xc9cfbf, 0xd8cdc6], ROOF = [0xa8573f, 0x3f5d78, 0x4a6b60, 0x9a6b3c, 0x6f4d42, 0x565f70];
type Lit = { solid: Kit; glow: Kit; leaf: Kit };
const set = (k: Lit, x: number, y: number, z: number, a: number, s = 1) => { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), new T.Vector3(s, s, s)); k.solid.base.copy(m); k.glow.base.copy(m); k.leaf.base.copy(m); };
/* 단면 그림과 그것을 민 덩어리 — 박공지붕 · 박공벽(집 · 배 가게) */
const sh = (pts: number[][]) => { const q = new T.Shape(); pts.forEach(([x, y], j) => (j ? q.lineTo(x, y) : q.moveTo(x, y))); return q; }, ex = (q: T.Shape, len: number) => { const g = new T.ExtrudeGeometry(q, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g; };
/** 집 — 멀리(40 ~ 400m)서 보이는 것에 쓴다: 몸 비율, 지붕 모양(박공 · 평지붕 + 물탱크), 층 띠, 창틀 · 창턱 · 어두운 유리, 처마 밑 그늘, 땅에 닿은 곳의 때. 30cm 보다 작은 것은 안 단다 */
function house(k: Lit, i: number, floors = 1) {
  const r = rngOf(i * 7919 + 17), flat = r() < 0.36, fh = 2.7, w = 4.3 + r() * 2.4 + (flat ? 0.6 : 0), d = 3.7 + r() * 2 , h = fh * floors, wall = new T.Color(WALL[i % WALL.length]).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.08, (r() - 0.5) * 0.06).getHex(), roof = ROOF[(i * 5 + 2) % ROOF.length], trim = r() < 0.5 ? 0xf2efe8 : new T.Color(wall).multiplyScalar(0.78).getHex();
  const inv = k.solid.base.clone().invert(), lp = new T.Vector3(), wc = new T.Color(wall), out = new T.Color();
  // 벽 — 땅에 닿은 곳은 때가 타고, 처마 바로 밑은 그늘이 진다(빛이 덜 든다)
  const shade = (top: number) => (p: T.Vector3) => { const y = lp.copy(p).applyMatrix4(inv).y, g = Math.min(1, Math.max(0, (y + 0.2) / 1.1)), e = Math.min(1, Math.max(0, (top - y) / 0.7)); return out.copy(wc).multiplyScalar((0.66 + 0.34 * g) * (0.8 + 0.2 * e)); };
  const K = k.solid.as("plaster").box(w, h + 0.3, d, shade(h), { p: [0, h / 2 + 0.05, 0] }).box(w + 0.05, 0.95, d + 0.05, new T.Color([0x7f9aa6, 0x9b6a55, 0x7d8f74, 0x8a8078, 0xa98a5c][i % 5]).lerp(wc, 0.25).getHex(), { p: [0, 0.4, 0] }).as("rock").box(w + 0.2, 3.2, d + 0.2, 0x9d968a, { p: [0, -1.42, 0] });
  for (let f = 1; f < floors; f++) K.as("plaster").box(w + 0.14, 0.2, d + 0.14, trim, { p: [0, f * fh, 0] }); // 층 사이 슬래브 띠
  if (flat) {
    // 평지붕 — 슬래브 · 난간벽, 옥상 물탱크 · 계단실(바닷가 마을에 흔한 모양)
    K.as("plaster").box(w + 0.3, 0.26, d + 0.3, trim, { p: [0, h + 0.05, 0] });
    for (const [bw, bd, x, z] of [[w + 0.3, 0.16, 0, d / 2 + 0.07], [w + 0.3, 0.16, 0, -d / 2 - 0.07], [0.16, d + 0.3, w / 2 + 0.07, 0], [0.16, d + 0.3, -w / 2 - 0.07, 0]] as const) K.box(bw, 0.62, bd, wall, { p: [x, h + 0.45, z] });
    if (r() < 0.6) K.as("paint").cyl(0.55, 0.55, 1.1, 10, [0x3f7fb0, 0x4e9a6c, 0xc9ccd0, 0x3a6aa5][i % 4], { p: [w * 0.22, h + 0.75, -d * 0.18] }).ball(0.55, [0x3f7fb0, 0x4e9a6c, 0xc9ccd0, 0x3a6aa5][i % 4], { p: [w * 0.22, h + 1.3, -d * 0.18], s: [1, 0.25, 1] }, 10);
    if (r() < 0.4) K.as("plaster").box(1.6, 1.9, 1.8, wall, { p: [-w * 0.25, h + 0.95, 0] }).box(1.8, 0.14, 2, trim, { p: [-w * 0.25, h + 1.95, 0] });
    if (floors > 1 && r() < 0.5) { K.box(w * 0.7, 0.18, 1, trim, { p: [w * 0.1, fh * (floors - 1) + 0.05, d / 2 + 0.5] }).box(w * 0.7, 0.85, 0.12, wall, { p: [w * 0.1, fh * (floors - 1) + 0.55, d / 2 + 0.95] }); } // 발코니 — 낮은 벽이 그늘을 만든다
  } else {
    const e = d / 2 + 0.55, hi = 1.3 + r() * 0.5;
    K.as("plaster").add(ex(sh([[-d / 2, 0], [0, hi - 0.3], [d / 2, 0]]), w - 0.02), shade(h + hi), { p: [0, h, 0], r: [0, Math.PI / 2, 0] }).as("tile").add(ex(sh([[-e, -0.22], [0, hi], [e, -0.22], [e, -0.4], [0, hi - 0.18], [-e, -0.4]]), w + 1), roof, { p: [0, h, 0], r: [0, Math.PI / 2, 0], along: 2 }).as("plaster");
    for (const s2 of [-1, 1]) K.box(w + 1.02, 0.2, 0.08, trim, { p: [0, h - 0.3, s2 * (e + 0.02)] }); // 처마 끝 판
    K.cyl(0.11, 0.11, w + 1.04, 6, new T.Color(roof).multiplyScalar(0.7).getHex(), { p: [0, h + hi, 0], r: [0, 0, Math.PI / 2] }).as(null);
    if (r() < 0.35) K.as("rock").box(0.55, 1.4, 0.55, 0x9a8a7e, { p: [w * 0.28, h + 1.3, d * 0.16] }).as(null);
  }
  // 천막 차양 — 문 위로 비스듬히 나온 줄무늬 천(평지붕 집이 상자로만 보이지 않게)
  if (flat) { const aw = w * 0.86, N = 8, hue = [0xc0483c, 0x2f6f9a, 0x3f8a5c, 0xd08a2e][i % 4]; for (let j = 0; j < N; j++) k.solid.as("cloth").box(aw / N, 0.07, 1.5, j % 2 ? 0xf1ece0 : hue, { p: [-aw / 2 + aw * (j + 0.5) / N, 2.42, d / 2 + 0.7], r: [0.42, 0, 0] }).box(aw / N, 0.26, 0.05, j % 2 ? 0xf1ece0 : hue, { p: [-aw / 2 + aw * (j + 0.5) / N, 2.0, d / 2 + 1.38] }); for (const q of [-1, 1]) k.solid.as("metal").box(0.06, 2.1, 0.06, 0x8a8c8e, { p: [q * (aw / 2 - 0.1), 1, d / 2 + 1.34] }); k.solid.as(null); }
  // 창 — 틀이 벽보다 나와 그늘을 만들고, 유리는 낮엔 어둡고 밤엔 켜진다
  const n = Math.max(1, Math.round(w / 2.1)), gap = w / n, r2 = rngOf(i * 131 + 7), shut = !flat && r2() < 0.55, shutC = [0x3f5d78, 0x4a6b60, 0x7c2f2a, 0x6a4a34, 0xe6e0d4][i % 5];
  for (let f = 0; f < floors; f++) for (let j = 0; j < n; j++) for (const s2 of [-1, 1]) {
    const x = -w / 2 + gap * (j + 0.5), y = 1.45 + f * fh, z = s2 * (d / 2); if (f === 0 && s2 === 1 && Math.abs(x) < 0.9) continue; // 문 자리
    const ww = 1.05 + (i % 3) * 0.12, wh = 1.15;
    k.solid.as("plaster").box(ww + 0.2, wh + 0.2, 0.14, trim, { p: [x, y, z + s2 * 0.04] }).box(ww + 0.36, 0.12, 0.3, trim, { p: [x, y - wh / 2 - 0.12, z + s2 * 0.1] }).as(null);
    k.glow.as("window").box(ww, wh, 0.06, r() < 0.32 ? 0x1c1d22 : r() < 0.3 ? 0xcfe0ff : 0xffd58a, { p: [x, y, z + s2 * 0.1] }).as(null); // 밤에 모든 창이 켜져 있으면 가짜 같다 — 셋 중 하나는 꺼 두고, 몇은 TV 빛
    // 덧문 · 창 아래 꽃상자 · 창살 — 따로 뽑는 난수(r 을 더 쓰면 다른 집 모양이 바뀐다)
    const sw = Math.min(ww * 0.42, (gap - ww) / 2 - 0.14); if (shut && sw > 0.28) for (const q of [-1, 1]) k.solid.as("wood").box(sw, wh + 0.12, 0.06, shutC, { p: [x + q * (ww / 2 + 0.12 + sw / 2), y, z + s2 * 0.08] }).box(sw * 0.86, 0.05, 0.07, new T.Color(shutC).multiplyScalar(0.7).getHex(), { p: [x + q * (ww / 2 + 0.12 + sw / 2), y + wh * 0.18, z + s2 * 0.11] }).as(null);
    k.solid.as("plaster").box(0.05, wh, 0.05, trim, { p: [x, y, z + s2 * 0.12] }).box(ww, 0.05, 0.05, trim, { p: [x, y + 0.08, z + s2 * 0.12] }).as(null);
    if (f === 0 && r2() < 0.35) { k.solid.as("wood").box(ww + 0.1, 0.24, 0.3, 0x6a4a34, { p: [x, y - wh / 2 - 0.3, z + s2 * 0.22] }).as(null); k.leaf.as("leaf").box(ww, 0.16, 0.22, [0xc0443c, 0xe8c04a, 0xd26a9a][i % 3], { p: [x, y - wh / 2 - 0.12, z + s2 * 0.24] }).as(null); }
  }
  // 물받이 · 홈통 — 처마 밑 가는 관과 모서리로 내려오는 관(지붕이 상자에 얹힌 것처럼 보이지 않게)
  if (!flat) for (const s2 of [-1, 1]) k.solid.as("metal").box(w + 1, 0.13, 0.13, 0x7d7f80, { p: [0, h - 0.34, s2 * (d / 2 + 0.62)] }).as(null);
  if (!flat) k.solid.as("metal").box(0.1, h - 0.25, 0.1, 0x7d7f80, { p: [w / 2 - 0.12, (h - 0.25) / 2, d / 2 + 0.1] }).box(0.11, 0.11, 0.52, 0x7d7f80, { p: [w / 2 - 0.12, h - 0.32, d / 2 + 0.36] }).as(null);
  if (d > 4.6 || floors > 1) for (let f = 0; f < floors; f++) for (const s2 of [-1, 1]) { k.solid.as("plaster").box(0.14, 1.25, 1.05, trim, { p: [s2 * (w / 2 + 0.04), 1.45 + f * fh, 0] }).as(null); k.glow.as("window").box(0.06, 1.05, 0.85, 0xffd58a, { p: [s2 * (w / 2 + 0.1), 1.45 + f * fh, 0] }).as(null); }
  // 문 — 문틀 · 작은 차양 · 계단 한 단
  k.solid.as("plaster").box(1.2, 2.1, 0.12, trim, { p: [0, 0.95, d / 2 + 0.03] }).as("wood").box(0.95, 1.9, 0.12, [0x6a4a34, 0x3f5d78, 0x7c2f2a, 0x4a4a4a][i % 4], { p: [0, 0.88, d / 2 + 0.07] }).as("plaster").box(1.7, 0.12, 0.85, trim, { p: [0, 2.2, d / 2 + 0.42] }).as("rock").box(1.6, 0.28, 0.75, 0xa8a196, { p: [0, -0.08, d / 2 + 0.4] }).as(null);
}
function lighthouse(k: Lit, body: number, h = 9) {
  k.solid.as("rock").cyl(2.2, 2, 1.6, 18, 0xc9c3b6, { p: [0, 0.2, 0] }).as("plaster").lathe([[1.25, 1], [1.02, h * 0.5], [0.86, h]], 26, body, {}).as(null).cyl(1.3, 1.3, 0.25, 16, 0xffffff, { p: [0, h, 0] }).ring(1.25, 0.05, 0xffffff, { p: [0, h + 0.75, 0], r: [Math.PI / 2, 0, 0] }).cone(0.95, 1.1, 14, body, { p: [0, h + 2.25, 0] }).ball(0.16, 0xffffff, { p: [0, h + 2.9, 0] });
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; k.solid.rod([Math.cos(a) * 1.25, h, Math.sin(a) * 1.25], [Math.cos(a) * 1.25, h + 0.75, Math.sin(a) * 1.25], 0.035, 0xffffff); }
  k.solid.box(0.7, 1.3, 0.1, 0x5a4636, { p: [0, 1.7, 1.2] }); k.glow.cyl(0.66, 0.66, 1.35, 14, 0xfff0b0, { p: [0, h + 0.95, 0] });
}
const MIRROR_Z = new T.Matrix4().makeScale(1, 1, -1);
/** 묶어 둔 배 — 멀리(40 ~ 400m)서 보인다. 예전엔 뱃전 위만 색이고 그 아래가 다 흰 뱃몸에, 뱃몸보다 큰 흰 상자가 얹혀(창은 벽 속에 묻혔다) 물에 뜬 상자로 읽혔다.
 *  물금 아래 · 칠한 옆판 · 흰 띠를 따로 짜고 뱃전에 두께를 준다. 낮은 조타실엔 벽보다 나온 창(낮엔 어두운 유리, 밤엔 몇 척만 켠다), 갑판엔 해치 · 상자 · 그물, 옆엔 방현재.
 *  nth 로 모양 셋을 고른다(뒤 조타실 어선 · 열린 거룻배 · 앞 조타실 작업선) — rnd 를 쓰지 않는다(뒤에 짓는 것의 자리가 밀린다). tied: 부두(늘 -z 쪽)에 맨 줄. lamps: 오징어배 집어등.
 *  삼각형은 예전보다 적다(뱃몸 단면 22 → 10, 집어등 알 70 → 20) — 섬 몸 상한(voyageislands.test)이 꽉 차 있었다 */
function moored(k: Lit, c: number, lamps = false, nth = 0, tied = true) {
  const open = !lamps && nth % 3 === 1, fore = !lamps && nth % 3 === 2, big = !tied;
  const o: HullSpec = open ? { len: 5.4, beam: 2, deck: 0.62, keel: 0.35, sheer: 0.5, sharp: 2.2, stern: 0.78, inset: 0.3, stations: 10 } : { len: big ? 7.8 : fore ? 6.4 : 6.8, beam: big ? 2.5 : 2.3, deck: 0.85, keel: 0.45, sheer: 0.7, sharp: 2.4, stern: 0.8, inset: 0.18, stations: 10 };
  const S = k.solid, G = k.glow, L = o.len, dk = (x: number) => deckY(o, x), half = (x: number) => hullHalf(o, x / L + 0.5), W = 0xf2efe6, dim = C(c).multiplyScalar(0.6).getHex();
  // 뱃몸 부품(boatparts)은 양면 재질인 타는 배에 맞춰 짜여 면 방향이 한쪽만 맞다 — 섬 재질은 한 면만 그려서 옆판 한쪽이 비쳤다. 좌우 대칭이라 z 를 뒤집어 한 번 더 놓으면 모든 면이 양쪽을 다 본다
  for (const flip of [false, true]) { const was = S.base.clone(); if (flip) S.base.multiply(MIRROR_Z);
    skin(S.as("paint"), o, [{ to: 0.14, tint: 0x7d342b, rows: 1 }, { to: below(o, 0.17), tint: weather(c, 0.2, 0.5, 0.16), rows: 2 }, { to: below(o, 0), tint: W, rows: 1 }]);
    floor(S.as("wood"), o, open ? 0x9c7a52 : 0xb08a5c); S.base.copy(was); }
  bulwark(S.as("paint"), o, open ? 0xd9d2c0 : W, open ? dim : c, 0.12, 0.05, 0.06);
  if (!open) {
    const hl = big ? 1.9 : 1.5, hw = big ? 1.4 : 1.22, hh = big ? 1.3 : 1.18, hx = fore ? 1 : big ? -1.9 : -1.5, y0 = dk(hx) - 0.02, pane = nth % 2 ? 0x1c1d22 : 0xffe2a0;
    S.as("paint").box(hl, hh, hw, W, { p: [hx, y0 + hh / 2, 0] }).box(hl + 0.03, 0.13, hw + 0.03, c, { p: [hx, y0 + 0.26, 0] }).box(hl + 0.4, 0.08, hw + 0.3, dim, { p: [hx + 0.1, y0 + hh + 0.04, 0] }).box(0.06, hh * 0.36, 0.06, W, { p: [hx + hl / 2 + 0.02, y0 + hh * 0.68, 0] });
    G.as("window").box(0.04, hh * 0.36, hw * 0.8, pane, { p: [hx + hl / 2 + 0.012, y0 + hh * 0.68, 0] }); for (const s of [-1, 1]) G.box(hl * 0.62, hh * 0.34, 0.04, pane, { p: [hx + 0.08, y0 + hh * 0.68, s * (hw / 2 + 0.012)] }); G.as(null);
    S.as("wood").box(0.04, hh * 0.8, 0.46, dim, { p: [hx - hl / 2 - 0.012, y0 + hh * 0.41, 0.18] });
    S.as("metal").rod([hx - 0.2, y0 + hh, 0], [hx - 0.2, y0 + hh + 1.5, 0], 0.04, 0xe6e6e1, 0.026, 5).rod([hx - 0.2, y0 + hh + 1.05, -0.42], [hx - 0.2, y0 + hh + 1.05, 0.42], 0.018, 0xe6e6e1, 0.018, 4);
    G.add(new T.IcosahedronGeometry(0.07, 0), 0xfff0b8, { p: [hx - 0.2, y0 + hh + 1.56, 0] });
    const ix = fore ? -1 : 1, cx = fore ? -1.5 : -0.2, nx = fore ? -2.2 : L * 0.25;
    S.as("paint").box(0.8, 0.14, 0.7, W, { p: [ix * 0.6, dk(ix * 0.6) + 0.07, 0] }).box(0.7, 0.05, 0.6, c, { p: [ix * 0.6, dk(ix * 0.6) + 0.165, 0] });
    S.box(0.6, 0.22, 0.42, 0x3f83bd, { p: [cx, dk(cx) + 0.11, 0.52], r: [0, 0.2, 0] }).box(0.6, 0.22, 0.42, 0x3f83bd, { p: [cx + 0.03, dk(cx) + 0.33, 0.52], r: [0, 0.1, 0] }).box(0.6, 0.22, 0.42, 0xd9a13b, { p: [cx + 0.05, dk(cx) + 0.11, -0.5], r: [0, -0.15, 0] });
    S.as("cloth").cone(0.48, 0.4, 7, 0x4f8b6b, { p: [nx, dk(nx) + 0.2, 0.08] });
  } else {
    // 열린 거룻배 — 가로 널 둘 · 선외기 · 노 · 상자와 양동이
    const ty = o.deck - 0.07; for (const x of [-0.9, 0.7]) S.as("wood").box(0.3, 0.05, half(x) * 2 - 0.14, 0xb98a5b, { p: [x, ty, 0] });
    S.as("metal").box(0.3, 0.62, 0.26, 0x2d3238, { p: [-L / 2 - 0.12, 0.42, 0] }).rod([-L / 2 + 0.05, 0.9, 0], [-L / 2 + 0.75, 1, 0.12], 0.022, 0x2d3238, 0.022, 4).as("paint").box(0.42, 0.24, 0.34, W, { p: [-L / 2 - 0.1, 0.84, 0] }).box(0.43, 0.06, 0.35, c, { p: [-L / 2 - 0.1, 0.8, 0] });
    S.as("wood").rod([-1.5, ty + 0.055, 0.5], [1.5, ty + 0.085, 0.42], 0.03, 0xc9a36c, 0.03, 4).rod([-1.5, ty + 0.055, 0.63], [1.5, ty + 0.085, 0.54], 0.03, 0xc9a36c, 0.03, 4);
    S.as("paint").box(0.6, 0.22, 0.42, 0xd9a13b, { p: [-0.1, dk(-0.1) + 0.11, -0.3], r: [0, 0.25, 0] }).cyl(0.13, 0.16, 0.26, 7, 0x3f83bd, { p: [1.3, dk(1.3) + 0.13, -0.2] });
    S.as("cloth").cone(0.42, 0.34, 7, 0x4f8b6b, { p: [1.75, dk(1.75) + 0.17, 0.05] });
  }
  const px = L / 2 - 0.8; S.as("wood").cyl(0.07, 0.07, 0.42, 6, 0x5c4330, { p: [px, dk(px) + 0.2, 0] });
  // 방현재 — 부두에 맨 배는 부두 쪽만. 짝수는 흰 통, 홀수는 헌 타이어
  for (const s of tied ? [-1] : [-1, 1]) for (const x of [-L * 0.27, 0.15, L * 0.24]) { const q = hullSide(o, x, 0.46, s); if (nth % 2) S.as("rubber").cyl(0.21, 0.21, 0.1, 8, RUBBER, { p: [x, 0.46, q[2] + s * 0.06], r: [Math.PI / 2, 0, 0] }); else S.as("rubber").cyl(0.1, 0.1, 0.44, 6, 0xf1efe8, { p: [x, 0.5, q[2] + s * 0.11] }); }
  if (tied) S.as("cloth").rod([L * 0.3, hullDeck(o, 0.8) + 0.02, -half(L * 0.3) + 0.05], [L * 0.3 + 0.7, 1.8, -3.2], 0.022, ROPE, 0.022, 4).rod([-L * 0.42, hullDeck(o, 0.08) + 0.02, -half(-L * 0.42) + 0.05], [-L * 0.42 - 0.6, 1.8, -3.2], 0.022, ROPE, 0.022, 4);
  if (lamps) { // 집어등 — 앞뒤 기둥의 가로대 끝을 잇는 두 줄. 예전엔 줄이 허공에 떠 있었다
    const xa = -L / 2 + 0.55, xb = L / 2 - 1, ya = 2.75, yb = 2.95;
    for (const [x, y] of [[xa, ya], [xb, yb]] as const) S.as("metal").rod([x, dk(x), 0], [x, y, 0], 0.045, 0xd9dcdc, 0.035, 5).rod([x, y, -0.85], [x, y, 0.85], 0.03, 0xd9dcdc, 0.03, 4);
    for (const z of [0.85, -0.85]) { S.rod([xa, ya, z], [xb, yb, z], 0.02, 0x8d949b, 0.02, 4); for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9; G.add(new T.IcosahedronGeometry(0.15, 0), 0xc8ffe2, { p: [xa + (xb - xa) * f, ya + (yb - ya) * f - 0.17, z] }); } }
  }
  S.as(null); G.as(null);
}
/** 집섬의 배 가게 — 박공이 바다를 보는 창고집. 예전엔 파란 상자에 노란 간판 하나였다(첫 섬이라 누구나 먼저 본다).
 *  돌 기단 · 모서리 널 · 기와 박공 · 줄무늬 차양 · 진열창과 문(밤에 켜진다) · 닻 간판 · 벽에 기댄 노와 부표. 앞은 +z */
function shop(k: Lit, yb: number) {
  const S = k.solid, G = k.glow, w = 8, d = 6, h = 4.1, top = h + 0.2, hi = 2.3, e = w / 2 + 0.5, trim = 0xf4f0e4, navy = 0x2f5f7f, pane = 0xffe0a0, c0 = top + 0.55;
  S.as("rock").box(w + 0.4, 2.6, d + 0.4, 0x9d968a, { p: [0, -1.1, 0] }).as("plaster").box(w, h, d, fade(0x2c6a88, 0x4f9dbb, yb - 0.4, yb + 3.2), { p: [0, h / 2 + 0.2, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.2, h, 0.2, trim, { p: [sx * (w / 2), h / 2 + 0.2, sz * (d / 2)] });
  S.add(ex(sh([[-w / 2, 0], [0, hi - 0.26], [w / 2, 0]]), d - 0.02), 0x4f9dbb, { p: [0, top, 0] }).as("tile").add(ex(sh([[-e, -0.24], [0, hi], [e, -0.24], [e, -0.42], [0, hi - 0.18], [-e, -0.42]]), d + 0.8), 0xa8573f, { p: [0, top, 0], along: 2 });
  { const run = Math.hypot(e, hi + 0.2), ang = Math.atan2(hi + 0.2, e); S.as("plaster").cyl(0.11, 0.11, d + 0.84, 6, 0x743c2c, { p: [0, top + hi, 0], r: [Math.PI / 2, 0, 0] }); for (const sx of [-1, 1]) S.box(run, 0.2, 0.08, trim, { p: [sx * e / 2, top + hi / 2 - 0.2, d / 2 + 0.41], r: [0, 0, -sx * ang] }); }
  // 앞 — 진열창 · 문 · 작은 창, 그 위 줄무늬 차양
  const z = d / 2;
  for (const [x, ww] of [[-2.25, 2.3], [2.8, 1.3]] as const) { S.as("plaster").box(ww + 0.2, 1.8, 0.12, trim, { p: [x, 1.75, z + 0.03] }).box(ww + 0.4, 0.12, 0.3, trim, { p: [x, 0.82, z + 0.1] }).box(0.06, 1.6, 0.06, trim, { p: [x, 1.75, z + 0.12] }).box(ww, 0.06, 0.06, trim, { p: [x, 2.2, z + 0.12] }); G.as("window").box(ww, 1.6, 0.06, pane, { p: [x, 1.75, z + 0.09] }); }
  S.box(1.4, 2.5, 0.12, trim, { p: [0.55, 1.45, z + 0.03] }).as("wood").box(1.1, 2.25, 0.12, navy, { p: [0.55, 1.33, z + 0.07] }).as("rock").box(1.9, 0.3, 0.9, 0xa8a196, { p: [0.55, 0.05, z + 0.45] }); G.box(0.6, 0.7, 0.05, pane, { p: [0.55, 1.9, z + 0.13] });
  for (let i = 0; i < 7; i++) S.as("cloth").box(1, 0.06, 1.5, i % 2 ? trim : 0xd8543e, { p: [-3 + i, 2.87, z + 0.7], r: [0.38, 0, 0] });
  for (const sx of [-1, 1]) S.as("metal").rod([sx * 3.4, 2.3, z], [sx * 3.4, 2.62, z + 1.36], 0.03, 0x4a4f55, 0.03, 4);
  // 박공의 닻 간판
  S.as("plaster").box(3.4, 1, 0.08, trim, { p: [0, c0, z + 0.05] }).as("paint").box(3.2, 0.85, 0.14, 0xffd36b, { p: [0, c0, z + 0.1] }).ring(0.2, 0.05, navy, { p: [0, c0 + 0.18, z + 0.2] }, 10).rod([0, c0 - 0.3, z + 0.2], [0, c0 + 0.02, z + 0.2], 0.05, navy, 0.05, 6).ring(0.3, 0.05, navy, { p: [0, c0 - 0.06, z + 0.2], r: [0, 0, Math.PI] }, 8, Math.PI);
  // 옆 창 · 문 위 등 · 벽에 기댄 노 · 부표 · 상자
  for (const sx of [-1, 1]) for (const zz of [-1.4, 1.4]) { S.as("plaster").box(0.12, 1.5, 1.4, trim, { p: [sx * (w / 2 + 0.03), 2, zz] }); G.box(0.06, 1.3, 1.2, pane, { p: [sx * (w / 2 + 0.09), 2, zz] }); }
  G.as(null).add(new T.IcosahedronGeometry(0.14, 0), 0xffe2a0, { p: [0.55, 2.85, z + 0.3] });
  for (let i = 0; i < 3; i++) S.as("wood").rod([-3.78 + i * 0.16, 0.2, z + 0.42], [-3.74 + i * 0.16, 3, z + 0.1], 0.035, 0xc9a36c, 0.035, 5).box(0.16, 0.7, 0.04, i % 2 ? 0xd8543e : 0xc9a36c, { p: [-3.745 + i * 0.16, 2.72, z + 0.14], r: [-0.11, 0, 0] });
  S.as("paint").add(new T.IcosahedronGeometry(0.3, 1), 0xe9552f, { p: [3.75, 0.52, z + 0.5] }).add(new T.IcosahedronGeometry(0.26, 1), 0xf4f0e4, { p: [3.3, 0.48, z + 0.85] });
  S.box(0.8, 0.45, 0.6, 0x3f83bd, { p: [-1.2, 0.44, z + 0.5], r: [0, 0.15, 0] }).box(0.8, 0.45, 0.6, 0xd9a13b, { p: [-0.4, 0.44, z + 0.45], r: [0, -0.1, 0] }).box(0.8, 0.45, 0.6, 0x3f83bd, { p: [-0.85, 0.89, z + 0.48], r: [0, 0.3, 0] });
  S.as(null); G.as(null);
}
/** 물가 가로등 — 부두 양옆으로 물가를 따라. 낮엔 어두운 유리, 밤엔 켜진다(밤 항구가 창 불빛뿐이라 물가가 깜깜했다) */
function quayLamps(k: Lit, p: Place, at: readonly number[], rim: (a: number) => number, H: (x: number, z: number) => number) {
  set(k, 0, 0, 0, 0);
  for (const da of at) { const a = p.face + da, r = rim(a) - 1.6, x = Math.cos(a) * r, z = Math.sin(a) * r, y = H(x, z); if (y < 0.5 || y > 6) continue;
    k.solid.as("metal").rod([x, y - 0.4, z], [x, y + 3.3, z], 0.075, 0x3b4046, 0.05, 5).box(0.44, 0.07, 0.44, 0x2b2f34, { p: [x, y + 3.78, z] }).as(null); k.glow.box(0.32, 0.42, 0.32, 0xffe2a0, { p: [x, y + 3.54, z] }); }
}
/** 돌 부두(2026-12-31) — 항구 물가는 풀밭이 바다로 뚝 떨어져 모래 띠 하나로만 보였다. 마을 앞 물가를 콘크리트 벽으로 두르고 노란 턱 · 고무 받침 · 배 매는 기둥을 놓는다.
 * 벽의 자리는 lib/quay — 배가 부딪히는 벽과 같은 줄이다. 돌려주는 함수는 부두 위 한 자리로 옮긴다 */
function quay(k: Lit, q: QuayLine) {
  const { n, edge } = q, at = (i: number) => q.a0 + (q.a1 - q.a0) * i / n;
  const P: number[] = [], pt = (i: number, d: number, y: number): [number, number, number] => [Math.cos(at(i)) * (edge[i] + d), y, Math.sin(at(i)) * (edge[i] + d)];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => P.push(...a, ...b, ...c, ...a, ...c, ...d), prof: [number, number][] = [[0, -4.5], [0, 0.3], [0, 0.72], [0, 1.95], [0.16, 1.95], [0.16, QUAY_Y], [-0.8, QUAY_Y], [-7.5, QUAY_Y - 0.06], [-7.5, 1.6]];
  for (let i = 0; i < n; i++) for (let j = 0; j < prof.length - 1; j++) { const [d0, y0] = prof[j], [d1, y1] = prof[j + 1]; quad(pt(i, d0, y0), pt(i, d1, y1), pt(i + 1, d1, y1), pt(i + 1, d0, y0)); }
  for (const i of [0, n]) { const a = pt(i, 0.16, -4.5), b = pt(i, 0.16, QUAY_Y), c = pt(i, -7.5, QUAY_Y - 0.06), d = pt(i, -7.5, -4.5); if (i) quad(a, b, c, d); else quad(d, c, b, a); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const wet = C(0x2f3a31), moss = C(0x55604a), wall = C(0xa39e92), cap = C(0xcac5b8), deck = C(0xb4afa2);
  k.solid.as("plaster").add(g, (v, m) => m.y > 0.5 ? (v.y > QUAY_Y - 0.03 ? cap : deck) : v.y > 1.9 ? cap : v.y > 0.7 ? wall : v.y > 0.2 ? moss : wet);
  const face = (i: number, d: number, y: number, back = 0) => { const a = at(i), j = Math.min(n - 1, Math.floor(i)), u = i - j, q = pt(j, d, y), w = pt(j + 1, d, y), x = q[0] + (w[0] - q[0]) * u, z = q[2] + (w[2] - q[2]) * u; return { x, y, z, a: Math.atan2(-(w[2] - q[2]), w[0] - q[0]) + back, out: a }; };
  for (let i = 0; i <= n; i++) { const f = face(Math.min(i, n - 0.001), 0.12, 0.9); k.solid.as("rubber").box(0.62, 1.7, 0.34, 0x23262a, { p: [f.x, 1.05, f.z], r: [0, f.a, 0] }); }
  for (let i = 0; i < n; i++) for (const u of [0.27, 0.73]) { const f = face(i + u, -0.22, 0); k.solid.as("paint").box(1.9, 0.24, 0.26, 0xe8b93a, { p: [f.x, QUAY_Y + 0.12, f.z], r: [0, f.a, 0] }); }
  for (let i = 1; i < n; i += 2) { const f = face(i, -0.75, 0); k.solid.as("metal").cyl(0.2, 0.15, 0.55, 6, 0x33383d, { p: [f.x, QUAY_Y + 0.27, f.z] }).cyl(0.27, 0.27, 0.12, 6, 0x33383d, { p: [f.x, QUAY_Y + 0.56, f.z] }); }
  k.solid.as(null);
  /** 부두 위 한 자리로 옮긴다 — t 는 0(왼쪽 끝) ~ 1, d 는 물가 턱에서 안쪽으로(m, 음수면 물 위). x 축이 물가를 따라간다 */
  return (t: number, d: number, y = QUAY_Y, s = 1, flip = 0) => { const f = face(t * n, -d, y); set(k, f.x, y, f.z, f.a + flip, s); };
}
/** 위판장 — 부두에 바로 붙은 파란 지붕 차양. 앞뒤가 트여 있고 안에 고기 상자가 쌓였다 */
function market(k: Lit) {
  const W = 15, S = k.solid.as("metal");
  for (let i = 0; i <= 4; i++) for (const z of [-2.1, 2.1]) S.box(0.2, 3.3, 0.2, 0xd9dde0, { p: [-W / 2 + 0.3 + i * (W - 0.6) / 4, 1.65, z] });
  S.as("tile").box(W + 1.2, 0.14, 3.1, 0x3f7fb0, { p: [0, 3.78, 1.42], r: [0.27, 0, 0] }).box(W + 1.2, 0.14, 3.1, 0x3673a2, { p: [0, 3.78, -1.42], r: [-0.27, 0, 0] });
  S.as("paint").box(W + 0.6, 0.62, 0.1, 0xf4f1e8, { p: [0, 3.25, 2.32] }).box(W + 0.6, 0.62, 0.1, 0xf4f1e8, { p: [0, 3.25, -2.32] }).box(W + 0.62, 0.14, 0.12, 0x2f6da0, { p: [0, 3.02, 2.33] }).box(W + 0.62, 0.14, 0.12, 0x2f6da0, { p: [0, 3.02, -2.33] });
  for (let i = 0; i < 9; i++) { const x = -6.2 + i * 1.55, c = [0x2f7fc0, 0xd9574a, 0xf0ede4, 0x3f9a6a][i % 4]; S.box(1.05, 0.34, 0.72, c, { p: [x, 0.18, (i % 3 - 1) * 0.9], r: [0, (i % 5 - 2) * 0.05, 0] }); if (i % 2) S.box(1.05, 0.34, 0.72, 0xf0ede4, { p: [x + 0.06, 0.53, (i % 3 - 1) * 0.9] }); else S.box(0.9, 0.1, 0.58, 0x9fb4c0, { p: [x, 0.37, (i % 3 - 1) * 0.9] }); }
  S.as(null); for (let i = 0; i < 4; i++) k.glow.box(0.5, 0.12, 0.24, 0xffe2a0, { p: [-5.4 + i * 3.6, 2.9, 0] });
}
/** 짐 올리는 작은 크레인 — 노란 팔이 배 쪽(-z)으로 뻗는다 */
function derrick(k: Lit) {
  const S = k.solid.as("paint"), Y = 0xe6a92e;
  S.box(1.9, 0.5, 1.9, 0x8d8a80, { p: [0, 0.25, 0] }).rod([0, 0.4, 0], [0, 5.6, 0], 0.2, Y, 0.16, 7).box(1.1, 1.2, 1, Y, { p: [0, 2.1, 0.35] }).box(0.9, 0.55, 0.06, 0x2f3a42, { p: [0, 2.35, -0.17] });
  S.rod([0, 3, -0.2], [0, 7.4, -5.6], 0.15, Y, 0.09, 6).as("metal").rod([0, 5.6, 0], [0, 7.4, -5.6], 0.035, 0x2b2f34, 0.035, 4).rod([0, 5.6, 0], [0, 2.7, 0.8], 0.035, 0x2b2f34, 0.035, 4).rod([0, 7.35, -5.6], [0, 3.1, -5.6], 0.03, 0x2b2f34, 0.03, 4).box(0.3, 0.36, 0.3, 0xc23b2e, { p: [0, 3, -5.6] }).as(null);
}
/** 그물 더미 · 부이 · 고기 상자 — 부두가 비어 보이지 않게 */
function gear(k: Lit, i: number) {
  const S = k.solid, net = [0x3f7d6a, 0xc9743a, 0x4a6f9a][i % 3];
  S.as("cloth").add(new T.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), net, { p: [0, 0, 0], s: 1.15 }).add(new T.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), net, { p: [1.4, 0, 0.4], s: 0.8 });
  S.as("paint"); for (let j = 0; j < 3; j++) S.box(1, 0.32, 0.68, j % 2 ? 0xf0ede4 : 0x2f7fc0, { p: [-2.2, 0.16 + j * 0.33, (j % 2) * 0.08], r: [0, j * 0.07, 0] }); for (let j = 0; j < 2; j++) S.add(new T.SphereGeometry(0.34, 7, 5), j ? 0xf08a3a : 0xe8553a, { p: [2.5 + j * 0.62, 0.33, -0.3 + j * 0.4] }); S.as(null);
}
/** 부두 — 섬 안쪽에서 낚시 자리 쪽으로 뻗는다 */
function pier(k: Lit, len: number) { for (let i = 0; i < len / 0.62; i++) k.solid.box(0.54, 0.14, 2.9, i % 3 ? 0xa97c50 : 0xb98a5b, { p: [i * 0.62, 1.15, (i * 7 % 3) * 0.02] }); for (let i = 0; i <= len; i += 3.4) for (const z of [-1.3, 1.3]) k.solid.cyl(0.16, 0.16, 7, 7, 0x6f4d34, { p: [i, -1.6, z] }).cyl(0.2, 0.12, 0.2, 7, 0xf2efe6, { p: [i, 1.98, z] }); for (const z of [-1.5, 1.5]) for (let i = 2; i < len; i += 5) k.solid.add(new T.TorusGeometry(0.42, 0.14, 5, 9), i % 2 ? 0xff7a59 : 0xffffff, { p: [i, 0.7, z] }); k.solid.as("paint"); for (const [x, z, r] of [[2.6, -1, 0.4], [3.25, -1.05, 2.1], [2.95, -0.45, 4]] as const) k.solid.add(prop("drum"), "own", { p: [len - x, 1.23, z], r: [0, r, 0] }); k.solid.as("cloth").add(prop("jacket"), "own", { p: [len - 1.7, 1.31, -0.8], r: [-Math.PI / 2, 0, 0.6] }).as(null); }
/** 기와지붕 — 끝이 날아오르는 처마. 벽 위(y = 0.6 + h)에 얹는다 */
function giwa(k: Lit, w: number, d: number, h: number, roof: number) {
  const n = 16, m = 8, th = 0.24, topP: number[] = [], botP: number[] = [], topI: number[] = [], botI: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n * 2 - 1, v = j / m * 2 - 1, e = Math.abs(v), hip = Math.max(0, Math.abs(u) - 0.62) / 0.38, x = u * (w / 2 + 1.25), z = v * (d / 2 + 1.3), y = 0.6 + h + (1 - e) ** 1.35 * d * 0.42 * (1 - hip * hip * 0.75) + (Math.abs(u) ** 5 + e ** 4) * 0.36 * (Math.abs(u) ** 3 * 0.8 + 0.2); topP.push(x, y, z); botP.push(x, y - th, z); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; topI.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); botI.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  const topG = new T.BufferGeometry(); topG.setAttribute("position", new T.Float32BufferAttribute(topP, 3)); topG.setIndex(topI); topG.computeVertexNormals();
  const botG = new T.BufferGeometry(); botG.setAttribute("position", new T.Float32BufferAttribute(botP, 3)); botG.setIndex(botI); botG.computeVertexNormals();
  const rimP: number[] = [], rimI: number[] = [];
  const edge = (pts: number[], flip: boolean) => { const base = rimP.length / 3; for (const idx of pts) { rimP.push(topP[idx * 3], topP[idx * 3 + 1], topP[idx * 3 + 2], botP[idx * 3], botP[idx * 3 + 1], botP[idx * 3 + 2]); } for (let k = 0; k < pts.length - 1; k++) { const a = base + k * 2, b = a + 1, c = a + 2, d2 = a + 3; if (flip) rimI.push(a, b, c, b, d2, c); else rimI.push(a, c, b, b, c, d2); } };
  edge(Array.from({ length: m + 1 }, (_, j) => j), true);
  edge(Array.from({ length: m + 1 }, (_, j) => n * (m + 1) + j), false);
  edge(Array.from({ length: n + 1 }, (_, i) => i * (m + 1)), false);
  edge(Array.from({ length: n + 1 }, (_, i) => i * (m + 1) + m), true);
  const rimG = new T.BufferGeometry(); rimG.setAttribute("position", new T.Float32BufferAttribute(rimP, 3)); rimG.setIndex(rimI); rimG.computeVertexNormals();
  const darkRoof = new T.Color(roof).multiplyScalar(0.55).getHex();
  k.solid.as("tile").add(topG, roof, { along: 0 }).add(botG, darkRoof, { along: 0 }).add(rimG, darkRoof, { along: 0 }).as("plaster").rod([-w * 0.36, 0.72 + h + d * 0.42, 0], [w * 0.36, 0.72 + h + d * 0.42, 0], 0.2, 0x3a3e46).as(null);
}
/** 기와집 — 날아오르는 처마 */
function hanok(k: Lit, w: number, d: number, h: number, roof = 0x4a4f58) {
  k.solid.as("rock").box(w + 1.4, 0.8, d + 1.4, 0xb9ad9b, { p: [0, 0.1, 0] }).as("plaster").box(w, h, d, 0xe6dcc8, { p: [0, 0.5 + h / 2, 0] }).as("wood"); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) k.solid.cyl(0.17, 0.17, h, 10, 0x8c3a2b, { p: [-w / 2 + i * w / 4, 0.5 + h / 2, s * (d / 2 + 0.1)] }); for (let i = 0; i < 4; i++) k.glow.box(w / 4 - 0.6, h * 0.55, 0.08, 0xffcf85, { p: [-w / 2 + (i + 0.5) * w / 4, 0.5 + h * 0.46, d / 2 + 0.06] });
  k.solid.as("paint").box(w + 0.3, 0.35, d + 0.3, 0x35705f, { p: [0, 0.5 + h, 0] });
  giwa(k, w, d, h, roof);
}
/** 비탈을 깎아 앉힌 집터 높이 — 마당 앞 축대가 성벽처럼 높아지지 않게 앞 땅(front) 쪽으로 내리되, 뒤 언덕이 벽 가운데를 넘거나 마당을 덮는 데까지는 내리지 않는다. g 는 집에서 본 자리(옆, 앞)의 땅 높이 */
export const seatY = (y: number, front: number, g: (u: number, v: number) => number) => Math.max(y - Math.max(0, y - Math.max(1.1, front)) * 0.62, Math.max(g(-3.4, -2), g(0, -2), g(3.4, -2)) - 1.5, Math.max(g(-5, 2.1), g(5, 2.1), g(-5, 4.4), g(5, 4.4), g(0, 2.4)) - 0.16);
/** 시골 기와집(2026-12-31) — 축대 위 마당, 앞이 트인 돌담, 흰 회벽에 나무 기둥, 창호문 세 칸과 툇마루, 장독. 섬진강 · 두물머리 · 소양호의 물가 집 */
export function cottage(k: Lit, i: number) {
  const r = rngOf(i * 6151 + 29), w = 6.2 + r() * 1.3, d = 3.7 + r() * 0.5, h = 2.3, fz = d / 2, yw = w + 3.6, yd = d + 4, zc = 0.7, wood = [0x6b4a30, 0x5c4230, 0x7a5638][i % 3], roof = [0x4a4f58, 0x565a60, 0x4d4642][i % 3];
  k.solid.as("rock").box(yw, 3.6, yd, 0xb8afa0, { p: [0, -1.72, zc] }).as("plaster").box(yw - 0.5, 0.06, yd - 0.5, 0xb39a74, { p: [0, 0.1, zc] });
  // 돌담 — 앞은 가운데가 트이고, 위엔 기와를 얹는다
  const zf = zc + yd / 2 - 0.22, wing = (yw - 2.2) / 2; for (const q of [-1, 1]) for (const [bw, bd, x, z] of [[wing, 0.4, q * (1.1 + wing / 2), zf], [0.4, yd * 0.7, q * (yw / 2 - 0.22), zc + yd * 0.15]] as const) k.solid.as("rock").box(bw, 0.6, bd, 0xc4baa8, { p: [x, 0.38, z] }).as("tile").box(bw + 0.16, 0.12, bd + 0.2, roof, { p: [x, 0.73, z] });
  k.solid.as("rock").box(w + 0.7, 0.5, d + 0.7, 0xb4aa9a, { p: [0, 0.3, 0] }).box(1.1, 0.26, 0.5, 0xa39a8c, { p: [0, 0.24, fz + 0.95] }).as("plaster").box(w, h, d, 0xeee6d6, { p: [0, 0.5 + h / 2, 0] }).as("wood");
  for (let c = 0; c <= 4; c++) for (const q of [-1, 1]) k.solid.box(0.2, h, 0.2, wood, { p: [-w / 2 + c * w / 4, 0.5 + h / 2, q * fz] });
  for (const y of [0.62, 1.5, 0.4 + h]) for (const q of [-1, 1]) k.solid.box(w + 0.2, 0.16, 0.14, wood, { p: [0, y, q * fz] }).box(0.14, 0.16, d + 0.2, wood, { p: [q * w / 2, y, 0] });
  // 창호문 — 종이 뒤로 밤엔 불빛이 비친다. 창살은 문보다 나와 그늘을 만든다
  for (let c = 0; c < 4; c++) { const x = -w / 2 + (c + 0.5) * w / 4, ww = w / 4 - 0.42, tall = c === 1 || c === 2, y = tall ? 1.6 : 2, hh = tall ? 1.75 : 0.85; k.solid.as("wood").box(ww + 0.16, hh + 0.16, 0.08, wood, { p: [x, y, fz + 0.05] }).as("plaster").box(ww, hh, 0.06, 0xf5edda, { p: [x, y, fz + 0.08] }).as("wood"); k.glow.box(ww * 0.9, hh * 0.92, 0.03, r() < 0.4 ? 0x6e6558 : 0xffd9a0, { p: [x, y, fz + 0.1] }); for (const q of [-0.25, 0, 0.25]) k.solid.box(q ? 0.045 : 0.09, hh, 0.04, wood, { p: [x + q * ww, y, fz + 0.13] }); for (let v = 1; v < (tall ? 5 : 3); v++) k.solid.box(ww, 0.045, 0.04, wood, { p: [x, y - hh / 2 + hh * v / (tall ? 5 : 3), fz + 0.13] }); }
  k.solid.as("wood").box(w * 0.62, 0.12, 0.85, 0xa97c50, { p: [0, 0.68, fz + 0.52] }); for (const q of [-1, 0, 1]) k.solid.box(0.14, 0.5, 0.14, wood, { p: [q * w * 0.29, 0.4, fz + 0.86] });
  // 장독 — 마당 한쪽
  const side = i % 2 ? 1 : -1; for (const [x, z, q] of [[0, 0, 1], [0.8, 0.25, 0.8], [0.35, 0.75, 0.66], [1.1, 0.95, 0.55]] as const) k.solid.as("paint").ball(0.42, 0x6a3f28, { p: [side * (w / 2 + 0.55 - x * 0.9), 0.1 + 0.42 * q, fz + 1.25 + z * 0.8], s: [q, q * 1.12, q] }, 9).cyl(0.26 * q, 0.3 * q, 0.1, 9, 0x54301f, { p: [side * (w / 2 + 0.55 - x * 0.9), 0.14 + 0.88 * q, fz + 1.25 + z * 0.8] });
  k.solid.as(null); giwa(k, w, d, h, roof);
}
const tetra = (k: Lit, x: number, y: number, z: number, s: number, r: number) => { for (const [a, b, c] of [[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]] as const) { const c0 = Math.cos(r), s0 = Math.sin(r); k.solid.as("plaster").rod([x, y, z], [x + (a * c0 - c * s0) * s, y + b * s, z + (a * s0 + c * c0) * s], 0.34 * s, 0xb9b4a8, 0.22 * s, 6).as(null); } };
/** 방파제 — 낚시 자리 옆으로 굽은 돌둑, 끝에 등대 */
function breakwater(k: Lit, p: Place, side: 1 | -1, color: number) {
  const pts = moleLine(p, side);
  for (let i = 0; i < 12; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0); k.solid.as("plaster").box(l + 0.4, 9, 4.2, fade(0x6f6b62, 0xbdb7a9, -1, 2), { p: [(x0 + x1) / 2, -2.4, (z0 + z1) / 2], r: [0, -Math.atan2(z1 - z0, x1 - x0), 0] }); for (let j = 0; j < 3; j++) { const t = j / 3, nx = -(z1 - z0) / l * side, nz = (x1 - x0) / l * side; tetra(k, x0 + (x1 - x0) * t + nx * 3.1, 0.1 + (j % 2) * 0.5, z0 + (z1 - z0) * t + nz * 3.1, 1.15, i * 2.1 + j); } }
  const [ex, ez] = pts[12]; set(k, ex, 2, ez, 0); lighthouse(k, color); set(k, 0, 0, 0, 0); return { x: ex, y: 12, z: ez };
}

/** 섬을 그리는 가장 먼 거리 · 그 앞에서 수평선 아래로 가라앉는 깊이(m) — 실제 바다처럼 먼 섬은 밑동부터 잠긴다. 가장 높은 섬(동해 앞바다의 바위산)보다 깊어 툭 사라지지 않는다 */
export const ISLE_FAR = 1750, horizonDip = (d: number) => { const k = Math.max(0, Math.min(1, (d - 1400) / (ISLE_FAR - 20 - 1400))); return 105 * k * k; };
export type Isle = { place: Place; root: T.Group; lamp: { x: number; y: number; z: number } | null; trees: T.Object3D[]; solid: T.Mesh | null; /** 벼랑 벽 — 낚시 쪽 비탈을 덮는 바위(crags). 없는 섬은 null */ wall: T.Mesh | null; /** 땅 — 멀면 4분의 1로 성기게 그린다(lite) */ land: T.Mesh; /** 가까운 모습 · 먼 모습 [그림, 가까이, 멀리] */ two: readonly (readonly [T.Mesh, T.BufferGeometry, T.BufferGeometry])[] };
/** 심해의 수정 — 벽의 턱과 산비탈에 무더기로 박는다(예전엔 고깔 하나씩이라 종이 세모로 보였고, 가파른 곳에서는 밑동이 허공에 떴다) */
function crystals(p: Place, k: Lit, ledges: readonly Ledge[], H: (x: number, z: number) => number) {
  const rnd = rngOf(p.seed * 419 + 7), BLUE = C(0x3fdcf5), VIO = C(0x8f78ff), PALE = C(0xe6fbff), LILAC = C(0xf0e6ff), put: [number, number][] = [];
  const grow = (x: number, y: number, z: number, size: number, n: number, out: number, lay: number) => { const v = rnd() < 0.38; put.push([x, z]); k.glow.add(crystal(size, n, out, lay, put.length * 1.37, v ? VIO : BLUE, v ? LILAC : PALE), "own", { p: [x, y, z] }); };
  const clear = (x: number, z: number, gap: number) => put.every(([a, b]) => Math.hypot(a - x, b - z) > gap);
  for (let t = 0; t < 400 && put.length < 11 && ledges.length; t++) { const l = ledges[Math.floor(rnd() * ledges.length)]; if (clear(l.x, l.z, 6.5)) grow(l.x, l.y - 0.15, l.z, 2.4 + rnd() * 3.2, 5 + Math.floor(rnd() * 3), l.out, 0.3 + rnd() * 0.45); }
  for (let t = 0, n = 0; t < 400 && n < 20; t++) { const a = rnd() * 6.28, d = p.r * (0.25 + rnd() * 0.72), x = Math.cos(a) * d, z = Math.sin(a) * d, y = H(x, z); if (y < 0.4 || !clear(x, z, 7)) continue; let low = y; for (let i = 0; i < 6; i++) low = Math.min(low, H(x + Math.cos(i * 1.047) * 0.9, z + Math.sin(i * 1.047) * 0.9)); grow(x, Math.max(low, y - 1.2), z, 2.2 + rnd() * 3.6, 4 + Math.floor(rnd() * 4), a, 0.12 + rnd() * 0.3); n++; }
}
/** 벼랑 턱 위의 덤불 — 사람 키를 아는 것이 붙어 있어야 벽이 얼마나 큰지 보인다. 이름이 bush 라 그리는 거리도 덤불과 같다 */
function perch(p: Place, lib: Map<string, Plant[]>, mat: T.Material, leaves: T.Material, ledges: readonly Ledge[]): T.InstancedMesh[] {
  const rnd = rngOf(p.seed * 523 + 3), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), s = new T.Vector3(), list: T.Matrix4[] = [];
  let vars = lib.get("bush"); if (!vars) { const made = PLANTS.bush(); lib.set("bush", vars = Array.isArray(made) ? made : [made]); }
  for (let t = 0; t < 260 && list.length < 46 && ledges.length; t++) { const l = ledges[Math.floor(rnd() * ledges.length)]; if (list.some((m) => Math.hypot(m.elements[12] - l.x, m.elements[14] - l.z) < 2.6 && Math.abs(m.elements[13] - l.y) < 2)) continue; const k = 0.9 + rnd() * Math.min(1.5, l.room * 0.45); list.push(M.clone().compose(v.set(l.x, l.y - 0.2, l.z), q.setFromAxisAngle(up, rnd() * 6.28), s.set(k, k * (0.8 + rnd() * 0.5), k))); }
  if (!list.length) return [];
  const g = vars[p.seed % vars.length], out: T.InstancedMesh[] = [], c = new T.Color();
  for (const [geo, mt] of [[g.wood, mat], [g.leaf, leaves]] as const) { if (!geo) continue; const m = new T.InstancedMesh(geo, mt, list.length); list.forEach((x, i) => { m.setMatrixAt(i, x); m.setColorAt(i, c.setRGB(0.86, 0.94, 0.9).multiplyScalar(0.78 + 0.3 * ((i * 0.618) % 1))); }); m.castShadow = false; m.receiveShadow = false; m.computeBoundingSphere(); m.name = "bush"; out.push(m); }
  return out;
}
/** 유리 돔 안의 열대우림(2026-12-31) — 가운데 이끼 바위 폭포, 돔 천장까지 닿는 큰 나무, 바닥을 덮는 넓은 잎. 예전엔 속이 비고 낮에 꺼진 조명 공 하나가 검게 떠 있었다 */
function rainforest(k: Lit, cx: number, r: number) {
  const rnd = rngOf(Math.round(cx * 7 + r * 31)), big = r > 12, G = [0x4f9a3a, 0x3f8433, 0x6bb045, 0x2f6e30], crown = (x: number, y: number, z: number, q: number, tone: number) => k.leaf.add(lumpy(q, 11 + Math.round(rnd() * 90), 1), (v) => (v.y > y + q * 0.25 ? G[(tone + 2) % 4] : G[tone % 4]), { p: [cx + x, y, z], s: [1.25, 0.72, 1.25] });
  const trees = big ? [[-7.2, 9.6, -2.2], [6.4, 10.4, 1.8], [1.2, 11.6, -6.4], [-2.6, 7.4, 6.2]] : [[-3.4, 6.4, -1.4], [3.2, 6.8, 1.6], [0.4, 5.2, 3.8]];
  trees.forEach(([x, h, z], n) => { k.solid.as("wood").rod([cx + x * 0.86, 0.4, z * 0.86], [cx + x, h, z], 0.42, 0x6b5138, 0.2, 6).as(null); for (let i = 0; i < (big ? 4 : 3); i++) { const a = i * 1.7 + n, d = i ? r * 0.13 : 0; crown(x + Math.cos(a) * d, h + (i ? -0.5 - rnd() * 0.9 : 0.5), z + Math.sin(a) * d, r * (0.13 + rnd() * 0.045), n + i); } for (let i = 0; i < 3; i++) { const a = i * 2.1 + n; k.leaf.rod([cx + x + Math.cos(a) * r * 0.14, h - 0.6, z + Math.sin(a) * r * 0.14], [cx + x + Math.cos(a) * r * 0.15, h - 2.6 - rnd() * 2, z + Math.sin(a) * r * 0.15], 0.05, 0x4c7a34, 0.03, 3); } });
  if (big) { for (const [x, y, z, q] of [[0.4, 1.6, 0.4, 3.4], [-1.6, 3.6, -0.8, 2.6], [1.5, 4.8, -1.4, 2.2], [2.9, 1.4, 1.9, 2]] as const) k.solid.as("rock").add(lumpy(q, 40 + Math.round(q * 9), 1), (v) => (v.y > y + q * 0.35 ? 0x6f9a48 : 0x77736a), { p: [cx + x, y, z] }).as(null); for (const [x, w] of [[0.1, 0.85], [1.35, 0.5]] as const) k.solid.as("paint").add(new T.CylinderGeometry(w, w * 1.35, 6.2, 7, 1, true, -1.2, 2.4), 0xeaf6f8, { p: [cx + x, 3, 1.7], r: [0.16, 0, 0] }).as(null); k.solid.as("window").cyl(3.6, 3.6, 0.14, 18, 0x3f93a0, { p: [cx + 0.6, 0.7, 4.6] }).as(null); }
  for (let i = 0, n = big ? 26 : 13; i < n; i++) { const a = i / n * 6.283 + rnd() * 0.3, d = r * (0.6 + rnd() * 0.28), h = 1 + rnd() * 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d; for (let j = 0; j < 4; j++) { const q = j * 1.571 + rnd(); k.leaf.add(new T.SphereGeometry(0.5, 4, 2), G[(i + j) % 4], { p: [cx + x + Math.cos(q) * h * 0.42, 0.7 + h * 0.62, z + Math.sin(q) * h * 0.42], r: [0, -q, 0.75], s: [h * 1.25, 0.1, h * 0.46] }); } }
  /* 천장의 작은 재배등과 바닥 둘레의 불빛 — 낮엔 눈에 안 띄고 밤엔 온실이 안에서 빛난다 */
  for (let i = 0, n = big ? 10 : 6; i < n; i++) { const a = i / n * 6.283; k.glow.ball(0.24, 0xfff0b8, { p: [cx + Math.cos(a) * r * 0.62, r * 0.7, Math.sin(a) * r * 0.62] }, 6); }
  k.glow.add(new T.TorusGeometry(r * 0.97, 0.1, 3, 20), 0xffe2a0, { p: [cx, 0.72, 0], r: [Math.PI / 2, 0, 0] });
}
function build(p: Place, ctx: { groundMat: T.Material; cragMat: T.Material; mat: T.Material; glow: T.Material; glass: T.Material; leaves: T.Material; /** 나무 전용 재질 — 여러 그루를 한 번에 그리는 것과 건물이 재질 하나를 나눠 쓰면 three 가 프레임마다 셰이더를 다시 고른다(28 ~ 42번) */ wood: T.Material; foliage: T.Material; lib: Map<string, Plant[]>; fine: boolean }): Isle {
  const root = new T.Group(); root.position.set(p.x, 0, p.z); root.name = p.key; const under: Shade[] = [], k: Lit = { solid: new Kit(), glow: new Kit(), leaf: new Kit() }, rnd = rngOf(p.seed * 313), H = (x: number, z: number) => placeHeight(p, p.x + x, p.z + z), fx = Math.cos(p.face), fz = Math.sin(p.face); let lamp: Isle["lamp"] = null;
  const trees = plants(p, ctx.lib, ctx.wood, ctx.foliage, under); root.add(...trees);
  const rim = (a: number) => { let r = p.r * 0.2; while (r < p.r * 1.4 && H(Math.cos(a) * r, Math.sin(a) * r) > 0.35) r += 1; return r; };
  const town = (n: number, r0: number, r1: number, spread: number, tall = 0, old = 0) => { for (let i = 0, t = 0; i < n && t < n * 12; t++) { const a = p.face + (rnd() - 0.5) * spread, r = rim(a) * (r0 + (r1 - r0) * rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r, y = H(x, z); if (y < 1.6 || y > 16) continue; set(k, x, y, z, -a + Math.PI / 2 + (rnd() - 0.5) * 0.4, 1.12); under.push([x, z, 6.0, 0.65]); const two = rnd() < tall; if (rngOf(i * 97 + p.seed)() < old) { const f = 1 + 4.6 / r, e = k.solid.base.elements; k.solid.base.elements[13] = k.glow.base.elements[13] = k.leaf.base.elements[13] = seatY(y, H(x * f, z * f), (u, v) => H(e[0] * u + e[8] * v + x, e[2] * u + e[10] * v + z)); cottage(k, i + p.seed); } else house(k, i + p.seed, two ? 2 : 1); i++; } set(k, 0, 0, 0, 0); };
  if (p.biome === "home" || p.biome === "harbor" || p.biome === "squid") {
    const r = rim(p.face) - 3; set(k, fx * r, 0.75, fz * r, -p.face); pier(k, PIER_LEN); set(k, 0, 0, 0, 0);
    town(p.biome === "harbor" ? 30 : p.biome === "home" ? 15 : 14, 0.42, 0.9, p.biome === "harbor" ? 3 : 2.3, 0.35);
    lamp = breakwater(k, p, 1, p.biome === "home" ? 0xf6f3ea : 0xd84a3a); if (moleSides(p).length > 1) breakwater(k, p, -1, 0xf6f3ea);
    /* 마을 앞 돌 부두 — 배 몇 척은 나무 부두 대신 이 벽에 나란히 댄다 */
    const line = quayLine(p.key), wharf = line && quay(k, line);
    if (line && wharf) {
      for (const [i, t] of line.fleet.entries()) { wharf(t, -2.5, 0.1, 1.32, i % 2 ? Math.PI : 0); moored(k, [0x3f9a82, 0xe0a43a, 0x4a5f9a][i], p.biome === "squid", i + 2 + Math.abs(Math.round(p.seed)) % 3, false); }
      if (p.biome === "harbor") { wharf(0.36, 3.4); market(k); wharf(0.66, 1.9, QUAY_Y, 1, Math.PI); derrick(k); }
      for (const [i, t] of (p.biome === "home" ? [0.16, 0.36] : [0.14, 0.24, 0.57, 0.78, 0.92]).entries()) { wharf(t, 2.2); gear(k, i); }
    }
    for (const [i, b] of pierBoats(p).entries()) { const s = b.side, d = r + b.out; set(k, fx * d - fz * s * 4.6, 0.1, fz * d + fx * s * 4.6, -p.face + (s > 0 ? 0.04 : Math.PI)); moored(k, [0x3f7fb8, 0xd9603f, 0x3f9a82, 0xe0a43a, 0x4a5f9a][i % 5], p.biome === "squid", i + Math.abs(Math.round(p.seed)) % 3, true); }
    for (const [i, b] of squidBoats(p).entries()) { set(k, b.x, 0.1, b.z, b.turn, 1.5); moored(k, [0x3f7fb8, 0x3f9a82][i % 2], true, i, false); }
    if (p.biome === "home") { const a = p.face - 0.36, q = rim(a) * 0.86, x = Math.cos(a) * q, z = Math.sin(a) * q, yb = H(x, z); set(k, x, yb, z, -a + Math.PI / 2, 1.35); under.push([x, z, 8.5, 0.5]); shop(k, yb); }
    quayLamps(k, p, p.biome === "harbor" ? [-0.84, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6, 0.84] : p.biome === "home" ? [-0.14, 0.14, 0.42] : [-0.65, -0.39, -0.13, 0.13, 0.39, 0.65], rim, H);
  }
  if (p.key === "brook") { const a = p.face, r = rim(a) * 0.62; set(k, Math.cos(a) * r, H(Math.cos(a) * r, Math.sin(a) * r) - 0.2, Math.sin(a) * r, -a + Math.PI / 2, 1.2); k.solid.ring(4.2, 0.55, 0xd2c8b4, { p: [0, 0, 0] }, 20, Math.PI).box(11, 0.5, 2.6, 0xe0d7c4, { p: [0, 4.4, 0] }).box(11, 0.8, 0.22, 0xcabfa9, { p: [0, 5, 1.2] }).box(11, 0.8, 0.22, 0xcabfa9, { p: [0, 5, -1.2] }); for (let i = 0; i < 6; i++) k.glow.ball(0.28, 0xffd58a, { p: [-5 + i * 2, 5.9, 1.2] }, 8); town(7, 0.5, 0.72, 2, 1); }
  if (p.key === "dumulmeori") { const r = rim(p.face) + 13; set(k, fx * r - fz * 22, 0.05, fz * r + fx * 22, 0.5, 1.35); const h = hullGeo({ len: 8, beam: 2.2, deck: 0.8, keel: 0.35, sheer: 0.5, sharp: 2, stern: 0.75 }); k.solid.add(h.shell, 0x7c5433).add(h.deck, 0xa87a4b).rod([0.3, 0.6, 0], [0.3, 7, 0], 0.11, 0x6b4a33); for (let i = 0; i < 5; i++) k.solid.box(3.4, 0.98, 0.06, i % 2 ? 0xe3cfa4 : 0xd6bf90, { p: [0.4, 2.3 + i, 0.1], r: [0, 0.35, 0] }).rod([-1.2, 2.8 + i, 0.7], [2, 2.8 + i, -0.5], 0.04, 0x8a6543); town(5, 0.5, 0.75, 2, 0, 1); set(k, 0, H(0, 0), 0, 0); { const sc = new T.Matrix4().makeScale(3.4, 3, 3.4); k.solid.base.multiply(sc); k.leaf.base.multiply(sc); k.solid.as("wood").cyl(0.34, 0.2, 2.2, 11, 0x5b4a3c, { p: [0, 1, 0] }).as(null); const c = new Cards(); broad(k.solid, c, [[0, 3.1, 0, 1.2], [1.2, 2.7, 0.3, 0.95], [-1.15, 2.75, -0.3, 0.95], [0.2, 2.6, 1.1, 0.9], [-0.1, 2.65, -1.1, 0.9]], 0.75, 40, rnd); k.leaf.add(c.build(), leaf(0x3c5223, 0x83994a)); under.push([0, 0, 8, 0.5]); } }
  if (p.key === "pond") { for (let i = 0; i < 46; i++) { const a = p.face + (rnd() - 0.5) * 1.7, r = p.r * (0.6 + rnd() * 0.65), x = Math.cos(a) * r, z = Math.sin(a) * r; if (H(x, z) > -0.2) continue; k.solid.cyl(0.8, 0.8, 0.06, 11, i % 3 ? 0x5f9a4a : 0x79b05a, { p: [x, 0.12, z], s: 0.7 + rnd() }); if (i % 4 === 0) k.solid.cone(0.34, 0.6, 7, 0xf7a8c0, { p: [x, 0.45, z] }); } const r = rim(p.face) - 2; set(k, fx * r, 0.2, fz * r, -p.face, 0.9); pier(k, 12); }
  if (p.key === "seomjin") { const own = rngOf(41), grove = new Cards(); for (let i = 0; i < 17; i++) { const a = i * 2.4 + own() * 0.7, r = p.r * (0.08 + 0.37 * Math.sqrt((i + 0.5) / 17)); bamboo(k.solid, grove, Math.cos(a) * r, Math.sin(a) * r, H, 10 + Math.floor(own() * 5), own); } k.leaf.add(grove.build(), leaf(0x1c3318, 0x466a2e)); town(4, 0.6, 0.8, 1.6, 0, 1); }
  if (p.biome === "valley" || p.key === "soyang") {
    // 개울 — 땅을 따라 굽이치는 한 줄의 물(물빛 유리처럼 하늘을 비춘다)과 양옆의 젖은 돌. 예전엔 빛나는 상자 26개가 흰 계단처럼 보였고 밤엔 켜졌다
    set(k, 0, 0, 0, 0); const a = p.face + 0.12, ca = Math.cos(a), sa = Math.sin(a), N = 40;
    const strip = (w0: number, w1: number, lift: number) => { const pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) { const t = i / N, r = p.r * (0.2 + 0.64 * t), side = Math.sin(t * 9.4 + p.r) * (2.2 + t * 3), cx = ca * r - sa * side, cz = sa * r + ca * side, hw = 0.75 + t * 0.7; for (const e of [w0, w1]) { const x = cx - sa * e * hw, z = cz + ca * e * hw; pos.push(x, H(x, z) + lift, z); } if (i) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
    k.solid.as("rock").add(strip(-2.1, -0.9, 0.12), 0x3f4436).add(strip(0.9, 2.1, 0.12), 0x3f4436).as("window").add(strip(-1, 1, 0.05), 0x1f3a40).as(null); if (p.key === "soyang") { set(k, 0, 0, 0, 0); town(4, 0.75, 0.92, 1.5, 0, 1); } }
  if (p.biome === "hall") { const x = 0, z = 0, y = H(0, 0); set(k, x, y, z, -p.face + Math.PI / 2); for (const [cx, r] of [[0, 15], [-19, 9.5], [19, 9.5]] as const) { const g = new T.Mesh(new T.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), ctx.glass); g.position.set(cx * Math.cos(p.face - Math.PI / 2), y - 0.2, cx * Math.sin(p.face - Math.PI / 2)); root.add(g); for (let i = 0; i < 8; i++) k.solid.add(new T.TorusGeometry(r, 0.13, 3, 18, Math.PI), 0xf4f6f4, { p: [cx, 0, 0], r: [0, i * Math.PI / 8, 0] }); for (const e of [0.3, 0.62]) k.solid.add(new T.TorusGeometry(r * Math.cos(e), 0.11, 3, 26), 0xf4f6f4, { p: [cx, r * Math.sin(e), 0], r: [Math.PI / 2, 0, 0] }); k.solid.cyl(r + 0.5, r + 0.5, 1.2, 30, 0xe6e0d2, { p: [cx, 0, 0] }); rainforest(k, cx, r); } set(k, 0, 0, 0, 0); }
  if (p.biome === "temple") { const a = p.face; for (const [da, rr, w, s] of [[0.1, 0.52, 11, 1.2], [-0.42, 0.62, 7, 1], [0.55, 0.6, 7, 1]] as const) { const r = rim(a + da) * rr, x = Math.cos(a + da) * r, z = Math.sin(a + da) * r; set(k, x, H(x, z) + 0.2, z, -(a + da) + Math.PI / 2, s); // 축대 — 큰 상자 하나 대신 뒤로 물러나는 세 단의 돌 축대 · 갓돌 · 가운데 돌계단
      k.solid.as("rock").box(w + 7, 3.2, 11.6, 0x8f8576, { p: [0, -5.6, 0.3] }).box(w + 6, 2.8, 10.8, 0x9e9483, { p: [0, -2.9, 0.1] }).box(w + 5, 1.9, 10, 0xaba190, { p: [0, -0.75, 0] }).as("plaster").box(w + 5.3, 0.28, 10.3, 0xc9c2b4, { p: [0, 0.12, 0] }).as("rock");
      for (let st = 0; st < 9; st++) k.solid.box(3, 0.34, 0.9, 0xb3aa98, { p: [0, -0.1 - st * 0.75, 5.4 + st * 0.62] }); k.solid.as(null);
      hanok(k, w, 5.4, 3); } const r = rim(a - 0.14) * 0.84, x = Math.cos(a - 0.14) * r, z = Math.sin(a - 0.14) * r; set(k, x, H(x, z), z, 0, 1.3); // 석탑 — 두 단 기단 위에 몸돌 · 얇고 넓은 지붕돌(아래가 어둡다)이 다섯 층, 꼭대기 상륜
      k.solid.as("rock").box(3.6, 0.7, 3.6, 0x9f998c, { p: [0, 0.25, 0] }).box(3, 0.9, 3, 0xaaa496, { p: [0, 1.05, 0] }).box(3.3, 0.18, 3.3, 0x9f998c, { p: [0, 1.58, 0] });
      for (let i = 0; i < 5; i++) { const y = 1.67 + i * 0.98, b = 1.5 - i * 0.2, rf = 2.55 - i * 0.3; k.solid.box(b, 0.72, b, 0xb7b1a4, { p: [0, y + 0.36, 0] }).box(rf, 0.12, rf, 0x6f6a60, { p: [0, y + 0.78, 0] }).box(rf * 0.96, 0.16, rf * 0.96, 0xc2bcae, { p: [0, y + 0.9, 0] }).box(rf * 0.6, 0.1, rf * 0.6, 0xb7b1a4, { p: [0, y + 1.02, 0] }); }
      k.solid.as("metal").cyl(0.07, 0.07, 1.4, 6, 0x5d5548, { p: [0, 7.1, 0] }); for (let i = 0; i < 4; i++) k.solid.cyl(0.2 - i * 0.03, 0.2 - i * 0.03, 0.08, 8, 0x5d5548, { p: [0, 6.7 + i * 0.25, 0] }); k.solid.as(null); for (let i = 0; i < 12; i++) { const b = a - 0.5 + i * 0.09, q = rim(b) * 0.95; k.glow.ball(0.3, [0xff8a70, 0xffd36b, 0x8fe0c0][i % 3], { p: [Math.cos(b) * q, H(Math.cos(b) * q, Math.sin(b) * q) + 2.6, Math.sin(b) * q] }, 8); } set(k, 0, 0, 0, 0); }
  if (p.biome === "ice") { const a = p.face + 0.5; for (let i = 0; i < 7; i++) { const r = p.r * 0.66 + (i % 2) * 8, b = a + i * 0.07, x = Math.cos(b) * r, z = Math.sin(b) * r; set(k, x, H(x, z) + 0.8, z, -b + Math.PI / 2, 1.15); k.solid.slab(7, 3, 4, 0.3, 0xd8402f, { p: [0, 1.6, 0] }).box(7.2, 0.2, 4.2, 0xf4f4f0, { p: [0, 3.2, 0] }); for (const s of [-2, 0, 2]) k.solid.cyl(0.14, 0.14, 1.6, 6, 0x777d84, { p: [s, -0.4, 1.4] }); for (const s of [-2, 0, 2]) k.glow.box(0.9, 0.8, 0.1, 0xfff0b8, { p: [s, 1.9, 2.02] }); } set(k, 0, 0, 0, 0); }
  // 벼랑 — 낚시 쪽 비탈에 턱이 지고 갈라진 벽을 덮는다(crags). 땅 높이는 그대로다
  const sk0 = { ...SKIN[p.biome], ...WALL_OF[p.key] }, icy = p.biome === "ice", snowy = p.key === "hwacheon", crag = cragWall(p, ctx.fine, { rock: C(sk0.rock), dark: C(sk0.dark), moss: icy || snowy ? C(0xffffff) : p.biome === "abyss" ? C(sk0.rock).multiplyScalar(1.25) : C(sk0.low).multiply(new T.Color(0.74, 0.46, 0.62)), deep: icy ? C(0x2a7fb8) : C(sk0.dark).multiplyScalar(0.3), top: icy || snowy ? C(0xffffff) : p.biome === "abyss" ? C(sk0.low) : C(sk0.low).lerp(C(sk0.high), 0.35).multiply(new T.Color(0.74, 0.46, 0.62)), mossy: icy || snowy ? 1 : p.biome === "abyss" ? 0.35 : 0.85 });
  if (p.biome === "abyss" && crag) crystals(p, k, crag.ledges, H);
  if (p.key === "sanriver") for (const [da, dr, h, w] of [[0.13, -13, 8, 2.7], [0.21, -10, 15, 4], [0.3, -12, 6.5, 2.5]] as const) { // 물 위의 세 봉우리 — 벽 바로 앞, 낚시 자리 가운데에서 50m 넘게 떨어져 있다(보이기만 하고 부딪치지 않는다 — 촛대바위와 같다)
    const a = p.face + da, r = p.r + dr, g = new T.CylinderGeometry(w * 0.42, w * 0.9, h + 12, 16, 16), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const y = q.getY(j), t = y / (h + 12) + 0.5, k2 = (0.7 + 0.62 * noise2(q.getX(j) * 0.3 + dr, y * 0.14 + q.getZ(j) * 0.3, 71)) * (0.93 + 0.14 * noise2(Math.floor(y / 1.5) * 1.7, dr, 72)) * (1 + 0.22 * Math.sin(t * 7 + dr)) * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.74) / 0.262) ** 2)) /* 꼭대기는 둥글게 — 고깔로 보였다 */; q.setX(j, q.getX(j) * k2); q.setZ(j, q.getZ(j) * k2); }
    g.computeVertexNormals(); const lo = C(sk0.dark), hi = C(sk0.rock), grass = C(sk0.low).multiply(new T.Color(0.7, 0.5, 0.6)); k.solid.as("rock").add(g, (v, n) => (n.y > 0.5 && v.y > h * 0.1 ? grass : lo.clone().lerp(hi, Math.max(0, Math.min(1, 0.25 + noise2(v.x * 0.5, v.y * 0.9, 4) * 0.9)))), { p: [Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r] }).as(null);
  }
  if (snowy) { // 얼어붙은 폭포 — 벼랑 틈에 얼어붙은 물 한 장. 세로 가락이 이어지고 아래로 갈수록 퍼지며 밑단은 고드름처럼 들쭉날쭉하다
    const nu = 34, nv = 19, pos: number[] = [], idx: number[] = [], blue = C(0x6fb3d3), white = C(0xf4fbff), up = 17;
    const rim = (a: number, h: number) => { let r = p.r; while (r > 6 && H(Math.cos(a) * r, Math.sin(a) * r) < h) r -= 0.4; return r; };
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
      const t = v / nv, s = (u / nu) * 2 - 1, wide = 0.062 + 0.05 * (1 - t) ** 1.4, a = p.face + 0.17 + s * wide + 0.012 * Math.sin(t * 5), edge = Math.max(0, 1 - Math.abs(s) ** 3), y = -1.2 + (up + 1.2 + 1.4 * noise2(s * 3, 1, 85)) * t, cord = noise2(s * 9 + 20, t * 0.9, 81), fine = noise2(s * 26 + 60, t * 2.4, 82), step = 0.8 * Math.abs(Math.sin(t * 9 + noise2(s * 2, 2, 86) * 2));
      const r = rim(a, Math.max(0.2, y)) - 1.5 + edge * (3.4 + 2.2 * cord + 0.9 * fine + step + 1.6 * (1 - t)); pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal, mid = (nv >> 1) * (nu + 1) + (nu >> 1); if (N.getX(mid) * Math.cos(p.face) + N.getZ(mid) * Math.sin(p.face) < 0) { for (let k2 = 0; k2 < idx.length; k2 += 3) [idx[k2 + 1], idx[k2 + 2]] = [idx[k2 + 2], idx[k2 + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    k.solid.add(g, (q) => { const n = noise2(q.y * 0.35, Math.atan2(q.z, q.x) * 120, 84), m = noise2(Math.atan2(q.z, q.x) * 330, q.y * 0.12, 87); return blue.clone().lerp(white, Math.max(0, Math.min(1, n * 0.5 + m * 0.75))); });
  }
  if (p.biome === "cliff" || p.biome === "reef" || p.biome === "basalt") { // 물에서 솟은 촛대바위 — 멀리서 알아보는 윤곽
    for (let i = 0; i < 4; i++) { const a = p.face + (i < 2 ? -1 : 1) * (0.75 + i * 0.22), r = p.r + 22 + i * 9, x = Math.cos(a) * r, z = Math.sin(a) * r, h = (p.biome === "cliff" ? 30 : 15) * (0.5 + rnd() * 0.6), w = 4 + rnd() * 4, sk = SKIN[p.biome]; const g = new T.CylinderGeometry(w * 0.42, w, h + 14, 18, 14), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const y = q.getY(j), band = 0.86 + 0.26 * noise2(Math.floor((y + 60) / 2.6) * 1.7, i * 3.1, 33), k2 = (0.72 + 0.6 * noise2(q.getX(j) * 0.35 + i * 9, y * 0.16 + q.getZ(j) * 0.35, 60 + i)) * band, lean = (y + (h + 14) / 2) * (noise2(i, 7, 5) - 0.5) * 0.18; q.setX(j, q.getX(j) * k2 + lean); q.setZ(j, q.getZ(j) * k2); } /* 켜켜이 쌓인 층(단마다 굵기가 다르다)과 살짝 기운 몸 — 매끈한 원통으로 보이지 않게 */ g.computeVertexNormals(); k.solid.as("rock").add(g, (v, n) => (n.y > 0.55 && v.y > h * 0.4 ? C(sk.low).multiply(new T.Color(0.7, 0.45, 0.6)) : C(sk.dark).lerp(C(sk.rock), Math.max(0, Math.min(1, noise2(v.x, v.y * 0.5, 4) + v.y / h * 0.3)))), { p: [x, h / 2 - 7, z] }).as(null); }
  }
  if (p.biome === "cape") { // 폴스만 — 탁자산 벽 · 케이프포인트는 벼랑 재질로 따로 한 덩어리(멀리서도 늘 그린다)
    const made = cape(p, k, ctx.fine, (x, y, z, ry, s) => set(k, x, y, z, ry, s), (c, i) => moored(k, c, false, i, true)); lamp = made.lamp; const g = mergeGeometries(made.rocks, false), m = new T.Mesh(g, ctx.cragMat); for (const r of made.rocks) r.dispose(); m.name = "cape"; m.receiveShadow = true; root.add(m);
  }
  const land = ground(p, ctx.groundMat, ctx.fine, under, crag?.sink); root.add(land); let wall: T.Mesh | null = null;
  if (crag) { wall = new T.Mesh(crag.geo, ctx.cragMat); wall.name = "crag"; wall.receiveShadow = true; root.add(wall); if (!icy && p.biome !== "abyss") { const b = perch(p, ctx.lib, ctx.wood, ctx.foliage, crag.ledges); trees.push(...b); root.add(...b); } }
  let solidMesh: T.Mesh | null = null;
  for (const [kit, mat] of [[k.solid, ctx.mat], [k.glow, ctx.glow], [k.leaf, ctx.leaves]] as const) if (!kit.empty()) { const m = kit.mesh(mat); m.receiveShadow = kit === k.solid; if (kit === k.solid) solidMesh = m; root.add(m); }
  const two = [[land, land.geometry, liteGrid(land.geometry, ctx.fine ? 60 : 40, ctx.fine ? 128 : 84)] as const, ...trees.flatMap((o) => { const m = o as T.Mesh; return m.isMesh && m.material === ctx.wood ? [[m, m.geometry, lite(m.geometry, 0.5)] as const] : []; })];
  return { place: p, root, lamp, trees, solid: solidMesh, wall, land, two };
}
/** 덤불 · 갈대 · 바위를 그리는 거리(물가에서, m) — 작아서 이 밖에선 몇 점도 안 되는데 삼각형은 섬 소품의 3할이었다(2026-12-18 측정).
 *  섬 가운데가 아니라 물가에서 잰다 — 갈대밭 늪 · 바위섬은 물가 가까이 와도 가운데가 멀어 통째로 사라질 수 있다. 큰 나무는 예전처럼 가운데에서 760m */
const REACH: Record<string, number> = { bush: 300, reed: 400, rock: 450 };
/** 벼랑 벽을 그리는 거리(물가에서, m) — 그 밖에선 턱과 틈이 한 점보다 작아 밑의 비탈만 그린다 */
const CRAG_REACH = 620;
/** 물에 비친 그림 — 작은 것은 물가 150m, 나무는 450m 안의 섬만 비친다(비친 그림은 화면의 0.45배라 그 밖에선 몇 점이다) */
const MIRROR_REACH = { small: 150, tree: 450 };
/** 이 거리(물가에서, m) 밖의 섬은 땅과 나무 줄기를 성긴 모습으로 그린다(2026-12-30) — 0.5m 가 세 점이 안 되는 거리다 */
export const LITE_AT = 220;
/** 등대 회전 빠르기 — 바다 시계(2시간) 한 바퀴에 정수 번(모든 폰이 같은 방향을 비춘다) */
const BEAM_SPIN = loopRate(0.55);
export function makeIslands(fine: boolean) {
  const groundMat = makeGround(), cragMat = makeGround(true), mat = dress(solid(), "isle"), leaves = leafMat(fine), wood = dress(solid(), "isle"), foliage = leafMat(fine), glow = dress(new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0 }), "isle-glow", lit(0)), glass = glassMat({ color: 0xbfeaf0, opacity: 0.32 }, "isle-glass"), lib = new Map<string, Plant[]>();
  const root = new T.Group(), isles = PLACES.map((p) => build(p, { groundMat, cragMat, mat, glow, glass, leaves, wood, foliage, lib, fine })); for (const i of isles) root.add(i.root);
  /* 등대 회전 광선 + 불빛 광휘 — 방파제 등대(isle.lamp)마다 밤 · 노을에 바다를 비춘다 */
  const beamU = { uA: { value: 0 } }, haloU = { uA: { value: 0 } };
  const beamGeo = new T.CylinderGeometry(0.42, 7.6, 46, 24, 1, true); beamGeo.translate(0, -23, 0); beamGeo.rotateZ(Math.PI / 2 - 0.055);
  const beamMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: beamU,
    vertexShader: `varying vec2 vU; varying vec3 vN,vV; void main(){ vU=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vN,vV; uniform float uA; void main(){ float d=1.-vU.y; float edge=pow(abs(dot(normalize(vN),normalize(vV))),1.7); float a=pow(max(0.,1.-d),1.85)*smoothstep(0.,.06,d)*edge*uA*.34; gl_FragColor=vec4(1.,.82,.44,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const haloGeo = new T.SphereGeometry(1.55, 12, 8);
  const haloMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: haloU,
    vertexShader: `varying vec3 vN,vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN,vV; uniform float uA; void main(){ float f=pow(max(0.,dot(normalize(vN),normalize(vV))),2.6); gl_FragColor=vec4(1.,.86,.52,f*uA*.72);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const beams: T.Group[] = [];
  for (const i of isles) {
    if (!i.lamp) continue;
    const g = new T.Group(); g.position.set(i.lamp.x, i.lamp.y, i.lamp.z); g.visible = false;
    const a = new T.Mesh(beamGeo, beamMat), b = new T.Mesh(beamGeo, beamMat), h = new T.Mesh(haloGeo, haloMat);
    b.rotation.y = Math.PI; a.renderOrder = b.renderOrder = h.renderOrder = 16;
    g.add(a, b, h); i.root.add(g); beams.push(g);
  }
  return { root, isles, setNight(n: number, seaT = 0, rain = 0) { glow.emissiveIntensity = 0.12 + n * 2.1; const k = Math.max(0, Math.min(1, (n - 0.16) / 0.54)); beamU.uA.value = k * (1 + rain * 0.45); haloU.uA.value = k; const on = k > 0.01; for (let j = 0; j < beams.length; j++) { const g = beams[j]; g.visible = on; if (on) g.rotation.y = seaT * BEAM_SPIN + j * 1.9; } }, /** near = 나무 · 풀을 그리는 거리 몫(느린 기기는 줄인다) */ horizon(x: number, z: number) { for (const i of isles) { if (!i.root.visible) continue; const y = -horizonDip(Math.hypot(i.place.x - x, i.place.z - z)); if (Math.abs(y - i.root.position.y) > 0.02) i.root.position.y = y; } }, cull(x: number, z: number, near = 1) { for (const i of isles) { const d = Math.hypot(i.place.x - x, i.place.z - z); i.root.visible = d < ISLE_FAR; const shore = d - i.place.r; { const far = shore > LITE_AT; for (const [m, g, l] of i.two) m.geometry = far ? l : g; } if (i.solid) i.solid.castShadow = fine && shore < 70; if (i.wall) { i.wall.visible = shore < CRAG_REACH; } /* 벽은 그림자를 드리우지 않는다 — 그림자 그림의 한 칸이 벽의 턱보다 커서 해가 낮으면 세로 줄무늬가 졌다. 턱 밑 어둠은 벽의 색에 새겨 둔다 */ for (const t of i.trees) { const r = REACH[t.name]; t.visible = r ? shore < r * near : d < (t.name === "column" || t.name === "berg" ? 1100 : 760) * near; } } },
    /** 물에 비친 그림을 그리는 동안 먼 섬의 나무 · 풀을 잠깐 끈다(MIRROR_REACH). 끈 것을 돌려준다 — 그린 뒤 다시 켠다 */
    thin(x: number, z: number, swap?: Swap) { const off: T.Object3D[] = []; for (const i of isles) { if (!i.root.visible) continue; if (swap) for (const [m, , l] of i.two) if (m.geometry !== l) swap.put(m, l); if (swap && i.solid) swap.want(i.solid, 0.3); if (swap && i.wall?.visible) swap.want(i.wall, 1.4); const shore = Math.hypot(i.place.x - x, i.place.z - z) - i.place.r; if (shore < MIRROR_REACH.small) continue; for (const t of i.trees) if (t.visible && (REACH[t.name] || shore > MIRROR_REACH.tree)) { t.visible = false; off.push(t); } } return off; } };
}
