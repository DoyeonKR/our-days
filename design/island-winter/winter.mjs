/* 섬의 겨울 그림 굽기(2026-12-30) — 우리 가을 마을 그림(public/island/village-autumn-v1.webp)의 점 하나하나를 눈 색으로 바꾼다.
   다시 줄이거나 격자에 맞추지 않는다(원본이 깨끗한 정수 격자가 아니라 뭉개진다). 실행: node design/island-winter/winter.mjs */
import sharp from "sharp";
const SRC = "public/island/village-autumn-v1.webp", OUT = "public/island/village-winter-v1.webp";
const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H, out = Buffer.from(data);
const hue = new Float32Array(N), sat = new Float32Array(N), val = new Float32Array(N), lum = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const r = data[i * 3] / 255, g = data[i * 3 + 1] / 255, b = data[i * 3 + 2] / 255, M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  hue[i] = d < 1e-4 ? 0 : ((M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60); sat[i] = M ? d / M : 0; val[i] = M; lum[i] = 0.3 * r + 0.59 * g + 0.11 * b;
}
const poly = (pts) => { const m = new Uint8Array(N); for (let y = 0; y < H; y++) { const xs = []; for (let k = 0; k < pts.length; k++) { const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % pts.length]; if (ay > y !== by > y) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, xs[k + 1]); x++) m[y * W + x] = 1; } return m; };
const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const ramp = (cs) => { const a = cs.map(hex); return (t) => { const u = Math.max(0, Math.min(0.9999, t)) * (a.length - 1), k = Math.floor(u), f = u - k; return a[k].map((c, j) => c + (a[k + 1][j] - c) * f); }; };
const SNOW = ramp(["#6f8fae", "#9ab4c6", "#bdd1de", "#dbe8f1", "#f0f6fb", "#ffffff"]), PINE = ramp(["#0d1b1c", "#1b3532", "#2d5148", "#4c7466"]);
const put = (i, c) => { out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2]; };
const clamp = (x) => Math.max(0, Math.min(1, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 넓은 흐림 — 고른 점만 센다(누적 합) */
const blur = (src, mask, r) => { const s = new Float64Array((W + 1) * (H + 1)), c = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, k = (y + 1) * (W + 1) + x + 1, m = mask[i]; s[k] = s[k - 1] + s[k - W - 1] - s[k - W - 2] + (m ? src[i] : 0); c[k] = c[k - 1] + c[k - W - 1] - c[k - W - 2] + (m ? 1 : 0); }
  const o = new Float32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1), f = (a) => a[y1 * (W + 1) + x1] - a[y0 * (W + 1) + x1] - a[y1 * (W + 1) + x0] + a[y0 * (W + 1) + x0], n = f(c); o[y * W + x] = n ? f(s) / n : -1; } return o; };

const HOUSE = poly([[95, 380], [300, 215], [500, 400], [470, 590], [440, 600], [380, 630], [270, 640], [110, 620], [50, 430]]);
const DOOR = poly([[250, 620], [250, 470], [280, 440], [330, 440], [352, 470], [352, 620]]);
const ROOF = poly([[0, 300], [60, 200], [400, 200], [450, 260], [512, 395], [500, 432], [470, 425], [395, 330], [300, 245], [215, 310], [110, 425], [0, 425]]);
const SEA = poly([[440, 0], [1195, 0], [1195, 640], [700, 640], [560, 520], [505, 420], [440, 280]]);
const LAWN = poly([[395, 612], [560, 600], [700, 590], [770, 632], [832, 650], [828, 742], [960, 768], [1040, 775], [1036, 815], [1090, 836], [1195, 836], [1195, 1316], [0, 1316], [0, 782], [90, 800], [120, 815], [190, 812], [240, 770], [262, 722], [300, 728], [440, 716], [444, 690], [415, 660]]);
const CAN = poly([[90, 790], [90, 735], [120, 722], [190, 722], [238, 715], [238, 748], [192, 812], [115, 812]]);
const LAMP = poly([[1010, 980], [1010, 950], [1062, 880], [1100, 880], [1146, 950], [1146, 1316], [1010, 1316]]);

