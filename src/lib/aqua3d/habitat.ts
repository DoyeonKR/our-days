import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WORLD, clamp, tankTall } from "./world.ts";
import { asset } from "../base.ts";
import { LAND_SHADE_GLSL, landShadeUniforms, type LandShade } from "./landshadow.ts";
import { CAUSTIC_GLSL, SUN_DIR, WATER_LIGHT, WAVE_GLSL, bindWater, waterLit, waterMaps } from "./waterlight.ts";
import { caveReach, frontFace, reefGeometry, reefReach, ridgeGeometry, type ReefSpec, type RidgeRock } from "./reef.ts";
import { makeCliffKeeper, type CliffKeeper } from "./cliffkeeper.ts";
import { makeSeaside } from "./seaside.ts";
import { shoreLitter } from "./shoreline.ts";
import { SEA_EXT, seaAxes } from "./tiers.ts";
import { DOME_TIER, TUNNEL_H, TUNNEL_R, TUNNEL_SKIN, TUNNEL_TIER, tankDeep } from "./tunnel.ts";
import { bubbleStream } from "./bubbles.ts";
import {sampledBed,seabedRelief} from './seabed.ts';

type Theme = { water: number; top: number; sand: number; rock: number; foliage: number; accent: number; density: number; wood: boolean };
export const HABITAT_THEMES: readonly Theme[] = [
  { water: 0x0d546e, top: 0x4db8d4, sand: 0xd4c8a6, rock: 0x627370, foliage: 0x488a52, accent: 0x82a356, density: 38, wood: false },
  { water: 0x0a495c, top: 0x3ea6b8, sand: 0xd8cca6, rock: 0x4b6463, foliage: 0x3e7844, accent: 0x9c6d4d, density: 95, wood: false },
  { water: 0x0c4c63, top: 0x44a6bd, sand: 0xc8bc94, rock: 0x546260, foliage: 0x4a8254, accent: 0x859c58, density: 70, wood: true },
  { water: 0x0a4b6e, top: 0x44b0cf, sand: 0xd9d2b4, rock: 0x4e6473, foliage: 0x3e7452, accent: 0x568452, density: 70, wood: false },
  { water: 0x073459, top: 0x2a86b3, sand: 0x98a4a8, rock: 0x344f63, foliage: 0x357c82, accent: 0x5ea2bd, density: 64, wood: false },
  { water: 0x094769, top: 0x3ba6c9, sand: 0xd4ccb0, rock: 0x6c807a, foliage: 0x3b8678, accent: 0x9bb274, density: 68, wood: true },
  { water: 0x0f5d80, top: 0x54c6e0, sand: 0xe6cdb6, rock: 0x7a6266, foliage: 0xd0705e, accent: 0xf0a070, density: 110, wood: false },
  { water: 0x062447, top: 0x1e6699, sand: 0x8697a6, rock: 0x2c4257, foliage: 0x2b8f8a, accent: 0x5fe0d0, density: 90, wood: false },
  { water: 0x0a3a72, top: 0x3f9fe0, sand: 0xdcd6d6, rock: 0x566a8c, foliage: 0x8e86db, accent: 0xf2d27a, density: 120, wood: false },
  // 10 해저 터널 · 11 심연 돔 궁전(2026-11-11) — 그림은 9단계 것을 쓰고(배경 그림 파일은 9장뿐) 물빛만 다르다
  { water: 0x083f63, top: 0x3fa8cf, sand: 0xd9d0b4, rock: 0x485f6e, foliage: 0x3c9186, accent: 0x7fe3ff, density: 120, wood: false },
  { water: 0x04204f, top: 0x2470c8, sand: 0x9496b0, rock: 0x383e63, foliage: 0x5654b5, accent: 0xffd77a, density: 130, wood: false },
];
/** 배경 그림 파일은 9장 — 그 위 단계는 9 를 쓴다 */
export const TANK_ART_MAX = 9;
const random = (n: number) => { const x = Math.sin(n * 127.13 + 31.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a: number, b: number, n: number) => { const t = clamp((n - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The center remains low and open; planting banks rise at the sides/back. */
/** beach — false(없음) · true(8 · 9단계, 가운데부터) · "hall"(10 · 11단계 — 가운데 터널 · 돔 밖에서부터) */
export function substrateHeight(x: number, z: number, tier: number, beach: boolean | "hall" = false): number {
  const bank = smooth(2.3, 4.8, Math.abs(x)) * (.19 + .05 * clamp(tier, 1, 6));
  const back = smooth(.5, 2.9, -z) * (.14 + .05 * tier);
  const base = Math.max(WORLD.floor+.005,WORLD.floor + .025 + bank + back + .012 * Math.sin(x * 3 + z) * Math.sin(z * 4)+seabedRelief(x,z,tier));
  if (!beach) return base;
  const p = beachProfile(x - beachShift(z), beachStart(beach));
  let h = p > 0 ? base + (BEACH_TOP + .05 * Math.sin(z * 1.7 + x * 2.1) * p - base) * p : base;
  // 바깥 확장 해변(x > 5)의 앞쪽 가장자리는 앞유리 단면(z = 3)에서 수직 지층 벽으로 잘리지 않게
  // 완만한 해변 곡선으로 수면 아래(4.35)까지 내려가 얕은 바다 · 파도 거품과 자연스럽게 이어진다
  if (x > 5) {
    const outK = smooth(5.0, 5.65, x);
    const frontRim = 1.82 + 0.12 * Math.sin((x - 5.0) * 1.15) - Math.max(0, x - 8.35) * 0.45;
    if (z > frontRim) {
      const f = smooth(frontRim, 2.95, z);
      const slopeH = BEACH_TOP + (4.35 - BEACH_TOP) * f;
      h = h + (Math.min(h, slopeH) - h) * outK;
    }
  }
  return h;
}
/* 모래사장(2026-11-15) [사용자: "심해대 수족관 부터는 경사를 두어서 우측 끝으로 얕아지는 경사를 만들어 우측에 모래사장을 두자 그래서 거기에서 포유류들이 쉬게하자"]
 *  8단계(심해 대수족관)부터 바닥이 오른쪽으로 갈수록 올라와 수면 위로 나온 모래사장이 된다. 좌표는 수조 root 안(넓히기 전) — x 1.2 에서 시작해(터널 · 돔은 가운데 반지름 .9 안이라 안 겹친다)
 *  4.3 에서 수면 위(5.56)로 올라선 뒤 끝까지 평평하다. 오목한 모양(아래는 가파르고 위로 갈수록 완만한 해변). 포유류는 바위 대신 여기서 쉬고(fishstep 의 beach), 다른 물고기는 물가(shoreX) 안쪽에서만 헤엄친다 */
export const BEACH_TIER = 8;
/** 모래사장 꼭대기(root 안 높이) — 수면(5.56)보다 조금 위 */
export const BEACH_TOP = 5.82;
/** 해변 폭 절반(2026-11-22 [사용자: "해변절벽이 수조에 거의 반 차지하는 것 같아 불편해 해변은 지금의 절반으로 줄이자"]) — 예전 8 · 9단계는 가운데(0)부터 오른쪽 끝(5)까지 수조의 절반,
 *  10 · 11단계는 1.2 부터(38%)였다. 이제 2.5 · 3.1 부터(25% · 19%). 폭을 줄이면 물가가 41°로 가팔라져서(beach.test 25° 규칙), 물속 둑을 짧고 높게(0.5 · 턱 5.35 — 수면 5.56 바로 밑) 올리고 물가 위 오르막(→ X1)은 그대로 완만하게 둔다(물가 15 ~ 22°). 쉼터(4.65)는 꼭대기에 남는다 */
export const BEACH_X0 = 2.55, BEACH_X0_OPEN = 2.15, BEACH_X1 = 4.4, BEACH_X1_OPEN = 4.25;
/** 모래사장 종류 — 8 · 9단계는 가운데부터 넓게(덜 가파르게), 10 · 11단계는 가운데 터널 · 돔(반지름 .9 안) 밖에서부터 */
export const hasBeach = (tierInput: number): boolean | "hall" => Math.round(tierInput) >= 10 ? "hall" : Math.round(tierInput) >= BEACH_TIER;
export const beachStart = (beach: boolean | "hall") => beach === "hall" ? BEACH_X0 : BEACH_X0_OPEN;
/** 완만한 해변(2026-11-18 [사용자: "경사를 완만하게 하고 해변을 사용자가 더 편하게 볼 수 있게"]) — 예전엔 바닥에서 꼭대기까지 한 곡선이라 물가가
 *  60° 넘는 벽이었다. 실제 해변처럼 물속은 짧은 둑(x0 → x0 + BEACH_BANK)으로 얕은 턱(BEACH_SHELF 높이)까지 올라오고, 물가 둘레는 그 턱에서
 *  꼭대기까지 넓고 완만하게(턱 → X1) 오른다. 반환은 바닥 → 꼭대기 사이의 몫(0 ~ 1) */
export const BEACH_BANK = 0.45, BEACH_SHELF = 5.35;
/** 해변은 뒤쪽 오른편 — 앞유리 쪽으로 올수록 물가가 오른쪽으로 물러나 앞유리 앞엔 물만 남는다. 앞에서 보면 물 너머로 오르는 모래사장이 보인다
 *  (2026-12-02 [사용자: "해변쪽좀 어떻게 개선할 수 없을까 ? 너무 좁아터진 느낌이야 애들이 다 엉키고"] — 건조 모래 평지를 넓히고 z 0.45 까지 유지해 개체들이 여유롭게 퍼진다) */
export const BEACH_Z0 = 0.45, BEACH_ZK = 1.25;
/** 해변 바깥 확장(2026-12-21 [사용자: "수조에 해변이 너무 비좁을 것 같아"]) — 물속 공간(-5 ~ shore)은 그대로 두고, 건조 모래사장을 수조 오른쪽 바깥 모래톱 쪽으로 넓힌다(3.2 → 8.4, 약 2.9배).
 *  BEACH_RIGHT_X 는 동물 산책 · 쉼터의 오른쪽 끝(root 안), BEACH_MESH_X 는 평탄 모래 그물의 끝(그 너머는 seaside 모래톱이 바다로 낮아진다) */
export const BEACH_RIGHT_X = 8.4, BEACH_MESH_X = 9.2;
export const beachShift = (z: number) => Math.max(0, z - BEACH_Z0) * BEACH_ZK;
const SHELF_SHARE = (BEACH_SHELF - WORLD.floor) / (BEACH_TOP - WORLD.floor);
export function beachProfile(x: number, x0 = BEACH_X0): number {
  const xa = x0 + BEACH_BANK;
  if (x <= x0) return 0;
  if (x < xa) { const e = (x - x0) / BEACH_BANK; return SHELF_SHARE * e * e * (3 - 2 * e); }
  const x1 = x0 >= BEACH_X0 ? BEACH_X1 : BEACH_X1_OPEN, e = clamp((x - xa) / (x1 - xa), 0, 1);
  return SHELF_SHARE + (1 - SHELF_SHARE) * (1 - (1 - e) ** 1.35);
}
/** 높이 y(root 안)의 물가 — 모래가 y 보다 높아지기 시작하는 가로 위치(root 안). 경사 아래면 BEACH_X0, 꼭대기 위면 5 */
/** 2026-11-20 — 예전엔 경사 아래를 늘 BEACH_X0 으로 돌려주고 그 위는 x0 부터 찾았다. 앞쪽(z 가 클수록)은 해변이 beachShift 만큼 오른쪽에서 시작해서,
 *  바닥 높이에 붙은 물고기는 높이가 바닥 굴곡을 넘나들 때마다 물가가 x0 ↔ 해변 시작(최대 4.5 차이)으로 튀었다 — 길 전체를 물가에 맞춰 줄이므로
 *  9단계 심해어(샛비늘치 · 도끼고기 · 쏘가리 · 꺽지)가 한 프레임에 몸길이 몇 배를 순간 이동했다(초당 몸길이 60 ~ 100). 이제 해변이 실제로 시작하는 자리부터 찾는다 */
export function shoreLocal(y: number, z = 0, beach: boolean | "hall" = true): number {
  const x0 = Math.min(5, beachStart(beach) + beachShift(z));
  if (y <= substrateHeight(x0, z, 6, beach)) return x0;
  if (y >= substrateHeight(5, z, 6, beach)) return 5;
  let lo = x0, hi = 5;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (substrateHeight(mid, z, 6, beach) < y) lo = mid; else hi = mid; }
  return lo;
}

/** 이음새 없는 값 잡음(0~1) — 타일이 반복돼도 줄이 안 보인다 */
function tileNoise(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells, y = v * cells, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const at = (i: number, j: number) => random(((i + cells) % cells) + ((j + cells) % cells) * cells * 1.37 + seed * 91.7);
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
}

/** 텍스처 픽셀은 모듈에 한 번만 굽는다 — 탭을 오갈 때마다 수조가 새로 열리며 512² 잡음을 다시 계산했다(2026-11-05).
 *  텍스처 객체는 매번 새로 만든다(수조를 닫으면 지우므로). 같은 배열을 여러 텍스처가 읽기만 한다. */
const pixelCache = new Map<string, { color: Uint8Array; height: Uint8Array }>();
function cachedPixels(key: string, bake: () => { color: Uint8Array; height: Uint8Array }) {
  let px = pixelCache.get(key);
  if (!px) { px = bake(); pixelCache.set(key, px); }
  return px;
}
function dataMaps(px: { color: Uint8Array; height: Uint8Array }, size: number) {
  const map = new T.DataTexture(px.color, size, size), bump = new T.DataTexture(px.height, size, size);
  map.colorSpace = T.SRGBColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; }
  return { map, bump };
}

/** 모래 — 잔물결 · 색이 다른 낟알 · 작은 조약돌과 조개 조각. 회색 잡음 한 겹이면 시멘트처럼 보였다 */
export function sandMap(size = 512) {
  return dataMaps(cachedPixels(`sand/${size}`, () => bakeSand(size)), size);
}
function bakeSand(size: number) {
  const color = new Uint8Array(size * size * 4), height = new Uint8Array(color.length);
  const hs = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, grain = random(x + y * size), fine = random(x * 3.1 + y * size * 1.7 + 11);
    const patch = tileNoise(u, v, 5, 1) * .55 + tileNoise(u, v, 13, 2) * .45;
    // 해저 조류 모래 물결 능선 강화 — 실제 바닷속 모래 바닥처럼 입체적인 리플
    const ripple = Math.pow(Math.sin((v * 8 + tileNoise(u, v, 4, 3) * 2.2) * Math.PI * 2) * .5 + .5, 1.35);
    const tone = .68 + patch * .18 + ripple * .15 + (grain - .5) * .22;
    // 낟알마다 살짝 다른 색 — 따뜻한 산호모래 · 석영 · 짙은 광물
    const warm = fine - .5, dark = grain < .024 ? .48 : 1, bright = grain > .985 ? 1.26 : 1;
    const i = (y * size + x) * 4;
    color[i] = clamp(tone * (1 + warm * .14) * dark * bright, 0, 1) * 255;
    color[i + 1] = clamp(tone * (1 + warm * .04) * dark * bright, 0, 1) * 255;
    color[i + 2] = clamp(tone * (1 - warm * .14) * .96 * dark * bright, 0, 1) * 255;
    color[i + 3] = 255;
    hs[y * size + x] = ripple * .48 + grain * .20 + patch * .14;
  }
  // 작은 돌 · 조개 조각 — 타일 경계를 넘어가도 이어지게 감는다
  for (let n = 0; n < 150; n++) {
    const cx = random(n * 3.3 + 5) * size, cy = random(n * 7.7 + 9) * size, r = 2 + random(n + 3) ** 2 * 7, flat = .6 + random(n + 21) * .4;
    const shade = .34 + random(n * 1.9 + 2) * .62, tint = random(n + 77) - .5, rot = random(n + 15) * 6.28, cos = Math.cos(rot), sin = Math.sin(rot);
    const R = Math.ceil(r);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const a = (dx * cos + dy * sin) / r, b = (dy * cos - dx * sin) / (r * flat), d = a * a + b * b;
      if (d > 1) continue;
      const px = (Math.round(cx) + dx + size) % size, py = (Math.round(cy) + dy + size) % size, i = (py * size + px) * 4;
      const dome = Math.sqrt(1 - d), lit = shade * (.68 + dome * .4 + (b < 0 ? .1 : -.07));
      color[i] = clamp(lit * (1 + tint * .25), 0, 1) * 255; color[i + 1] = clamp(lit, 0, 1) * 255; color[i + 2] = clamp(lit * (1 - tint * .25), 0, 1) * 255;
      hs[py * size + px] = .5 + dome * .5;
    }
  }
  for (let k = 0; k < hs.length; k++) { const i = k * 4; height[i] = height[i + 1] = height[i + 2] = hs[k] * 255; height[i + 3] = 255; }
  return { color, height };
}

