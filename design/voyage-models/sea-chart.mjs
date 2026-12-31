// 바다 지도 그림 — 게임의 섬 지형(placeHeight)을 위에서 내려다본 위성 사진처럼 굽는다. 섬마다 제 높이 · 바닷가 · 여울을 그대로 쓰고, 자리는 src/lib/voyagechart.ts
// 쓰기: node design/voyage-models/sea-chart.mjs → public/voyage/chart.webp(936×1085). 섬 모양 · 자리를 바꾸면 다시 굽고 CHART_SRC 의 v 를 올린다
import { mkdirSync } from "node:fs"; import { createRequire } from "node:module"; import path from "node:path";
import { PLACES, placeHeight } from "../../src/lib/voyage.ts"; import { CHART_AT, CHART_H, CHART_W } from "../../src/lib/voyagechart.ts";
const sharp = createRequire(process.cwd() + "/x.js")("sharp"), K = 2.4, W = Math.round(CHART_W * K), H = Math.round(CHART_H * K), OUT = process.argv[2] ?? "public/voyage/chart.webp";
const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, s = 1) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b; };
const fbm = (x, y, s = 1, n = 5) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < n; i++) { v += a * noise(x * f, y * f, s + i); a *= 0.5; f *= 2.03; } return v; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/* 땅 빛: 바닷가 · 낮은 땅 · 높은 땅 · 바위(비탈) — 섬마다 제 기후 */
const SKIN = { base: [[222, 205, 160], [104, 140, 66], [58, 98, 48], [132, 124, 106]], ice: [[196, 220, 232], [226, 238, 246], [248, 252, 255], [150, 182, 204]], basalt: [[92, 84, 76], [98, 116, 58], [70, 94, 50], [62, 58, 56]], abyss: [[86, 74, 112], [72, 60, 104], [104, 84, 150], [52, 46, 78]], cape: [[238, 226, 196], [118, 142, 78], [92, 116, 66], [150, 140, 122]], temple: [[224, 206, 164], [126, 142, 74], [88, 114, 60], [168, 150, 122]], cliff: [[196, 188, 160], [112, 134, 78], [78, 106, 60], [140, 134, 124]], reef: [[238, 226, 182], [106, 148, 70], [64, 108, 54], [84, 80, 76]], wetland: [[190, 178, 122], [138, 152, 78], [104, 130, 66], [130, 122, 90]], hall: [[226, 210, 166], [74, 132, 62], [44, 100, 48], [120, 128, 110]], gorge: [[208, 200, 176], [92, 124, 74], [180, 190, 188], [128, 126, 122]], squid: [[206, 192, 158], [98, 126, 88], [74, 104, 74], [118, 118, 114]] };
const R = 30 * K, isles = PLACES.map((p) => ({ p, x: CHART_AT[p.key][0] * W, y: CHART_AT[p.key][1] * H - 1 * K, s: (p.r * 1.32) / (24 * K), skin: SKIN[p.biome] ?? SKIN.base }));
const buf = Buffer.alloc(W * H * 3), L = [-0.55, -0.62, 0.56];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  /* 깊은 바다 — 해저 산맥이 비쳐 보이는 짙은 파랑 */
  const u = x / W, v = y / H, r = Math.hypot(u - 0.52, (v - 0.5) * 1.1), n = fbm(x / 150, y / 150, 3), e = 6, gx = fbm((x + e) / 78, y / 78, 9) - fbm((x - e) / 78, y / 78, 9), gy = fbm(x / 78, (y + e) / 78, 9) - fbm(x / 78, (y - e) / 78, 9);
  let c = mix([22, 96, 140], [7, 34, 66], sm(0.08, 0.62, r + (n - 0.5) * 0.34)); const lit = cl(1 + (gx * L[0] + gy * L[1]) * 2.6, 0.72, 1.34); c = c.map((q) => q * lit);
  const wv = fbm(x / 9 + y / 26, y / 5, 21, 3); c = c.map((q) => q * (0.95 + wv * 0.1));
  for (const s of isles) { const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy); if (d > R * 1.9) continue;
    const px = s.p.x + dx * s.s, pz = s.p.z + dy * s.s, h = placeHeight(s.p, px, pz);
    /* 여울 — 섬 둘레 물이 옥빛으로 밝아진다 */
    const halo = Math.exp(-((d / (R * 0.98)) ** 2.6)) * (s.p.biome === "abyss" ? 0.35 : 0.62); c = mix(c, s.p.biome === "ice" ? [96, 178, 206] : s.p.biome === "abyss" ? [70, 62, 150] : [38, 158, 172], halo);
    if (h > -20) { const t = sm(-15, -0.6, h); c = mix(c, s.p.biome === "abyss" ? [120, 110, 220] : [128, 224, 208], t * 0.62); }
    if (h > -0.9) { const g = 2.2, hx = placeHeight(s.p, px + g, pz) - placeHeight(s.p, px - g, pz), hy = placeHeight(s.p, px, pz + g) - placeHeight(s.p, px, pz - g), q = Math.hypot(hx, hy) / (2 * g), l = Math.hypot(hx, hy, 2 * g * 1.4), nl = (-hx * L[0] - hy * L[1] + 2 * g * 1.4 * L[2]) / l;
      const up = cl(h / Math.max(8, s.p.tall)), tx = fbm(px / 7, pz / 7, 31, 4); let land = mix(s.skin[1], s.skin[2], sm(0.12, 0.75, up + (tx - 0.5) * 0.5)); land = mix(land, s.skin[3], sm(0.55, 1.5, q) * 0.8); land = mix(s.skin[0], land, sm(0.5, 2.6, h + (tx - 0.5) * 1.6)); land = land.map((z) => z * (0.42 + nl * 0.95) * (0.82 + tx * 0.36));
      const edge = sm(-0.9, 0.25, h); c = mix(mix(c, [236, 250, 250], 0.75), land, edge); } }
  const vig = 1 - sm(0.42, 0.86, Math.hypot(u - 0.5, v - 0.5)) * 0.42, i = (y * W + x) * 3; for (let k = 0; k < 3; k++) buf[i + k] = cl(c[k] * vig, 0, 255);
}
/* 해도 눈금 — 옅은 경위선과 나침반 장미 */
const line = (n, len, f) => Array.from({ length: n }, (_, i) => f(((i + 1) / (n + 1)) * len)).join(""), cx = 0.105 * W, cy = 0.115 * H, q = 26 * K;
const rose = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, r = i % 4 === 0 ? q : i % 2 === 0 ? q * 0.66 : q * 0.42, b = 0.2, w = q * 0.2, P = (t, m) => `${(cx + Math.sin(t) * m).toFixed(1)},${(cy - Math.cos(t) * m).toFixed(1)}`; return `<polygon points="${P(a, r)} ${P(a + b, w)} ${cx},${cy}" fill="#fff" opacity="${i % 4 === 0 ? 0.85 : 0.5}"/><polygon points="${P(a, r)} ${P(a - b, w)} ${cx},${cy}" fill="#9fd6e8" opacity="${i % 4 === 0 ? 0.45 : 0.25}"/>`; }).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g stroke="#cdf2ff" stroke-opacity=".10" stroke-width="1.4">${line(5, W, (x) => `<path d="M${x} 0V${H}"/>`)}${line(6, H, (y) => `<path d="M0 ${y}H${W}"/>`)}</g><g fill="none" stroke="#dff6ff" stroke-opacity=".45"><circle cx="${cx}" cy="${cy}" r="${q * 0.84}" stroke-width="1.6"/><circle cx="${cx}" cy="${cy}" r="${q * 0.74}" stroke-width=".9"/></g>${rose}<path d="M${cx - 5} ${cy - q - 6}v-13l10 13v-13" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
mkdirSync(path.dirname(OUT), { recursive: true }); const f = await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: Buffer.from(svg) }]).webp({ quality: 82, effort: 6 }).toFile(OUT); console.log(OUT, `${W}x${H}`, f.size);