// 1) 물 · 하늘 — 차갑게
for (let i = 0; i < N; i++) if (SEA[i] && hue[i] > 185 && hue[i] < 240 && sat[i] > 0.2) {
  const y = (i / W) | 0, sky = y < 282, g = lum[i] * 255, k = sky ? 0.4 : 0.34, c = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]].map((v) => v + (g - v) * k);
  put(i, sky ? [c[0] * 0.62 + 92, c[1] * 0.62 + 96, c[2] * 0.6 + 100] : [c[0] * 0.9 + 6, c[1] * 0.94 + 8, c[2] * 0.96 + 6]);
}
// 2) 잔디 → 눈밭. 디딤돌은 쓸어 둔 듯 남기고, 낙엽 · 풀꽃은 눈에 덮는다
const stone = new Uint8Array(N), grass = new Uint8Array(N), yard = new Uint8Array(N);
for (let i = 0; i < N; i++) { const tuft = hue[i] > 14 && hue[i] < 110 && sat[i] > 0.42; if (!LAWN[i] && !CAN[i] && !LAMP[i]) continue; if ((CAN[i] || LAMP[i]) && !tuft) continue; yard[i] = 1; if (sat[i] < 0.56 && hue[i] > 20 && hue[i] < 56 && val[i] > 0.56 && !CAN[i] && !LAMP[i]) stone[i] = 1; else if (hue[i] > 47 && hue[i] < 110) grass[i] = 1; }
const stoneSoft = blur(Float32Array.from(stone), yard, 4), low = blur(lum, grass, 14), avg = (() => { let s = 0, c = 0; for (let i = 0; i < N; i++) if (grass[i]) { s += lum[i]; c++; } return s / c; })();
const snowy = new Uint8Array(N);
const open = blur(Float32Array.from(yard), new Uint8Array(N).fill(1), 26), shade = open.map((v) => sm(0.92, 0.45, v));
for (let i = 0; i < N; i++) { if (!yard[i]) continue; const base = low[i] < 0 ? avg : low[i], keep = stoneSoft[i] > 0.42 && (stone[i] || lum[i] < base);
  if (keep) { const g = lum[i] * 255; put(i, [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]].map((v, j) => (v + (g - v) * 0.55) * 0.92 + [6, 14, 24][j])); continue; }
  snowy[i] = 1; const fine = grass[i] ? (lum[i] - base) * 0.75 : 0, rim = stoneSoft[i] > 0.2 ? -0.1 : 0; const x = i % W, y = (i / W) | 0, X = Math.floor(x / 5), Y = Math.floor(y / 5);
  // 바람에 쌓인 결 — 비스듬한 둔덕의 그늘(다섯 점짜리 도트로) · 집 · 화단 · 울타리 밑의 그늘 · 드문 반짝임
  const drift = Math.sin(X * 0.055 + Y * 0.21 + 1.4 * Math.sin(X * 0.031 + 1)) + 0.6 * Math.sin(X * 0.12 - Y * 0.33 + 2), dune = Math.round(sm(0.35, 1.35, drift) * 4) / 4, spark = ((X * 73856093) ^ (Y * 19349663)) % 211 === 0 ? 0.2 : 0;
  put(i, SNOW(0.74 - dune * 0.2 - 0.3 * shade[i] + (base - avg) * 0.7 + fine * 1.25 + rim + spark)); }