/** 모래 단면(2026-11-18 [사용자: "어항 해변가도 실제와 비슷한 퀄리티를 줘"]) — 모래사장을 앞유리가 자른 면. 예전엔 바닥 모래 무늬를 세로로 늘여 붙여
 *  늘어진 결의 벽으로 보였다. 실제 수족관 단면처럼 가로 지층(고운 모래 · 굵은 모래 · 자갈 줄 · 짙은 진흙 띠)이 물결치며 쌓인다. 가로로 이어지게 감는다 */
export function strataMap(size = 256) {
  return dataMaps(cachedPixels(`strata/${size}`, () => bakeStrata(size)), size);
}
function bakeStrata(size: number) {
  const color = new Uint8Array(size * size * 4), height = new Uint8Array(color.length);
  // 띠 여섯 — [두께 비율, 밝기, 따뜻함, 자갈 비율]
  const bands = [[.24, .8, .05, .03], [.1, .72, .08, .22], [.18, .83, .04, .02], [.05, .64, .1, .06], [.27, .78, .06, .05], [.16, .73, .03, .28]];
  const total = bands.reduce((a, b) => a + b[0], 0);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, grain = random(x + y * size * 1.13 + 7), fine = random(x * 2.7 + y * size * .9 + 3);
    // 경계가 가로로 물결친다(가로로만 감기는 잡음)
    const wave = (tileNoise(u, .37, 6, 4) - .5) * .06 + (tileNoise(u, .71, 17, 5) - .5) * .02;
    const v = (y / size + wave + 1) % 1; let t = v * total, k = 0;
    while (k < bands.length - 1 && t > bands[k][0]) { t -= bands[k][0]; k++; }
    const [th, lum, warm, grav] = bands[k], edge = Math.min(t, th - t) / th;
    const soft = .94 + .06 * Math.min(1, edge * 6);
    const pebble = grain < grav * .35 ? (fine < .5 ? .55 : 1.3) : 1;
    const tone = clamp(lum * soft * pebble * (.86 + (fine - .5) * .3) * (.92 + tileNoise(u, v, 9, 6) * .16), 0, 1);
    const i = (y * size + x) * 4;
    color[i] = clamp(tone * (1 + warm), 0, 1) * 255; color[i + 1] = clamp(tone * (1 + warm * .35), 0, 1) * 255; color[i + 2] = clamp(tone * (1 - warm) * .93, 0, 1) * 255; color[i + 3] = 255;
    const h = clamp(.5 + (pebble - 1) * .4 + (grain - .5) * .2, 0, 1) * 255; height[i] = height[i + 1] = height[i + 2] = h; height[i + 3] = 255;
  }
  return { color, height };
}

/** rock = 수조 바위 — stone 무늬를 밝은 쪽으로 눌렀다. stone(평균 sRGB .51 → 선형 .22)에 짙은 바위색까지 곱하면
 *  큰 바위 둘이 거의 검정(선형 .03)이라 구멍처럼 보였다(2026-11-05 화면). */
export function surfaceMap(kind: "sand" | "stone" | "wood" | "rock", size = 256) {
  return dataMaps(cachedPixels(`${kind}/${size}`, () => bakeSurface(kind, size)), size);
}
function bakeSurface(kind: "sand" | "stone" | "wood" | "rock", size: number) {
  const color = new Uint8Array(size * size * 4), height = new Uint8Array(color.length);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, grain = random(x + y * size);
    let n: number;
    if (kind === "sand") n = .66 + grain * .28 + .025 * Math.sin(u * 80 + Math.sin(v * 28) * 2);
    else if (kind === "wood") n = .49 + .19 * Math.sin(u * 100 + Math.sin(v * 12) * 3 + Math.sin(v * 31)) + grain * .15;
    else n = .51 + .16 * Math.sin(u * 21 + Math.sin(v * 15) * 2) * Math.sin(v * 32 + u * 6) + grain * .20
      + Math.max(0, 1 - Math.abs(Math.sin(u * 12 + Math.sin(v * 9) * 1.8)) / .055) * .18;
    if (kind === "rock") n = clamp(.8 + (n - .51) * .55, 0, 1);
    const i = (y * size + x) * 4;
    color[i] = n * 255; color[i + 1] = n * 253; color[i + 2] = n * 241; color[i + 3] = 255;
    height[i] = height[i + 1] = height[i + 2] = (kind === "sand" ? grain : n) * 255; height[i + 3] = 255;
  }
  return { color, height };
}

/** 부드러운 접지 그림자(64² 원) — 바닥 돌 · 물고기 그림자가 같이 쓴다.
 *  ⚠ DataTexture 기본 축소 필터는 Nearest 라 멀리서 보면 반짝였다 — Linear 로 둔다. */
export function softShadowTexture(): T.DataTexture {
  const px = cachedPixels("shadow/64", () => {
    const color = new Uint8Array(64 * 64 * 4);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4, r = Math.hypot((x - 31.5) / 31.5, (y - 31.5) / 31.5); color[i + 3] = Math.max(0, 1 - r) ** 2 * 255; }
    return { color, height: color };
  });
  const t = new T.DataTexture(px.color, 64, 64);
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true;
  return t;
}

/** Curved lance-shaped blade with a raised midrib, not an ellipsoid leaf.
 *  rows · cols 는 잎 하나의 격자 — 기본(16 × 4)은 장식 · 시험이 쓰는 고운 잎이다.
 *  수조는 화면에서 작은 만큼 거칠게 쓴다(2026-11-12 GPU 점검): 곡선은 2차식이라 몇 칸이면 휜 모양이 그대로고, 잎 하나가 수백 개 인스턴스로 곱해져 삼각형이 쌓였다.
 *  ⚠ cols 는 짝수 — 가운데 열(u=.5)이 잎맥 색 · 잎맥 솟음 자리다. */
export function leafGeometry(broad = false, rows = 16, cols = 4): T.BufferGeometry {
  const p: number[] = [], uv: number[] = [], index: number[] = [], q = cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const t = j / rows, s = i / cols * 2 - 1, width = Math.sin(Math.PI * t) ** .65 * (broad ? .21 : .075);
    p.push(s * width + .08 * t * t, t, .18 * t * t + (1 - Math.abs(s)) * .035 * Math.sin(Math.PI * t)); uv.push(i / cols, t);
    if (j < rows && i < cols) { const k = j * q + i; index.push(k, k + 1, k + q, k + 1, k + q + 1, k + q); }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** 바닥 바위 한 개 — 수조 root 안의 좌표(넓히기 · 깊이 · 높이 늘리기 전). at 은 가운데, size 는 반지름(정이십면체 1 → 이 크기), seed 는 굴곡 · 기울기 */
export type HardStone = { at: [number, number, number]; size: [number, number, number]; seed: number; shadow: [number, number] };
const stoneRotation=(seed:number):[number,number,number]=>[Math.sin(seed)*.08,seed*.71,Math.sin(seed*.7)*.07];
/** 단계별 바닥 바위 — 그리기(makeHabitat)와 물고기 장애물(rockObstacles)이 같은 표를 쓴다(2026-11-11 — 예전엔 바위가 장애물이 아니어서 흰동가리 · 우럭이 12~19% 시간 바위 속을 지났다) */
/** 수조에 저절로 깔리던 장식(바위 · 유목 · 궁전 기둥 · 수초 · 잔디 · 필터 관 · 산소 거품) — 2026-11-18 [사용자: "어항에서 배치하지 않은 악세사리들은 모두 제거해"] 끈다.
 *  바위가 없으면 바위를 쓰던 동작은 이미 있던 '바위 없을 때' 길로 간다(포유류 쉼터 · 곰치 굴 = 뒤 유리 앞 모래, 물고기 길은 장식만 비킨다). 바닥 모래 · 자갈 · 지층 · 빛줄기는 장식이 아니라 그대로 */
/** 먼 바닥 실루엣의 세기(0 = 빈 물빛만 · 1 = 예전처럼 그림 벽) */
export const FAR_SCENERY = 0.5;
export const BUILTIN_PROPS = false;
export const BUILTIN_PROP_NAMES = ["weathered-hardscape", "soft-contact-shadow", "gnarled-driftwood", "aged-palace-column", "column-carved-capital", "palace-stone-step", "sunken-lintel", "carved-lintel-relief", "ribbon-planting", "broadleaf-planting", "foreground-grass-tufts", "filter-glass-pipe", "diffuser-bubbles"];
export function hardscapeStones(tierInput: number, beach: boolean | "hall" = hasBeach(tierInput)): HardStone[] {
  if (!BUILTIN_PROPS) return [];
  const tier = Math.min(clamp(Math.round(tierInput), 1, HABITAT_THEMES.length), 6), out: HardStone[] = [];
  const ground = (x: number, z: number) => substrateHeight(x, z, tier, beach);
  const stoneCount = tier === 1 ? 9 : tier === 5 ? 16 : 14;
  for (let i = 0; i < stoneCount; i++) {
    const side = i % 2 ? 1 : -1, r = random(i + tier * 51), z = -2.55 + random(i + 18) * 1.4;
    const h = (tier === 1 ? .4 : tier === 5 ? 1.3 : .8) + r * (side < 0 ? 1.6 : 1.0);
    const x = side * (3.6 + random(i + 77) * .85);
    out.push({ at: [x, ground(x, z) + h * .57, z], size: [.42 + r * .55, h, .4 + random(i + 33) * .46], seed: i + tier, shadow: [1.5 + r, 1.4] });
  }
  // Main and supporting stones give the aquascape a deliberate focal composition.
  if (tier !== 3) {
    const h = tier === 1 ? 1.1 : tier === 5 ? 3.3 : 2.5;
    out.push({ at: [-2.15, ground(-2.15, -2.55) + h * .72, -2.55], size: [.83, h, .58], seed: 19 + tier, shadow: [2.4, 1.6] });
    out.push({ at: [1.8, ground(1.8, -2.6) + .58, -2.6], size: [.70, .85, .65], seed: 8 + tier, shadow: [1.9, 1.6] });
  }
  // Resculpt four existing edge stones as low talus, rather than occupying
  // new living space. Fish homes and the central crawl corridor stay clear.
  for(let i=0;i<Math.min(4,out.length);i++){
    const st=out[i],h=.16+random(i+41)*.10;st.size[1]=h;
    st.at[1]=ground(st.at[0],st.at[2])+h*.35;
  }
  // 모래사장 단계 — 경사 쪽(오른쪽) 바위는 모래에 묻히므로 빼고, 왼쪽 바위만 남긴다
  return beach ? out.filter((st) => st.at[0] < beachStart(beach) + .6 && beachProfile(st.at[0], beachStart(beach)) < .08) : out;
}
/** 바닥 바위 → 물고기 길이 비켜 갈 원기둥(Obstacle — x · r 은 월드, z · h 는 물고기 길 좌표). wide · deep 은 수조를 늘린 배율.
 *  바위는 돌린 타원체라 바닥에서 본 발자국을 월드에서 재고, 앞뒤로 긴 발자국(깊은 수조)은 원 몇 개로 나눈다 — 원 하나로 덮으면 깊은 수조에서 앞뒤로 너무 부풀었다.
 *  꼭짓점 굴곡이 .91 안팎이라 반지름은 .92 배로 잰다. 같은 단계 = 같은 값(순수). */
export function rockObstacles(tierInput: number, wide = 1, deep = 1): { x: number; z: number; r: number; h: number; kind: "rock" }[] {
  const out: { x: number; z: number; r: number; h: number; kind: "rock" }[] = [];
  const matrix=new T.Matrix4(),euler=new T.Euler();
  for (const st of hardscapeStones(tierInput)) {
    const rotation=stoneRotation(st.seed);matrix.makeRotationFromEuler(euler.set(...rotation));const e=matrix.elements,sx=st.size[0]*.92,sy=st.size[1]*.92,sz=st.size[2]*.92;
    // 돌린 타원의 월드 반폭(가로 · 앞뒤)
    const hx = Math.hypot(e[0]*sx,e[4]*sy,e[8]*sz) * wide, hz = Math.hypot(e[2]*sx,e[6]*sy,e[10]*sz) * deep;
    const top = st.at[1] + Math.hypot(e[1]*sx,e[5]*sy,e[9]*sz) - WORLD.floor;
    if (top <= .05) continue;
    const x = st.at[0] * wide, z = st.at[2] * deep;
    const long = Math.max(hx, hz), short = Math.min(hx, hz), n = long > short * 1.5 ? Math.ceil(long / short) : 1;
    for (let k = 0; k < n; k++) {
      const off = n === 1 ? 0 : (-1 + (2 * k + 1) / n) * (long - short);
      const r = n === 1 ? long : short * 1.08;
      out.push({ x: x + (hx >= hz ? off : 0), z: (z + (hx >= hz ? 0 : off)) / deep, r, h: top, kind: "rock" });
    }
  }
  return out;
}
/** 모래 사진 타일 한 장이 덮는 길이 = 1 ÷ 이 값(월드 5.3칸) */
/** 벼랑 지킴이가 앉는 자리 — along 앞면에서의 자리(0~1) · up 벽 높이의 몫 · tall · wide 얼굴 크기(벽 높이 · 면 너비의 몫) · out 발치에서 나온 거리(월드 칸) · turn 보는 쪽(rad) · flat 앞뒤를 누른 몫 · cave 동굴 반폭 · 반높이(얼굴 크기의 몫). 얼굴은 동굴 턱보다 안쪽에 있어야 한다 — 앞으로 나오면 벽에 붙인 가면으로 보인다 */
const KEEPER = { along: 0.5, up: 0.56, tall: 0.62, wide: 0.8, out: 0.12, turn: 0.08, flat: 0.36, cave: [0.98, 0.84] } as const;
/** 해변 절벽의 모양 · 동굴 · 얼굴 자리 — 그리는 쪽과 물고기 제한선 · 시험이 같은 값을 본다. seat 는 월드 칸(y 는 바닥에서) */
export function shoreReef(tier: number, beach: NonNullable<Parameters<typeof beachStart>[0]>, axes: { x: number; tall: number; deep: number }) {
  const spec: ReefSpec = { x0: beachStart(beach), shift: beachShift, shiftZ: BEACH_Z0, shiftK: BEACH_ZK, bank: BEACH_BANK, shelf: BEACH_SHELF, ground: (x, z) => substrateHeight(x, z, tier, beach), scale: [axes.x, axes.tall, axes.deep] };
  const wall = frontFace(spec), spot = wall.at(KEEPER.along), size = Math.min(wall.tall * KEEPER.tall, wall.wide * KEEPER.wide) / 2, [ox, oz] = wall.out, y = wall.tall * KEEPER.up;
  const cave = { x: spot.x, z: spot.z, y, rw: size * KEEPER.cave[0], rh: size * KEEPER.cave[1] };
  return { spec: { ...spec, cave }, bare: spec, cave, out: wall.out, seat: { x: spot.x + ox * KEEPER.out, y, z: spot.z + oz * KEEPER.out, size, flat: size * KEEPER.flat, turn: Math.atan2(ox, oz) + KEEPER.turn } };
}
const SAND_TILE = ".19", ROCK_TILE = ".135";
/** 물가 파도(2026-12-05) — 모래 위로 물이 오르는 높이(수면 위 월드 칸). s = 물가를 따라 잰 자리. 빨리 오르고(주기의 30%) 천천히 빠진다. 두 파도가 겹치고 자리마다 때가 달라 물가가 손가락 모양으로 들쭉날쭉하다 */
export const SWASH_GLSL = `float aquaSwashTop(float s){return .20+.16*texture2D(aquaWaveMap,vec2(s*.031,.37)).b;}
float aquaSwash(float s,float t){float n=texture2D(aquaWaveMap,vec2(s*.031,.37)).b,m=texture2D(aquaWaveMap,vec2(s*.07,.83)).b;float a=fract(t*.135+n*.9),b=fract(t*.104+m*.7+.47);
float u=smoothstep(0.,.30,a)*(1.-smoothstep(.34,.98,a)),v=smoothstep(0.,.30,b)*(1.-smoothstep(.34,.98,b));return .02+max(u*(.7+.3*m),v*.8)*(.20+.16*n);}`;
/** 이 단계의 바닥 높이 지도 — 그리는 모래 그물 · heightAt(걷는 발 · 그림자) · 재는 도구(landwalk.mjs)가 모두 이 표 하나를 읽는다. 유리 밖(x > 5.05)은 그 줄의 해변 높이로 메운다 */
export function tankBed(tier: number, beach: boolean | "hall") {
  if (!beach) return sampledBed((x, z) => substrateHeight(x, z, tier, beach));
  const bed = sampledBed((x, z) => substrateHeight(x, z, tier, beach), 136, 64, -5, BEACH_MESH_X), cols = bed.nx + 1;
  for (let j = 0; j <= bed.nz; j++) { const top = bed.sample(6.3, -3 + (j * 6) / bed.nz); for (let i = 0; i < cols; i++) if (-5 + (i * (BEACH_MESH_X + 5)) / bed.nx > 5.05) { const k = j * cols + i; bed.values[k] = Math.max(bed.values[k], top); } }
  return bed;
}
export type Habitat = { /** 뭍의 동물이 모래에 지우는 그림자(landshadow.ts) — 장면이 해변을 볼 때만 채운다 */ landShade: LandShade; root: T.Group; floor: T.Mesh; heightAt: (x: number, z: number) => number; /** 터널 자리의 모래를 비운다 — back = 터널 뒤 끝 z, null 이면 다시 채운다 */ cutTunnel: (back: number | null) => void;
  /** 물고기를 가까이 따라갈 때(0 ~ 1) — 뒤 물에 비스듬한 굵은 빛줄기와 느린 얼룩을 드러낸다. 전체 보기(0)는 그대로다(2026-12-22: 따라가면 배경이 빈 파랑이었다. 작은 부유물은 켜도 안 보여 굵은 것으로 바꿨다) */ setNear: (k: number) => void;
  /** 모래사장(8단계부터) — 높이 y(월드)의 물가 가로 위치(월드). 모래사장이 없으면 없다 */ shoreX?: (y: number, z?: number) => number;
  /** 모래사장 위 쉼터 — 포유류가 눕는 자리(월드 x · 꼭대기 높이는 root 안 BEACH_TOP · 오른쪽 끝 right) */ beachRest?: { x: number; top: number; right?: number }; /** 물이 찬 상자(root 안) — 장면이 늘린 크기로 바꿔 후처리(post.setSea)에 넘긴다. loss = 바닥에서 잃는 빛 */ sea: { top: number; shore: boolean; loss: readonly [number, number, number] }; /** 수조 밖 바다 · 하늘의 물빛(해변 단계) */ setSeaColors: (deep: T.Color, shallow: T.Color) => void; setWater: (cleanliness: number) => void; animate: (seconds: number) => void; dispose: () => void };
/** 받아 둔 배경 그림(아직이면 null) — 11단계 돔의 앞 바다 벽이 같은 tank_9 를 한 번 더 받지 않고 빌려 쓴다(2026-11-11). 지우는 건 수조 몫 */
export const habitatScenery = (h: Habitat | null): T.Texture | null => (h as (Habitat & { scenery?: () => T.Texture | null }) | null)?.scenery?.() ?? null;
/** anisotropy: 모래를 비스듬히 볼 때 뭉개지지 않게(렌더러 최대값 — 4 를 넘기지 않는다) */
export function makeHabitat(tierInput: number, opts: { anisotropy?: number; still?: boolean } = {}): Habitat {
  // 상위 어항은 6단계 지형을 공유하되, 각 단계 전용 배경과 색을 사용한다.
  const artTier = clamp(Math.round(tierInput), 1, HABITAT_THEMES.length);
  const tier = Math.min(artTier, 6), theme = HABITAT_THEMES[artTier - 1], beach = hasBeach(artTier);
  const root = new T.Group(); root.name = `aquascape-${tier}`;
  let disposed=false;
  // 옆으로 늘리면 root 가 가로로 늘어난다 — 바깥에서 묻는 x 는 늘어난 좌표다. 해변 단계는 오른쪽 바깥(BEACH_MESH_X)까지 이어진다
  const bed=tankBed(tier,beach);
  const time = { value: 0 }, heightAt = (x: number, z: number) => WORLD.floor + (bed.sample(x / root.scale.x, z / root.scale.z) - WORLD.floor) * root.scale.y;
  const sandTex = sandMap(512), woodMap = surfaceMap("wood");
  sandTex.map.repeat.set(3, 1.8); sandTex.bump.repeat.set(3, 1.8);
  if (opts.anisotropy) sandTex.map.anisotropy = sandTex.bump.anisotropy = Math.min(4, opts.anisotropy);
  const rockMap = surfaceMap("rock");
  // 이 단계의 기본 늘림 — 무늬 크기 · 자갈 크기를 월드에서 맞춘다(옆으로 늘리면 그만큼만 더 늘어난다)
  const axes = seaAxes(artTier, tankTall(artTier), tankDeep(artTier)), SURFACE_Y = 5.56;
  const EX = SEA_EXT.x, EZ = SEA_EXT.z;
  // 모래(2026-12-05) [사용자: "물 하고 해변쪽 훨씬 더 진짜처럼"] — 예전엔 계산한 물결무늬 한 장을 수조 크기로 늘여 붙여 나뭇결처럼 보였고, 색 · 거품이 전부 sin 이었다.
  //  ① 무늬는 우리 배경 그림의 모래에서 뜬 사진 타일(ground_sand — 받기 전엔 계산한 모래)을 월드 길이로 붙인다. 크기가 다른 두 겹 + 넓은 얼룩이라 반복이 안 보인다
  //  ② 잔물결은 색이 아니라 빛으로(법선) — 이랑의 앞뒤가 밝고 어둡다
  //  ③ 물가 — 파도가 올라왔다 빠진다(aquaSwash: 빨리 오르고 천천히 빠진다 · 자리마다 때가 다르다). 물이 덮은 자리는 얇은 물막(매끈 · 가장자리 거품), 지나간 자리는 젖어 짙고, 그 위는 마른 모래
  //  ④ 물 밑엔 빛 그물(CAUSTIC_GLSL) — 물고기 · 장식과 같은 무늬라 몸 위로 이어서 지나간다. 깊이에 따른 푸른빛은 후처리(post.ts)가 모든 물건에 같이 건다
  //  가파른 면(둑 — 바위로 덮인다)은 짙은 바위빛이라 바위 틈으로 보여도 모래 벽이 아니다. 셰이더 원문은 ASCII 만
  const landShade = landShadeUniforms(); // 뭍의 동물 그림자(landshadow.ts) — 장면이 채운다
  const sand = new T.MeshStandardMaterial({ color: theme.sand, map: sandTex.map, bumpMap: sandTex.bump, bumpScale: .35, roughness: .95 });
  // 터널 속에는 모래가 없다(2026-12-31) — 뒤로 갈수록 높아지는 모래가 유리를 뚫고 들어와 바닥 길을 반이나 덮었다. (반지름, 뒤 끝 z), 반지름 0 이면 안 자른다
  const cutAt = { value: new T.Vector2(0, 0) }, cuts = artTier >= TUNNEL_TIER && artTier < DOME_TIER;
  sand.customProgramCacheKey = () => `aqua-sand-${cuts ? "tunnel" : "whole"}`; // 글자가 같은 함수라 단계를 넘길 때 옛 프로그램을 다시 쓰지 않게
  sand.onBeforeCompile = shader => {
    if (cuts) shader.uniforms.aquaTunnel = cutAt;
    shader.uniforms.aquaTime = time;
    shader.uniforms.aquaClarity = WATER_LIGHT.aquaClarity;
    bindWater(shader.uniforms);
    shader.uniforms.aquaShore = { value: beach ? 1 : 0 };
    shader.uniforms.aquaShadeMap = landShade.map; shader.uniforms.aquaShadeMat = landShade.mat; shader.uniforms.aquaShadeOn = landShade.on;
    shader.vertexShader = `varying vec3 vAquaW; varying vec3 vAquaN;\n${shader.vertexShader}`
      .replace("#include <uv_vertex>", `#include <uv_vertex>
        vAquaW=(modelMatrix*vec4(position,1.)).xyz;
        vMapUv=vAquaW.xz*${SAND_TILE}; vBumpMapUv=vMapUv;`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvec3 aquaS=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));vAquaN=normalize(normal/aquaS);");
    shader.fragmentShader = `varying vec3 vAquaW; varying vec3 vAquaN; uniform float aquaTime; uniform float aquaClarity; uniform float aquaShore;${cuts ? " uniform vec2 aquaTunnel;" : ""} float aquaFilm=0.; float aquaWet=0.; vec2 aquaRip=vec2(0.);\n${CAUSTIC_GLSL}\n${SWASH_GLSL}\n${LAND_SHADE_GLSL}\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>${cuts ? `
        if(vAquaW.z>aquaTunnel.y&&length(vec2(vAquaW.x,(vAquaW.y-(${WORLD.floor.toFixed(3)}))*${(TUNNEL_R / TUNNEL_H).toFixed(4)}))<aquaTunnel.x)discard;` : ""}
        float hw=vAquaW.y-aquaTop;
        vec3 wide1=texture2D(aquaWaveMap,vAquaW.xz*.021).rgb;float wide2=texture2D(aquaWaveMap,vAquaW.xz*.083+.31).b;
        vec3 coarse=texture2D(map,vMapUv*.29+vec2(.37,.71)).rgb;
        diffuseColor.rgb*=mix(vec3(1.),coarse*1.75,.45)*mix(.80,1.14,wide1.b)*mix(.90,1.08,wide2);
        float dryK=aquaShore*smoothstep(.0,.35,hw);
        float ph=vAquaW.z*2.5+(wide1.r-.5)*9.+(wide2-.5)*4.+vAquaW.x*.22;
        // dry sand: paler and less yellow than the seabed, with the slopes of the dunes turning away from the light
        float duneSun=dot(normalize(vAquaN),normalize(vec3(-.62,.62,.38)));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(diffuseColor.rgb,vec3(.33,.5,.17))),diffuseColor.rgb,.52)*vec3(1.02,.985,.95)*mix(.50,1.04,smoothstep(.12,.80,duneSun)),dryK);
        float am=mix(.34,.10,dryK)*smoothstep(.30,.62,wide2+.15);
        aquaRip=vec2(cos(ph)*.12,cos(ph)+.35*cos(ph*2.+.6))*am;
        diffuseColor.rgb*=1.-.10*(1.-dryK)*(.5-.5*sin(ph))*am*2.;
        float steep=1.-smoothstep(.50,.74,vAquaN.y);
        // ripple marks of the seabed: narrow crests and wide troughs that wander and fork, in patches; gone before they get finer than a pixel
        float rq=vAquaW.z*8.6+vAquaW.x*2.3+(wide1.r-.5)*24.+(wide2-.5)*6.5,rs=sin(rq*.5),rh=1.-abs(rs);
        float rk=(1.-smoothstep(.7,2.1,fwidth(rq)))*(1.-steep)*smoothstep(.10,-.30,hw)*mix(.35,1.,smoothstep(.34,.60,wide1.g));
        aquaRip+=vec2(.27,1.)*cos(rq*.5)*(-rs/(abs(rs)+.12))*.42*rk;
        diffuseColor.rgb*=1.+(rh*rh-.30)*.50*rk;
        vec3 bank=mix(vec3(.16,.16,.15)*(.6+.8*wide2),diffuseColor.rgb*vec3(.58,.55,.50),smoothstep(-.25,.0,hw));
        diffuseColor.rgb=mix(diffuseColor.rgb,bank,steep*aquaShore);
        if(aquaShore>.5&&hw>-.5){
          float s=vAquaW.z*.92+vAquaW.x*.38,sw=aquaSwash(s,aquaTime),hi=aquaSwashTop(s);
          float over=smoothstep(-.03,.01,hw);
          aquaFilm=over*(1.-smoothstep(sw-.035,sw,hw));
          aquaWet=over*(1.-smoothstep(hi-.02,hi+.13+.10*wide2,hw));
          float dry=smoothstep(hi+.05,hi+.34,hw)*(1.-steep);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.24,1.18,1.10),dry);
          // trampled dry sand: shallow hollows of a foot and of a hand, turned towards and away from the low light
          vec2 tr=(texture2D(aquaWaveMap,vAquaW.xz*.27+.13).rg-.5)+(texture2D(aquaWaveMap,vAquaW.zx*.61+.47).gr-.5)*.7;
          float trod=dry*mix(.45,1.,smoothstep(.35,.60,wide1.g))*(1.-smoothstep(.25,.9,fwidth(vAquaW.x)*3.));
          aquaRip+=tr*1.1*trod;diffuseColor.rgb*=1.+clamp(dot(tr,vec2(-.85,.52)),-.5,.5)*.62*trod;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.585,.56),max(aquaWet,smoothstep(-.5,.0,hw)*(1.-over)*.35));
          vec2 fq=vAquaW.xz+(vec2(wide2,texture2D(aquaWaveMap,vAquaW.zx*.19).b)-.5)*2.6;
          float l1=texture2D(aquaWaveMap,fq*.37+vec2(.012,.0)*aquaTime).a,l2=texture2D(aquaWaveMap,fq.yx*.83-vec2(.0,.016)*aquaTime).a;
          float torn=smoothstep(.36,.66,texture2D(aquaWaveMap,vAquaW.xz*.13+vec2(.006,-.004)*aquaTime).b*.6+wide2*.4);
          float lace=l1*.6+l2*.4,eh=hw-sw+.012,edge=exp(-pow(eh/(eh>0.?.009:.020+.022*wide2),2.)),back=smoothstep(sw-.26,sw-.02,hw)*aquaFilm;
          // the sheet of water on the sand: the sky laid thinly over it, thicker towards the sea, so the sand meets the water without a cut
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.55,.58),(1.-steep)*max(aquaFilm*(.34+.22*(1.-smoothstep(0.,.18,hw))),(1.-over)*.56*smoothstep(-.55,.0,hw)));
          float lc=texture2D(aquaWaveMap,vAquaW.xz*.23+vec2(.01,.004)*aquaTime).a*.65+texture2D(aquaWaveMap,vAquaW.zx*.51).a*.35;
          float brink=over*(1.-steep)*(1.-smoothstep(.0,.05+.09*wide2,hw))*(.10+.90*smoothstep(.26,.60,lc))*.62;
          float foam=max(brink,over*(1.-steep)*clamp(edge*(.22+1.05*smoothstep(.18,.62,lace))*(.55+.45*torn)+back*smoothstep(.34,.80,l1*l2*1.6)*(.18+.62*torn),0.,1.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.95,.96),foam*.92);aquaFilm*=1.-foam;
          if(aquaShadeOn>.01)diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.40,.50),aquaShadeAt(vAquaW)*aquaShadeOn*smoothstep(-.15,.05,hw));
        }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal=normalize(normal+(viewMatrix*vec4(-aquaRip.x,0.,-aquaRip.y,0.)).xyz*(1.-aquaFilm));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n        roughnessFactor=mix(mix(roughnessFactor,.46,aquaWet*.8),.07,aquaFilm);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float dd=aquaDepth01(vAquaW.y),under=smoothstep(.01,-.10,vAquaW.y-aquaTop);
          vec3 cs=aquaCaustic3(aquaDrop(vAquaW),aquaTime,dd*2.4)*aquaClarity*under*smoothstep(.1,.8,vAquaN.y);
          totalEmissiveRadiance+=diffuseColor.rgb*cs*vec3(1.75,1.78,1.62)*(1.15-.45*dd); }`)
      // 모래 표식(2026-12-30) — 불투명이라 알파는 화면에 안 쓰인다. 마지막 그리기(post.ts)가 이 값으로 '모래 위의 물'에만 물가 거품을 그린다
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n        gl_FragColor.a=.5;");
  };
  const terrain = new T.PlaneGeometry(beach ? BEACH_MESH_X + 5 : 10, 6, bed.nx, bed.nz); terrain.rotateX(-Math.PI / 2);
  if (beach) terrain.translate((BEACH_MESH_X - 5) / 2, 0, 0);
  const pos = terrain.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, bed.values[i]);
  // 유리 밖 해변의 앞 모서리(2026-12-22) — 둑이 앞뒤로 휘어 있어 앞유리 쪽에선 둑이 유리 밖(x > 5)까지 밀려나, 해변 앞 모서리에 바닥까지 꺼진 웅덩이가 남았다(위에서 보면 검은 네모 얼룩).
  //  유리 밖은 그 줄의 해변 높이로 메운다 — tankBed 가 높이 지도에 바로 적는다(2026-12-28: 예전엔 그물만 돋워서 유리 밖을 걷는 몸의 발 · 그림자가 모래에 최대 0.2 묻혔다)
  const shoreBed = bed.sample;
  // 가파른 모래사장 경사에서 무늬가 세로로 늘어지지 않게 — 가로 무늬 좌표를 x 가 아니라 면을 따라 잰 길이로(평평한 곳은 예전과 같다)
  if (beach) { const uvA = terrain.attributes.uv, cols = bed.nx + 1;
    for (let r = 0; r < pos.count / cols; r++) { let len = 0; for (let c = 0; c < cols; c++) { const i = r * cols + c; if (c) { const j = i - 1; len += Math.hypot(pos.getX(i) - pos.getX(j), pos.getY(i) - pos.getY(j)); } uvA.setX(i, len / 10); } } }
  terrain.computeVertexNormals(); const floor = new T.Mesh(terrain, sand); floor.name = "contoured-substrate"; root.add(floor);
  // 모래사장 앞면 — 높이 지도는 앞유리(z = 3)에서 끝나 솟은 경사 밑이 비어 보였다. 수조 유리 구간(x <= 5)만 모래 벽으로 막는다
  if (beach) {
    const n = 40, wall = (edge: (t: number) => [number, number]) => {
      const g = new T.BufferGeometry(), p: number[] = [], uv: number[] = [], idx: number[] = [];
      // 지층 무늬는 월드 길이 그대로(가로 · 세로 같은 배율) — 늘어지지 않는다
      for (let i = 0; i <= n; i++) { const [x, z] = edge(i / n); const top = bed.sample(x, z), bot = WORLD.floor - .02; p.push(x, top, z, x, bot, z); uv.push(x * .3, (top - WORLD.floor) * .3, x * .3, (bot - WORLD.floor) * .3); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, strataMat); root.add(m); return m;
    };
    // 단면 재질 — 지층 그림, 물 밖(수면 위)은 마르고 밝게, 수면 바로 아래는 젖어 짙게, 물속은 물빛이 조금 스민다
    const strata = strataMap(256);
    const strataMat = new T.MeshStandardMaterial({ color: theme.sand, map: strata.map, bumpMap: strata.bump, bumpScale: .03, roughness: .92 });
    strataMat.onBeforeCompile = shader => {
      shader.uniforms.aquaTime = time;
      shader.vertexShader = `varying vec3 vAquaPosition;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAquaPosition = position;");
      shader.fragmentShader = `varying vec3 vAquaPosition; uniform float aquaTime;\n${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>
        float lap=5.585+.03*sin(aquaTime*.9+vAquaPosition.z*1.7);
        float above=smoothstep(lap,lap+.12,vAquaPosition.y);
        float wet=(1.-above)*smoothstep(lap-.9,lap-.05,vAquaPosition.y);
        diffuseColor.rgb *= mix(vec3(.9,.97,1.02),vec3(1.32,1.24,1.08),above);
        diffuseColor.rgb *= 1.-wet*.3;
        float deep=1.-smoothstep(-4.,4.,vAquaPosition.y);
        diffuseColor.rgb *= 1.-deep*.28;`);
    };
    const x0 = beachStart(beach);
    wall((t) => [x0 - .3 + t * (5 - x0 + .3), 2.995]).name = "beach-front-face";
  }
  // 해변 암초(reef.ts) — 바닥에서 수면까지 서 있던 모래 벽을 바위로 덮는다. 무늬는 세 방향에서 비춰 붙이고(늘어지지 않는다) 윗면엔 모래가 앉고, 물가 아래엔 물때 · 바닷말 얼룩
  // 2026-12-30 — 먼 바다의 바위(ridgeGeometry)도 같은 돌이라 해변이 없는 단계에서도 만든다
  let keeper: CliffKeeper | null = null;
  const reefMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .88, vertexColors: true });
  {
    const rockTex = { value: rockMap.map as T.Texture }, sandC = new T.Color(theme.sand);
    // 사진 무늬가 오기 전 — 계산한 무늬는 사진보다 4배 밝아 절벽이 형광 연두로 떴다가 어두워졌다(2026-12-29). 사진의 평균 밝기로 눌러 두고, 사진이 오면 1 로 돌린다
    const rockTone = { value: new T.Vector3(.24, .22, .2) }; reefMat.userData.rockTone = rockTone;
    reefMat.userData.rockTex = rockTex;
    reefMat.onBeforeCompile = shader => {
      shader.uniforms.rockTex = rockTex; shader.uniforms.rockTone = rockTone; shader.uniforms.sandC = { value: sandC };
      shader.vertexShader = `varying vec3 vRockW;varying vec3 vRockN;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvRockW=(modelMatrix*vec4(position,1.)).xyz;vec3 rockS=vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz));vRockN=normalize((modelMatrix*vec4(normal/rockS,0.)).xyz);");
      shader.fragmentShader = `varying vec3 vRockW;varying vec3 vRockN;uniform sampler2D rockTex;uniform vec3 rockTone;uniform vec3 sandC;float rockH=0.;\n${shader.fragmentShader}`
        .replace("#include <color_fragment>", `{
          vec3 rn=normalize(vRockN),bw=pow(abs(rn),vec3(5.));bw/=bw.x+bw.y+bw.z;vec3 q=vRockW*${ROCK_TILE};
          vec3 a=texture2D(rockTex,q.zy).rgb*bw.x+texture2D(rockTex,q.xz).rgb*bw.y+texture2D(rockTex,q.xy+.37).rgb*bw.z;
          vec3 b=texture2D(rockTex,q.zy*3.7+.2).rgb*bw.x+texture2D(rockTex,q.xz*3.7+.2).rgb*bw.y+texture2D(rockTex,q.xy*3.7+.2).rgb*bw.z;
          a*=rockTone;b*=rockTone;
          rockH=dot(a,vec3(.5))+dot(b,vec3(.22));
          vec3 rk=a*mix(vec3(1.),b*4.2,.5);
          rk=mix(rk,rk*vec3(1.22,1.04,.78),smoothstep(.45,.75,vColor.g));
          float under=smoothstep(.05,-.5,vRockW.y-aquaTop);
          vec3 alga=mix(vec3(.30,.36,.17),vec3(.46,.24,.29),smoothstep(.42,.60,vColor.b));
          float grow=under*smoothstep(.38,.60,vColor.b+rn.y*.16+(rockH-.35)*.5)*(1.-aquaDepth01(vRockW.y)*.75);
          rk=mix(rk,alga*(.45+rockH*1.1),grow*.62);
          float top=smoothstep(.52,.86,rn.y+(rockH-.35)*.35);
          rk=mix(rk,sandC*.62*(.8+.5*rockH),top*.72);
          rk*=mix(1.,.62,smoothstep(.55,.0,abs(vRockW.y-aquaTop-.05)));
          diffuseColor.rgb=rk*1.5*vColor.r;
        }`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
            vec3 gr=sign(det)*(dFdx(rockH)*r1+dFdy(rockH)*r2);normal=normalize(abs(det)*normal-.55*gr); }`);
    };
    waterLit(reefMat, false);
  }
  if (beach) {
    // 벼랑 지킴이(cliffkeeper.ts) — 앞을 보는 바위 면의 동굴 안에 앉는다. 월드 칸으로 놓고 root 의 늘림을 되돌려 담는다
    const { spec, seat } = shoreReef(tier, beach, axes);
    const reef = new T.Mesh(reefGeometry(spec), reefMat);
    keeper = makeCliffKeeper({ tex: reefMat.userData.rockTex, tone: reefMat.userData.rockTone, tile: Number(ROCK_TILE) }, (m) => waterLit(m, false), !!opts.still);
    keeper.group.position.set(seat.x, WORLD.floor * axes.tall + seat.y, seat.z); keeper.group.rotation.y = seat.turn; keeper.group.scale.set(seat.size, seat.size, seat.flat);
    /* 겹 하나를 더 둔다 — 자리 · 회전 · 늘림을 되돌리는 값을 행렬에 바로 적으면 배경을 굳힐 때(updateMatrix) 지워진다 */
    const unstretch = new T.Group(); unstretch.name = "cliff-keeper-seat"; unstretch.scale.set(1 / axes.x, 1 / axes.tall, 1 / axes.deep); unstretch.add(keeper.group); root.add(unstretch);
    reef.name = "shore-reef"; reef.raycast = () => {}; root.add(reef);
  }
  // 수조 밖 바다 · 하늘 · 모래톱(seaside.ts) — 확장된 해변 끝(BEACH_MESH_X)에서 바다로 자연스럽게 이어진다
  const seaside = beach ? makeSeaside({ bed: shoreBed, top: SURFACE_Y, sand, time, scale: [axes.x, axes.tall, axes.deep], beachRight: BEACH_MESH_X, ext: [SEA_EXT.x, SEA_EXT.z] }) : null;
  if (seaside) root.add(...seaside.group.children);
  // 사진 무늬 — 받으면 갈아 끼운다(받기 전 · 실패하면 계산한 무늬 그대로)
  const ground: T.Texture[] = [];
  if (typeof document !== "undefined") for (const name of ["ground_sand", "ground_rock"]) {
    const tx = new T.TextureLoader().load(asset(`/aqua/tank/${name}.webp`), (texture) => {
      if (disposed) { texture.dispose(); return; }
      texture.colorSpace = T.SRGBColorSpace; texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.anisotropy = Math.min(8, Math.max(1, opts.anisotropy ?? 1));
      if (name === "ground_sand") { sand.map = texture; sand.bumpMap = texture; } else { reefMat.userData.rockTex.value = texture; reefMat.userData.rockTone.value.set(1, 1, 1); }
    }, undefined, () => {});
    ground.push(tx);
  }
  // 바위 — 밝힌 무늬 + 색을 밝은 회갈색 쪽으로 당긴다(짙은 테마도 바위로 읽히게). 꼭대기엔 이끼 · 밑동엔 앙금(정점 색)
  const rockMat = new T.MeshStandardMaterial({ color: new T.Color(theme.rock).lerp(new T.Color(0xc9c6b4), .32), map: rockMap.map, bumpMap: rockMap.bump, bumpScale: .07, roughness: .9, vertexColors: true });
  const woodMat = new T.MeshStandardMaterial({ color: 0x716146, map: woodMap.map, bumpMap: woodMap.bump, bumpScale: .035, roughness: .86 });
  const add = (geometry: T.BufferGeometry, material: T.Material, name: string, at: number[], scale: number[] = [1, 1, 1]) => {
    const m = new T.Mesh(geometry, material); m.name = name; m.position.set(at[0], at[1], at[2]); m.scale.set(scale[0], scale[1], scale[2]); root.add(m); return m;
  };
  const boxGeometry = new T.BoxGeometry(1, 1, 1);
  // 같은 재질 조각을 한 형상으로 굽는 도우미 — 돌 · 그림자 · 유목 · 지층 · 옆 유리 · 옆벽이 쓴다
  const place = new T.Object3D();
  const bake = (g: T.BufferGeometry, at: number[], scale: number[], rot: number[] = [0, 0, 0]) => {
    place.position.set(at[0], at[1], at[2]); place.scale.set(scale[0], scale[1], scale[2]); place.rotation.set(rot[0], rot[1], rot[2]); place.updateMatrix();
    return g.applyMatrix4(place.matrix);
  };
  const merged = (parts: T.BufferGeometry[], material: T.Material, name: string) => {
    const m = new T.Mesh(mergeGeometries(parts), material); m.name = name; root.add(m); parts.forEach(g => g.dispose()); return m;
  };
  // Visible substrate cross-section, beneath the actual terrain; no floating slab.
  // 지층 셋은 색만 달랐다(재질 셋 = 그리기 셋) — 정점 색으로 한 덩어리 · 한 번 그리기(2026-11-12). 정점 색은 선형이라 Color(hex) 값을 그대로 넣으면 예전 재질 색과 같다
  const strata: T.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = bake(boxGeometry.clone(), [0, WORLD.floor - .24 + i * .095, 0], [10, .10, 6]), c = new T.Color(i === 2 ? theme.sand : i ? 0x494b3d : 0x29372e);
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < col.length; k += 3) col.set([c.r, c.g, c.b], k);
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    strata.push(g);
  }
  merged(strata, new T.MeshStandardMaterial({ map: sandTex.map, roughness: 1, vertexColors: true }), "substrate-strata");
  // 먼 바닥(수조 v2, 2026-12-24) — 헤엄치는 물 바깥(옆 · 뒤)으로 같은 모래를 잇는다. 높이는 가장자리 바닥에서 이어 멀수록 조금씩 깊어진다(모래 무늬는 월드 좌표라 이음매가 없다).
  //  모래사장 단계는 seaside 의 모래톱이 같은 일을 한다(해변 끝에서 이어야 해서). 물고기 길 · 장식 자리 · 높이 지도(bed)는 그대로
  if (!beach) {
    const span = (a: number, b: number, step: number) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n }, (_, i) => a + (b - a) * i / n); };
    const xs = [...span(-5 - EX, -5, 1), ...span(-5, 5, .5), ...span(5, 5 + EX, 1), 5 + EX], zs = [...span(-3 - EZ, -3, 1), ...span(-3, 3, .5), 3], q: number[] = [], qi: number[] = [], W = xs.length;
    for (const z of zs) for (const x of xs) { const cx = Math.max(-5, Math.min(5, x)), cz = Math.max(-3, Math.min(3, z)), d = Math.hypot(x - cx, z - cz);
      q.push(x, bed.sample(cx, cz) - .03 + Math.min(1, d) * .09 * Math.sin(x * .9 + z * .4) * Math.cos(z * .7 - x * .3) - .04 * d, Math.min(z, 2.99)); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) {
      if (xs[i] >= -5 - 1e-6 && xs[i + 1] <= 5 + 1e-6 && zs[j] >= -3 - 1e-6) continue;
      const k = j * W + i; qi.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(q, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); g.setIndex(qi); g.computeVertexNormals();
    const far = new T.Mesh(g, sand); far.name = "open-seabed"; far.raycast = () => {}; root.add(far);
  }
  // 열린 바다(수조 v2, 2026-12-24) — 유리 모서리 · 옆 유리 · 유리 비침 · 받침 · 테두리를 걷었다. 상자가 아니라 바다의 한 자락이다(물은 후처리의 물 상자가 그대로 그린다)
  const emptyBackdrop = new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);emptyBackdrop.needsUpdate=true;
  let photo:T.Texture|null=null;
  // 먼 물 — 깊이 안개를 받는다(fog). 안개 거리는 장면이 매 프레임 카메라 거리에 맞춰 옮긴다
  const backdrop = new T.ShaderMaterial({ fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), low: { value: new T.Color(theme.water).multiplyScalar(.48) }, high: { value: new T.Color(theme.top) }, aquaTime: time, scenery:{value:emptyBackdrop},photoReady:{value:0},farK:{value:FAR_SCENERY},murk:{value:0},near:{value:0},shaft:{value:new T.Vector4(Math.max(18,11.4*axes.x),7,Math.max(27,17.1*axes.x),10)} },
    vertexShader: "#include <fog_pars_vertex>\nattribute float wallShade;varying float vWallShade;varying vec2 vUv; void main(){vWallShade=wallShade;vUv=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}",
    fragmentShader: `#include <fog_pars_fragment>
      varying float vWallShade;varying vec2 vUv;uniform vec3 low;uniform vec3 high;uniform float aquaTime;uniform sampler2D scenery;uniform float photoReady;uniform float farK;uniform float murk;uniform float near;uniform vec4 shaft;
      void main(){float h=smoothstep(0.,1.,vUv.y);vec3 c=mix(low,high,pow(h,.82)*.78);
      vec2 suv=vUv+vec2(sin(vUv.y*16.+aquaTime*.7),cos(vUv.x*12.-aquaTime*.55))*.0018*(.3+.7*h);
      float mu=(suv.x-.1)/.8;mu=1.-abs(mod(mu,2.)-1.);
      vec3 farScenery=texture2D(scenery,clamp(vec2(.1+mu*.8,suv.y),vec2(.002),vec2(.998))).rgb*.88;
      c=mix(c,farScenery,photoReady*farK*(1.-smoothstep(.12,.62,vUv.y)));
      c=mix(c,mix(low*.85,high*.95,h),murk*.58);
      float sh1=pow(max(0.,sin(vUv.x*16.-vUv.y*3.2+sin(aquaTime*.18)*.4)),10.);
      float sh2=pow(max(0.,sin(vUv.x*27.-vUv.y*5.1-aquaTime*.22+1.7)),14.);
      c+=mix(high,vec3(.78,.96,1.),.45)*(sh1*.065+sh2*.045)*pow(h,1.2)*(1.-murk*.7);
      if(near>.001){float nk=near*(1.-murk*.7);
        float w1=pow(max(0.,sin(vUv.x*shaft.x-vUv.y*shaft.y+sin(aquaTime*.11)*.6)),3.);
        float w2=pow(max(0.,sin(vUv.x*shaft.z-vUv.y*shaft.w-aquaTime*.09+2.1)),4.);
        float w3=pow(max(0.,sin(vUv.x*shaft.x*2.3-vUv.y*shaft.y*2.1+aquaTime*.13+.7)),6.);
        c+=mix(high,vec3(.78,.96,1.),.45)*(w1*.15+w2*.10+w3*.06)*(.35+.65*h)*nk;
        c*=1.+.10*sin(vUv.x*shaft.x*.6+aquaTime*.07)*sin(vUv.y*shaft.x*.5-aquaTime*.05)*nk;}
      c*=(.86+.14*sin(vUv.x*3.14159))*vWallShade;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #ifdef USE_FOG
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vFogDepth)*(.52-.22*h));
      #endif
      }` });
  // 배경 그림의 바깥 10% 는 둥근 어항 유리 테두리라 옆벽에 늘어나면 검은 얼룩이 됐다(2026-11-10) — 뒷벽은 그 안쪽만, 옆벽은 모서리에서 안쪽으로 되비춰 이음매가 이어진다
  //  열린 바다(2026-12-24) — 그림은 벽이 아니라 먼 바닥의 실루엣으로만 옅게 남는다(FAR_SCENERY · 바닥 쪽만, 위는 빈 물빛). 넓어진 벽엔 그림을 거울처럼 이어 붙여(sceneReps) 옆으로 늘어지지 않게
  //  먼 바다(tiers.SEA_EXT) — 뒤 · 옆 막은 헤엄치는 물 끝이 아니라 EX · EZ 만큼 더 물러나 선다. 모래사장이 있으면 오른쪽은 뭍이라 그대로(뒤 막만 해변 뒤까지 넓힌다)
  const farL = -5.06 - EX, farR = beach ? BEACH_MESH_X + 6 : 5.06 + EX, backW = farR - farL;
  const SCENE_U0 = .1, sceneReps = Math.max(1, Math.round((backW * axes.x) / (11.3 * axes.tall) / 1.1)), sideReps = Math.max(.5, ((6 + EZ) * axes.deep) / (11.3 * axes.tall) / 1.1);
  // 격자 40 × 36(예전 72 × 88 = 12.7k 삼각형) — 이 재질은 빛을 안 받아(법선을 안 쓴다) 모양은 굽은 정도만 보이는데,
  // 휘는 식이 느린 포물선 + 진폭 .08 물결이라 이 칸이면 칸 안 오차가 .004 안쪽이다(2026-11-12 GPU 점검). 가운데(x=0)에 정점이 있어야 가장 깊은 .95 가 남는다 — 가로 칸은 짝수
  const relief=new T.PlaneGeometry(backW,11.3,40,36),reliefPos=relief.attributes.position,reliefUv=relief.attributes.uv as T.BufferAttribute;
  // 열린 바다 — 예전엔 가운데가 .95 뒤로 굽어 있었다. 먼 바다 끝에 선 막이라 평평하게 둔다(굽으면 바닥 끝과 틈이 생긴다)
  for(let i=0;i<reliefPos.count;i++){
    reliefUv.setXY(i,SCENE_U0+reliefUv.getX(i)*sceneReps*(1-2*SCENE_U0),.22+reliefUv.getY(i)*.78);}
  relief.setAttribute("wallShade",new T.Float32BufferAttribute(new Float32Array(reliefPos.count).fill(1),1));
  relief.computeVertexNormals();if (beach) for (let i = 0; i < reliefPos.count; i++) if (reliefPos.getY(i) > SURFACE_Y - .24) reliefPos.setY(i, SURFACE_Y - .24); // 수면 위로 솟은 몫은 눌러 둔다(바다가 이어진다)
  add(relief, backdrop, "deep-water-backdrop", [(farL + farR) / 2, .22, -3.005 - EZ]);
  // 옆벽 둘은 같은 재질이라 한 형상으로 굽는다(그리기 둘 → 하나, 2026-11-12). 격자 20 × 36(예전 28 × 72) — 물결 진폭 .035 라 칸 안 오차가 .002 안쪽
  const walls: T.BufferGeometry[] = [];
  for(const side of [-1,1]){
    if(beach&&side>0)continue; // 모래사장 쪽엔 옆 막을 세우지 않는다 — 둑이 뒤로 갈수록 물러나 있어, 유리 자리(x = 5)에 선 막이 둑 앞에 밝은 판으로 보였다(수조 v2)
    const out=true,wall=new T.PlaneGeometry(out?6+EZ:6,11.3,20,36),uv=wall.attributes.uv as T.BufferAttribute,p=wall.attributes.position;
    for(let i=0;i<p.count;i++){const u=uv.getX(i);uv.setXY(i,side<0?SCENE_U0-(1-u)*sideReps*(1-2*SCENE_U0):SCENE_U0+(sceneReps+u*sideReps)*(1-2*SCENE_U0),.22+uv.getY(i)*.78);p.setZ(i,.035*Math.sin(p.getX(i)*3)*Math.sin(p.getY(i)*2));if(beach&&p.getY(i)>SURFACE_Y-.24)p.setY(i,SURFACE_Y-.24);}
    wall.setAttribute("wallShade",new T.Float32BufferAttribute(new Float32Array(p.count).fill(.92),1));wall.computeVertexNormals();
    // 유리(x = ±5) 바깥에 둔다 — 5.015 에 ±.035 로 굽이치면 벽이 유리 앞으로 튀어나온 자리마다 유리 빛이 빠져 검은 타원 격자가 보였다(2026-11-10)
    walls.push(bake(wall,[side*(out?5.06+EX:5.06),.22,out?-EZ/2:0],[1,1,1],[0,-side*Math.PI/2,0]));
  }
  merged(walls,backdrop,"sculpted-side-scenery");
  if(typeof document!=="undefined")photo=new T.TextureLoader().load(asset(`/aqua/tank/tank_${Math.min(artTier, TANK_ART_MAX)}.webp`),texture=>{
    if(disposed){texture.dispose();return;}texture.colorSpace=T.SRGBColorSpace;backdrop.uniforms.scenery.value=texture;backdrop.uniforms.photoReady.value=1;
  },undefined,()=>{photo?.dispose();photo=null;});
  // 수면 밑면(2026-12-05) — 물속에서 올려다보는 면만. 위에서 보는 수면은 후처리(post.ts)가 굴절 · 하늘 비침까지 그린다.
  //  물결의 기울기(waves.ts)로 시선을 꺾어 본다: 가파르게 올려다보면 하늘이 보이고(스넬의 창), 비스듬하면 물속을 비추는 거울이다 — 물결이 일렁일 때마다 그 경계가 부서져 빛 조각이 된다(sparkle)
  const water = new T.ShaderMaterial({ transparent: true, side: T.BackSide, forceSinglePass: true, depthWrite: false, uniforms: { aquaTime: time, aquaWaveMap: { value: waterMaps().wave }, sunDir: { value: SUN_DIR }, tint: { value: new T.Color(theme.top) }, low: { value: new T.Color(theme.water) } },
    vertexShader: "varying vec3 vWorld;varying vec2 vEdge;uniform float aquaTime;void main(){vEdge=uv;vec3 p=position;p.z-=.16*smoothstep(.95,1.,uv.y);p.z+=sin(p.x*2.4+aquaTime*1.1)*.016+cos(p.y*3.2-aquaTime*.85)*.012+sin((p.x+p.y)*4.6+aquaTime*1.6)*.006;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `varying vec3 vWorld;varying vec2 vEdge;uniform float aquaTime;uniform sampler2D aquaWaveMap;uniform vec3 sunDir;uniform vec3 tint;uniform vec3 low;
      ${WAVE_GLSL}
      void main(){
        vec3 v=normalize(cameraPosition-vWorld);float dist=length(cameraPosition-vWorld),far=smoothstep(16.,90.,dist);
        vec2 s=aquaSlope(aquaWaveMap,vWorld.xz,aquaTime,far*.8)*2.6;
        vec3 n=normalize(vec3(-s.x,1.,-s.y)),i=-v;
        float ci=clamp(dot(i,n),0.,1.),k=1.-1.777*(1.-ci*ci);
        float win=smoothstep(-.10,.16,k);
        vec3 up=refract(i,-n,1.333);if(dot(up,up)<.01)up=normalize(vec3(i.x,.08,i.z));
        vec3 skyC=aquaSkyLight(up,sunDir)*1.25+aquaGlint(up,sunDir)*.8;
        float h=texture2D(aquaWaveMap,vWorld.xz*.047+vec2(.009,-.007)*aquaTime).b;
        vec3 mirror=mix(low*1.1,tint*.72,smoothstep(.25,.8,h+s.x*.25));
        float sparkle=pow(clamp(dot(normalize(vec3(s.x,.42,s.y)),normalize(vec3(-sunDir.x,.5,-sunDir.z))),0.,1.),22.);
        vec3 c=mix(mirror,skyC,win)+mix(tint,vec3(1.,1.,.96),.6)*sparkle*.75;
        // water swallows contrast with distance: the ceiling melts into the blue before its mesh ends, instead of stopping at a ruled line
        float melt=max(smoothstep(.34,.90,vEdge.y),smoothstep(.34,.06,vEdge.x))*smoothstep(6.,26.,dist);c=mix(c,mix(low,tint,.46)*1.02,melt);
        float alpha=clamp(.93+win*.03+sparkle*.1+melt*.04,0.,.97); // 열린 바다(2026-12-24) — 창 밖(비스듬히 본 수면)은 물속을 비추는 거울이라 뒤 하늘이 비치면 안 된다. 예전 값(.50 · 멀수록 .72 배)은 먼 수면 뒤로 밝은 하늘이 새어 수평으로 흰 띠가 섰다
        gl_FragColor=vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  // 격자 32 × 20(예전 48 × 24) — 물결이 면 수직으로 ±.02 남짓이라 칸 차이가 안 보이고, 짧은 쪽 물결(약 1.6)에도 5칸이 남는다. 빛 · 반짝임은 픽셀마다 계산한다
  //  먼 바다까지 잇는다(밑에서 올려다볼 때 헤엄치는 물 끝에서 수면이 끊기지 않게) — 물가 단계의 바깥 바다 그물(seaside open-sea)은 밑에서 보면 그리지 않는다
  const surfR = beach ? 4.975 : 4.975 + EX, surfL = -4.975 - EX;
  const surface = add(new T.PlaneGeometry(surfR - surfL, 5.94 + EZ, 48, 36), water, "rippling-water-surface", [(surfL + surfR) / 2, 5.56, -EZ / 2]); surface.rotation.x = -Math.PI / 2;
  // 수면 위 하늘(2026-11-15) — 뒷벽 그림은 수면 바로 위(5.87)에서 끝나 그 위가 검은 빈 곳이었다. 범고래 · 물개가 뛰어오르면 검은 몸이 검은 바탕에 묻혔다.
  //  2026-12-05 — 네모난 판의 끝이 그대로 보였다. 해변 단계는 끝이 없는 하늘(seaside.ts), 나머지는 천장 등불처럼 가장자리로 갈수록 어둠에 스민다
  if (!beach) {
    const sky = new T.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, uniforms: { lowC: { value: new T.Color(0xcfe9ee) }, highC: { value: new T.Color(0x6f9fc0) } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vUv;uniform vec3 lowC;uniform vec3 highC;void main(){vec2 q=vec2((vUv.x-.5)*2.,vUv.y);vec3 c=mix(lowC,highC,smoothstep(0.,.8,q.y));float a=(1.-smoothstep(.35,1.,abs(q.x)))*(1.-smoothstep(.25,1.,q.y));gl_FragColor=vec4(c,a*a*.92);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
    add(new T.PlaneGeometry(1, 1), sky, "sky-above-water", [0, 9.35, -3.12], [22, 7.6, 1]).renderOrder = -5;
  }
  // 돌 · 접지 그림자 · 유목은 재질마다 한 덩어리로 굽는다 — 돌 16 · 그림자 18 · 유목 10 이 따로 그리기 호출이었다(2026-11-05)
  const stones: T.BufferGeometry[] = [], shadows: T.BufferGeometry[] = [], woods: T.BufferGeometry[] = [];
  function stone(at: number[], dimensions: number[], seed: number) {
    // 꼭짓점을 이어 붙여 매끈한 법선으로(2026-11-10) — 정이십면체는 면마다 꼭짓점이 따로라 법선을 계산하면 면이 각져 보였다(돌이 아니라 다면체).
    // 매끈해진 만큼 굴곡은 한 겹 더(작은 패임) 얹는다. 무늬 좌표는 위치에서 — 원래 uv 는 이음매에서 꼭짓점을 갈라 놓는다.
    const ico = new T.IcosahedronGeometry(1, 3); ico.deleteAttribute("normal"); ico.deleteAttribute("uv");
    const g = mergeVertices(ico); ico.dispose();
    const p = g.attributes.position, colors: number[] = [], uvs: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // Rounded weathered rock, within the .92 collision envelope. The old
      // high-amplitude spikes extended beyond it and looked like stone blades.
      const r = clamp(.89 + .025 * Math.sin(x * 7 + seed) * Math.cos(y * 6 - z * 5) + .012 * Math.sin(z * 13 + x * 5) + .008 * Math.sin(y * 20 + seed),.84,.92);
      p.setXYZ(i, x * r, y * r, z * r);
      uvs.push(.5 + x * .5 + z * .22, .5 + y * .5 - z * .12);
      const shade = .80 + .22 * (y + 1) / 2 + .07 * Math.sin(y * 25 + x * 2), moss = smooth(.45, .9, y) * (.5 + .5 * Math.sin(x * 7 + z * 5 + seed)), silt = 1 - smooth(-.95, -.55, y);
      colors.push(shade * (1 - moss * .16) * (1 - silt * .18), shade * (1 + moss * .04) * (1 - silt * .12), shade * .96 * (1 - moss * .22) * (1 - silt * .05));
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2)); g.computeVertexNormals();
    stones.push(bake(g, at, dimensions, stoneRotation(seed)));
  }
  const shadowMat=new T.MeshBasicMaterial({map:softShadowTexture(),transparent:true,opacity:.35,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const contact=(x:number,z:number,w:number,d:number)=>{const g=new T.PlaneGeometry(w,d,4,4);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const px=x+p.getX(i),pz=z+p.getZ(i);p.setXYZ(i,px,heightAt(px,pz)+.012,pz);}g.computeVertexNormals();shadows.push(g);};
  // 돌 자리는 hardscapeStones 한 곳 — 물고기 길의 장애물(rockObstacles)도 같은 표를 읽는다
  for (const st of hardscapeStones(tier, beach)) { stone(st.at, st.size, st.seed); contact(st.at[0], st.at[2], st.shadow[0], st.shadow[1]); }
  if (stones.length) root.add(Object.assign(new T.Mesh(mergeGeometries(stones), rockMat), { name: "weathered-hardscape" }));
  if (shadows.length) root.add(Object.assign(new T.Mesh(mergeGeometries(shadows), shadowMat), { name: "soft-contact-shadow" }));
  stones.forEach(g => g.dispose()); shadows.forEach(g => g.dispose());
  // 자갈 — 한 알이 화면에서 몇 픽셀(반지름 .012~.11)이라 세분 1(80면 × 260 = 20.8k 삼각형)은 보이지 않는 면이었다 → 세분 0(20면, 2026-11-12 GPU 점검).
  // 세분 0 은 면마다 꼭짓점이 따로라 그대로면 각진 주사위가 된다 — 꼭짓점을 이어 매끈한 법선으로(바위와 같은 방법) 둥근 조약돌로 읽히게. 무늬 좌표는 위치에서
  const pebbleIco = new T.IcosahedronGeometry(1, 0); pebbleIco.deleteAttribute("normal"); pebbleIco.deleteAttribute("uv");
  const pebbleGeometry = mergeVertices(pebbleIco); pebbleIco.dispose();
  { const p = pebbleGeometry.attributes.position, uvs: number[] = []; for (let i = 0; i < p.count; i++) uvs.push(.5 + p.getX(i) * .5 + p.getZ(i) * .22, .5 + p.getY(i) * .5 - p.getZ(i) * .12);
    pebbleGeometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2)); pebbleGeometry.computeVertexNormals(); }
  const pebbleMat = new T.MeshStandardMaterial({ color: new T.Color(theme.rock).lerp(new T.Color(0xc9c6b4), .25), map: rockMap.map, roughness: .91 });
  const pebble = new T.InstancedMesh(pebbleGeometry, pebbleMat, 260);
  pebble.name = "graded-river-gravel"; const dummy = new T.Object3D();
  for (let i = 0; i < pebble.count; i++) {
    let x = (random(i * 4 + 5) - .5) * 9.6;
    const z = (random(i * 4 + 6) - .5) * 5.8;
    if(Math.abs(x)<1.3&&i%4) x=(i%2?1:-1)*(1.4+random(i+47)*3.2);
    if (beach && x > 3.0 && i % 3 === 0) x = 3.0 + random(i * 4 + 11) * (BEACH_RIGHT_X - 3.0);
    const s = .012 + random(i * 4 + 7) ** 3 * (Math.abs(x)<1.3?.035:.10);
    // 자갈은 월드에서 둥글게(2026-12-05) — 수조가 커지며 가로로만 3배 넘게 늘어난 큰 돌이 모래 위에 흩어져 있었다. 해변 위엔 물가 · 뒤쪽에만 작게
    const onLand = beach && bed.sample(x, z) > SURFACE_Y - .25, g = onLand ? .75 : 1.35;
    dummy.position.set(x, heightAt(x, z) + s * .12, z); dummy.scale.set(s * 1.3 * g / axes.x, s * .62 * g / axes.tall, s * g / axes.deep); dummy.rotation.set(0, i * .7, 0);
    if (onLand && i % 3) dummy.scale.setScalar(0); dummy.updateMatrix(); pebble.setMatrixAt(i, dummy.matrix);
  } root.add(pebble);
  // 먼 바닥의 바위(수조 v2 다듬기, 2026-12-24) — 헤엄치는 물 바깥(왼쪽 · 뒤)의 먼 모래는 아무것도 없는 평면이라 거리가 읽히지 않았다.
  //  낮고 둥근 바위를 무리 지어 놓는다 — 멀수록 물빛에 잠겨 깊이가 보인다. 물고기 길(헤엄 상자) 밖이라 장애물 표에는 없다. 자갈과 같은 종류의 재질 · 그리기 1번
  {
    const farIco = new T.IcosahedronGeometry(1, 1); farIco.deleteAttribute("normal"); farIco.deleteAttribute("uv");
    const farGeometry = mergeVertices(farIco); farIco.dispose();
    { const p = farGeometry.attributes.position, uvs: number[] = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = .9 + .1 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y * 2); p.setXYZ(i, x * r, y * r, z * r); uvs.push(.5 + x * .5 + z * .22, .5 + y * .5 - z * .12); }
      farGeometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2)); farGeometry.computeVertexNormals(); }
    const FAR_GROUPS = 26, FAR_EACH = 3, farMat = new T.MeshStandardMaterial({ color: new T.Color(theme.rock).lerp(new T.Color(0xd9d2bc), .6), map: rockMap.map, roughness: .93 }), far = new T.InstancedMesh(farGeometry, farMat, FAR_GROUPS * FAR_EACH); far.name = "far-seabed-rocks"; far.raycast = () => {}; far.frustumCulled = false;
    // 작은 바다에선 바위도 작게(몸 크기가 수조 폭을 따르는 것과 같은 까닭) — 9단계 바다(가로 배율 8 남짓)부터 제 크기
    const farK = clamp(axes.x / 8, .3, 1);
    for (let g = 0; g < FAR_GROUPS; g++) {
      // 뒤쪽 띠(셋 중 둘) · 왼쪽 띠 — 헤엄 상자(-5..5, -3..3)에서 .5칸 넘게 떨어진 자리만. 뭍(오른쪽) 가까이는 둑 비탈이라 뺀다
      // 모래사장이 없는 단계는 오른쪽도 바다라 뒤 띠가 오른쪽 끝까지 가고, 옆 띠는 왼쪽 · 오른쪽을 번갈아 놓는다
      const back = g % 3 !== 0, right = !beach && g % 6 === 3, gx = back ? -5 - EX * .9 + random(g * 9 + 301) * ((beach ? 5.6 : 10 + EX * .9) + EX * .9) : (right ? 1 : -1) * (5.5 + random(g * 9 + 301) * (EX * .9 - .5)), gz = back ? -3.5 - random(g * 9 + 302) * (EZ * .88 - .5) : -3 - EZ * .7 + random(g * 9 + 302) * (5.4 + EZ * .7);
      for (let i = 0; i < FAR_EACH; i++) {
        const n = g * FAR_EACH + i, r = (i ? .45 + random(n * 7 + 311) * .7 : 1.2 + random(n * 7 + 311) * 1.5) * farK, a = random(n * 7 + 312) * 6.283, d = i ? (1.6 + random(n * 7 + 313) * 2) * farK : 0;
        const x = gx + Math.cos(a) * d / axes.x, z = gz + Math.sin(a) * d / axes.deep, flat = .7 + random(n * 7 + 314) * .35;
        const cx = clamp(x, -5, 5), cz = clamp(z, -3, 3);
        dummy.position.set(x, heightAt(cx, cz) - (beach ? 0 : .04 * Math.hypot(x - cx, z - cz)) - r * flat * .3 / axes.tall, z); dummy.scale.set(r * (1 + random(n * 7 + 315) * .35) / axes.x, r * flat / axes.tall, r / axes.deep); dummy.rotation.set(0, a, 0);
        dummy.updateMatrix(); far.setMatrixAt(n, dummy.matrix);
      }
    }
    root.add(far);
  }
  // 먼 바다의 암초 능선(2026-12-30) — 뒤가 빈 물빛 한 장이라 넓은 바다가 평평한 벽지로 보였다. 놓는 장식이 아니라 지형이다: 헤엄 상자 뒤(z < -3)에만 서고, 누를 수 없고, 멀수록 물빛에 잠긴다.
  //  양옆이 높고 가운데는 낮게 비워 먼바다가 열려 보인다. 해변이 있으면 암벽 뒤 모래 비탈(위에서 내려 찍은 모래 무늬가 세로로 늘어지던 자리)을 바위 어깨로 덮는다. 그리기 1번
  {
    const H = (5.56 - WORLD.floor) * axes.tall, rocks: RidgeRock[] = [], bx = beachStart(beach);
    const put = (x: number, back: number, h: number, wide: number, floor = false) => { const z = -3 - EZ * back, cx = clamp(x, -5, 5); rocks.push({ x, y: (floor ? WORLD.floor : heightAt(cx, -3) - (beach ? 0 : .04 * Math.hypot(x - cx, -3 - z))) - H * h * .08 / axes.tall, z, w: H * h * wide, h: H * h, d: H * h * wide * .8 }); };
    const r = (k: number) => random(k + 811), left = -5 - EX;
    put(left + EX * .75, .34 + r(1) * .06, .26 + r(2) * .06, .95); put(left + EX * .35, .55 + r(3) * .08, .44 + r(4) * .08, .8); put(left + EX * 1.25, .72 + r(5) * .1, .34 + r(6) * .08, .9);
    put(-2.6 + r(7) * .8, .5 + r(8) * .1, .09 + r(9) * .04, 1.5); put(-.6 + r(10), .82 + r(11) * .1, .15 + r(12) * .05, 1.6);
    if (beach) { put(bx + .5, .2, .62, .5, true); put(bx - .1, .36, .46, .75, true); put(bx - .9, .62, .3, 1.05, true); }
    else { put(1.9 + r(13) * .8, .46 + r(14) * .08, .11 + r(15) * .04, 1.4); put(5 + EX * .1, .4 + r(16) * .06, .3 + r(17) * .06, .9); put(5 + EX * .6, .62 + r(18) * .08, .48 + r(19) * .08, .8); put(4.1, .86, .26 + r(20) * .06, 1.2); }
    const ridge = new T.Mesh(ridgeGeometry(rocks, [axes.x, axes.tall, axes.deep]), reefMat); ridge.name = "far-reef-ridges"; ridge.raycast = () => {}; root.add(ridge);
  }
  // 해변 위 작은 것들(shoreline.ts) — 조개 · 조약돌 · 불가사리 · 나뭇가지 · 마른 해초. 한 형상 · 그리기 1번
  if (beach) { const litter = shoreLitter({ x0: beachStart(beach) + .4, x1: BEACH_MESH_X - .25, z0: -2.7, z1: 2.3, top: SURFACE_Y, height: shoreBed, scale: [axes.x, axes.tall, axes.deep], random });
    if (litter) { const lm = new T.Mesh(litter, new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 })); lm.name = "shore-litter"; lm.raycast = () => {}; root.add(lm); } }
  // 뒷벽 유목 — 가지마다 24마디 × 7칸(336)이라 3단계 16가지가 5.4k 였다(2026-11-12 GPU 점검). 가지는 점 3~5개를 잇는 완만한 곡선이고
  // 뒷벽(z ≈ −2.5 ~ −2.9) 앞이라 화면에서 멀다 → 마디는 점 하나에 4개(3점 12 · 4점 16 · 5점 20), 단면은 굵은 줄기 6칸 · 잔가지 5칸
  function branch(points: number[][], radius: number) {
    woods.push(bake(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2]))), points.length * 4, radius, radius >= .1 ? 6 : 5, false), [0, WORLD.floor, 0], [1, 1, 1]));
  }
  if (theme.wood) for (const s of [-1, 1]) {
    branch([[s * 4.1, .3, -2], [s * 3.6, 1.3, -2.5], [s * 2.8, 2.5, -2.65], [s * 2.9, 3.8, -2.8]], .12);
    for (let i = 0; i < 4; i++) branch([[s * 3.8, .4 + i * .6, -2.2], [s * (3.0 - i * .22), 1.2 + i * .65, -2.4], [s * (2.7 - i * .24), 1.35 + i * .78, -2.8]], .045 + i * .009);
  }
  if(tier===3){branch([[-4.2,.3,-2.4],[-2.7,1.0,-2.55],[-1.7,2.2,-2.7],[-.3,3.0,-2.8],[1.1,3.9,-2.85]],.20);
    for(let i=0;i<5;i++)branch([[-3.2+i*.7,.8+i*.5,-2.6],[-2.8+i*.8,1.6+i*.6,-2.75],[-3.5+i*1.1,2.1+i*.65,-2.9]],.07);}
  if (woods.length) { root.add(Object.assign(new T.Mesh(mergeGeometries(woods), woodMat), { name: "gnarled-driftwood" })); woods.forEach(g => g.dispose()); }
  if (tier === 6) {
    const stoneMap = surfaceMap("stone"), ruin = new T.MeshStandardMaterial({ color: 0xb1a17b, map: stoneMap.map, bumpMap: stoneMap.bump, bumpScale: .025, roughness: .85 });
    // 기둥 둘은 형상이 따로라(새 원기둥 둘) 묶음 그리기에도 안 잡혀 그리기가 둘이었다 — 한 형상으로(2026-11-12)
    const columns: T.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const x = s * 3.65;
      columns.push(bake(new T.CylinderGeometry(.22, .29, 4.6, 16), [x, WORLD.floor + 3.1, -2.65], [1, 1, 1]));
      for (const y of [.72, 5.45]) add(boxGeometry, ruin, "column-carved-capital", [x, WORLD.floor + y, -2.65], [.75, .22, .65]);
      add(boxGeometry, ruin, "palace-stone-step", [x, WORLD.floor + .42, -2.55], [.95, .16, 1]);
    }
    merged(columns, ruin, "aged-palace-column");
    add(boxGeometry, ruin, "sunken-lintel", [0, WORLD.floor + 5.7, -2.82], [7.8, .32, .48]);
    for(let i=0;i<13;i++)add(boxGeometry,ruin,"carved-lintel-relief",[-3.3+i*.55,WORLD.floor+5.68,-2.53],[.29,.18,.055]).rotation.z=i%2?.12:-.12;
  }

  function planting(count: number, color: number, seed: number, broad: boolean) {
    const material = new T.MeshStandardMaterial({ color, roughness: .72, side: T.DoubleSide, vertexColors: true });
    // 잎 격자 12 × 4(기본 16 × 4) — 큰 단계엔 잎이 200장 넘게 인스턴스로 곱해진다. 키 큰 잎(최대 4.4)도 2차 곡선이라 12칸이면 휜 선이 매끈하다
    const geometry = leafGeometry(broad, 12, 4), colors: number[] = [], uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const midrib = Math.abs(uv.getX(i) - .5) < .05 ? 1.1 : .73 + uv.getY(i) * .27; colors.push(midrib, midrib, midrib * .86); }
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    material.onBeforeCompile = shader => {
      shader.uniforms.aquaTime = time;
      shader.vertexShader = `uniform float aquaTime;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.x += sin(aquaTime*.65+position.y*2.2+instanceMatrix[3].x*3.)*.055*pow(uv.y,1.7);
        transformed.z += cos(aquaTime*.45+instanceMatrix[3].z*2.)*.04*pow(uv.y,1.5);`);
    };
    const leaves = new T.InstancedMesh(geometry, material, count); leaves.name = broad ? "broadleaf-planting" : "ribbon-planting"; leaves.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? -1 : 1, rear = i % 3 === 0;
      const x = rear ? (random(i + seed) - .5) * 7.2 : side * (3.55 + random(i + seed) * .95);
      const z = rear ? -2.85 + random(i + seed * 2) * .55 : -2.8 + random(i + seed * 2) * 3.7;
      const h = (broad ? .35 : .8) + random(i + seed * 3) * (broad ? .9 : rear ? 2.8 : 3.6);
      dummy.position.set(x, heightAt(x, z), z); dummy.rotation.set((random(i + seed * 4) - .5) * .45, i * 2.399, (random(i + seed * 5) - .5) * .55);
      dummy.scale.set(broad ? .5 + random(i + 8) * .6 : 1, h, 1); dummy.updateMatrix(); leaves.setMatrixAt(i, dummy.matrix);
    } root.add(leaves);
  }
  planting(theme.density, theme.foliage, tier * 31, false);
  planting(Math.round(theme.density * .65), theme.accent, tier * 43, true);
  // 앞쪽 잔디 — 한 잎이 높이 .18~.47 · 폭 .05 라 고운 잎(128 삼각형 × 144 = 18.4k)은 화면에서 한두 픽셀 폭이었다 → 6 × 2(24 삼각형, 2026-11-12). 가운데 열이 남아 잎맥 솟음은 그대로
  const carpetGeometry=leafGeometry(false,6,2),carpet=new T.InstancedMesh(carpetGeometry,new T.MeshStandardMaterial({color:theme.foliage,roughness:.9,side:T.DoubleSide}),144);
  carpet.name="foreground-grass-tufts";
  for(let i=0;i<carpet.count;i++){const group=Math.floor(i/6),side=group%2?1:-1,x=side*(1.6+random(group+tier*11)*2.9),z=-2.5+random(group+tier*13)*5.0;
    dummy.position.set(x+(i%6)*.025,heightAt(x,z),z);dummy.scale.set(.65,.18+random(i+55)*.29,.7);dummy.rotation.set(.1,i*2.399,(random(i+19)-.5)*.8);dummy.updateMatrix();carpet.setMatrixAt(i,dummy.matrix);}root.add(carpet);

  // Back-corner filter intake and tubing give the scene a tangible aquarium scale.
  const pipe = new T.MeshStandardMaterial({ color: 0x56746e, roughness: .25, metalness: .25 });
  // 관과 흡입구 고리 일곱은 한 덩어리 — 고리마다 새 형상 · 그리기 호출이었다. 고리 형상 하나를 옮겨 붙인다
  const ring = new T.TorusGeometry(.09, .016, 5, 12), intake: T.BufferGeometry[] = [new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-4.75, WORLD.floor + .7, -2.85), new T.Vector3(-4.75, 4.7, -2.85), new T.Vector3(-4.65, 5.5, -2.6), new T.Vector3(-4.2, 5.5, -2.4)]), 30, .055, 8, false)];
  for (let i = 0; i < 7; i++) intake.push(bake(ring.clone(), [-4.75, WORLD.floor + .45 + i * .075, -2.85], [1, 1, 1], [Math.PI / 2, 0, 0]));
  root.add(Object.assign(new T.Mesh(mergeGeometries(intake), pipe), { name: "filter-glass-pipe" }));
  ring.dispose(); intake.forEach(g => g.dispose());
  // 산소 거품 — 점 입자 한 묶음(그리기 한 번). 양쪽 뒤 모서리에서 수면까지 올라가 톡 터진다
  const bubbles = bubbleStream({ count: 160, origin: i => [(i % 2 ? -1 : 1) * 4.35 + (random(i + 3) - .5) * .08, -1.8 + (random(i + 9) - .5) * .08],
    bottom: WORLD.floor + .2, top: 5.5, size: [.045, .11], speed: [.3, .6], opacity: .5, wobble: .09, seed: tier });
  bubbles.points.name = "diffuser-bubbles"; root.add(bubbles.points);
  // 빛줄기는 후처리가 그린다(post.ts 의 god rays, 2026-12-30) — 예전의 세워 둔 판 여섯 장은 수조를 넓혀도 폭 · 길이가 1단계 그대로라 수면 밑에 네모로 떠 보였다
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) { dustPositions[i * 3] = (random(i + 908) - .5) * 9.6; dustPositions[i * 3 + 1] = (random(i + 909) - .5) * 10.6; dustPositions[i * 3 + 2] = (random(i + 910) - .5) * 5.6; }
  const dustGeometry = new T.BufferGeometry(); dustGeometry.setAttribute("position", new T.BufferAttribute(dustPositions, 3));
  const dust = new T.Points(dustGeometry, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { aquaTime: time },
    vertexShader: "uniform float aquaTime;varying float vHi;varying float vTw;void main(){vec3 p=position;p.x+=sin(aquaTime*.16+p.y*1.3+p.z)*.12;p.y+=sin(aquaTime*.22+p.z*1.1+p.x)*.14;vHi=smoothstep(-5.,5.,p.y);vTw=.55+.45*sin(aquaTime*1.8+p.x*5.+p.y*3.);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((36.+18.*vHi)/-mv.z,1.4,4.0);}",
    fragmentShader: "varying float vHi;varying float vTw;void main(){float r=length(gl_PointCoord-.5);float a=smoothstep(.5,.08,r)*(.14+.16*vHi)*vTw;gl_FragColor=vec4(.68,.92,.96,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" })); dust.name = "suspended-water-particles"; dust.raycast = () => {}; root.add(dust);
  // 수조 안 물건은 안 움직인다 — 행렬을 한 번 계산해 두고 매 프레임 다시 짜지 않는다(넓히면 scene 이 root 만 다시 계산한다)
  root.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  const ALGAE=new T.Color(0x3d4c37),algaeLow=ALGAE.clone().multiplyScalar(.5),waterLow=new T.Color(theme.water).multiplyScalar(.48),waterHigh=new T.Color(theme.top);
  // 물가 — 월드 높이 → root 안 높이 → 물가(root 안) → 월드 x(넓힌 만큼)
  // 물속에선 암초 두께만큼 물린다(reefReach) — 물고기가 바위 속을 지나지 않게. 모래 턱 위(포유류가 걷는 높이)는 그대로
  //  동굴 처마가 더 나온 자리는 그만큼 더(caveReach) — 물고기가 처마를 뚫지 않고 얼굴 앞을 지나간다
  const den = beach ? shoreReef(tier, beach, axes).cave : null;
  const shoreX = beach ? (y: number, z = 0) => { const ly = WORLD.floor + (y - WORLD.floor) / root.scale.y, lz = z / root.scale.z; return (shoreLocal(ly, lz, beach) - reefReach(ly, BEACH_SHELF, axes.x) - caveReach(den!, (ly - WORLD.floor) * axes.tall, lz * axes.deep) / axes.x) * root.scale.x; } : undefined;
  if (!BUILTIN_PROPS) for (const o of [...root.children]) if (BUILTIN_PROP_NAMES.includes(o.name)) { root.remove(o); o.traverse((m) => { if (m instanceof T.Mesh || m instanceof T.Points) { m.geometry.dispose(); } }); }
  // 깊이에 따라 잃는 빛 — 큰 수조일수록 깊다. 붉은빛이 먼저 사라진다. 2026-12-30 — .92 · .40 · .20 은 바닥 모래 · 물고기 색을 회녹색으로 죽였다(맑은 얕은 바다가 아니라 흐린 물) → 붉은빛을 덜 잃는다
  const depthK = Math.min(1.6, .28 + .28 * axes.tall), loss = [.60 * depthK, .24 * depthK, .13 * depthK] as const;
  return { root, floor, heightAt, landShade, cutTunnel(back) { cutAt.value.set(back === null ? 0 : TUNNEL_R + TUNNEL_SKIN, back ?? 0); }, sea: { top: SURFACE_Y, shore: !!beach, loss }, setSeaColors(deep, shallow) { seaside?.setColors(deep, shallow); }, ...(beach ? { shoreX, beachRest: { x: 5.8, top: BEACH_TOP, right: BEACH_RIGHT_X } } : {}), setWater(cleanliness) {
    // 물이 갈리는 동안 프레임마다 불린다 — 색을 새로 만들지 않는다(2026-11-12)
    const murk=clamp((60-cleanliness)/100,0,.55);
    backdrop.uniforms.murk.value=murk;
    backdrop.uniforms.low.value.copy(waterLow).lerp(algaeLow,murk);
    backdrop.uniforms.high.value.copy(waterHigh).lerp(ALGAE,murk);
  }, setNear(k) { backdrop.uniforms.near.value = k; }, animate(seconds) {
    time.value = seconds; keeper?.update(seconds);
    bubbles.update(seconds);
  }, dispose(){disposed=true;photo?.dispose();ground.forEach(g=>g.dispose());emptyBackdrop.dispose();},
  scenery: () => (backdrop.uniforms.photoReady.value ? backdrop.uniforms.scenery.value as T.Texture : null) } as Habitat;
}