// 3) 초가지붕 — 결은 남기고 눈을 얹는다. 처마 끝은 짚이 드러난다
const straw = new Uint8Array(N); for (let i = 0; i < N; i++) if (ROOF[i] && hue[i] > 22 && hue[i] < 52 && sat[i] > 0.42) straw[i] = 1;
const eave = new Float32Array(N); for (let x = 0; x < W; x++) { let d = 99; for (let y = 470; y >= 0; y--) { const i = y * W + x; if (straw[i]) { d++; eave[i] = d; } else if (!ROOF[i]) d = 0; } }
const roofLow = blur(lum, straw, 10);
for (let i = 0; i < N; i++) if (ROOF[i] && (straw[i] || (hue[i] > 50 && hue[i] < 130 && sat[i] > 0.3)) && val[i] > 0.16) { const x = i % W, edge = 24 + 9 * Math.sin(x * 0.11) + 6 * Math.sin(x * 0.041 + 2); if (straw[i] && eave[i] < edge) continue; snowy[i] = 1; put(i, SNOW(0.66 + (lum[i] - roofLow[i]) * 1.5 + (roofLow[i] - 0.42) * 0.7)); }
// 4) 풀 · 나무 · 섬의 숲 — 밝은 잎은 눈, 그늘은 짙은 솔빛. 붉은 꽃은 겨울 열매로 남긴다
const leaf = new Uint8Array(N);
for (let i = 0; i < N; i++) { if (yard[i] || snowy[i] || DOOR[i] || CAN[i]) continue; const h = hue[i], y = (i / W) | 0, x = i % W;
  const green = (h > 50 && h < 175 && sat[i] > 0.24) || (!HOUSE[i] && h > 40 && h <= 50 && sat[i] > 0.5 && val[i] > 0.5), maple = !HOUSE[i] && x < 330 && y < 330 && h > 8 && h < 50 && sat[i] > 0.6 && val[i] > 0.42;
  const bloom = ((x > 850 && y > 580 && y < 740) || (x < 60 && y > 800)) && val[i] > 0.6 && ((h > 32 && h < 62 && sat[i] > 0.6) || (h > 260 && h < 330))
    || (x > 860 && x < 1070 && y > 580 && y < 715 && ((h > 250 && h < 350 && sat[i] > 0.14 && val[i] > 0.34) || (h > 26 && h < 62 && sat[i] > 0.55 && val[i] > 0.72))); if (green || maple || bloom) leaf[i] = 1; }
const leafLow = blur(lum, leaf, 9);
for (let i = 0; i < N; i++) if (leaf[i]) { const y = (i / W) | 0, top = leaf[i - W * 7] ? 0 : 0.2, far = y < 420 ? 0.08 : 0, k = (lum[i] - leafLow[i]) * 2.1 + (lum[i] - 0.3) * 1.25 + 0.5 + top + far; if (k > 0.44) { snowy[i] = 1; put(i, SNOW(0.34 + (k - 0.44) * 1.05)); } else put(i, PINE(k * 1.9)); }
// 5) 눈 모자 — 울타리 · 부두 · 바위 · 계단 · 통 · 등처럼 위가 트인 물건의 윗머리
const thing = new Uint8Array(N); for (let i = 0; i < N; i++) { const y = (i / W) | 0; if (snowy[i] || leaf[i] || yard[i] || straw[i] || y < 300) continue; const h = hue[i]; if (CAN[i] || LAMP[i] || (h < 52 && sat[i] < 0.75) || sat[i] < 0.2) thing[i] = 1; }
const solid = blur(Float32Array.from(thing), new Uint8Array(N).fill(1), 2);
for (let x = 0; x < W; x++) for (let y = 312; y < H - 20; y++) { const i = y * W + x; if (HOUSE[i] && !(y > 600)) continue; if (solid[i] < 0.62 || solid[i - W * 5] > 0.4) continue; let deepEnough = 0; for (let k = 4; k < 20; k += 4) if (solid[i + W * k] > 0.5) deepEnough++; if (deepEnough < 3) continue; const t = 8 + Math.round(3 * Math.sin(x * 0.19)); for (let k = -3; k < t; k++) { const j = i + W * k; put(j, SNOW(k < t - 3 ? 0.97 : 0.62)); snowy[j] = 1; } y += t + 12; }
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 90, effort: 6 }).toFile(OUT);
console.log(OUT, (await sharp(OUT).metadata()).width);
