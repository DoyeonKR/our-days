// 칸끼리 겹친 기준 시트를 V4 빌더가 읽게 칸 사이를 벌린다(2026-12-08 — 다윈의 청새치: 옆모습 주둥이와 위 모습 가슴지느러미가 x 로 겹쳐
// v4-build.mjs 의 '세로줄 비었는지' 칸 나누기가 두 칸을 하나로 봤다).
// 사용법: node design/aqua3d-review/boss-refs/sheet-respace.mjs <시트> <출력> <칸 가운데 x,…> [틈 px=60]
//   배경은 가장자리에서 채운다(채도 30 미만 · 이웃 색 차이 6 미만). 남은 덩어리를 가운데 x 가 가장 가까운 칸에 붙이고,
//   칸마다 통째로 옆으로 옮겨 칸 사이에 빈 세로줄이 틈만큼 생기게 한다. 바탕은 시트의 배경 평균색, 그림 픽셀은 그대로.
import { createRequire } from 'module';
const sharp = createRequire(process.cwd() + '/package.json')('sharp');
const [inp, out, centersArg, gapArg] = process.argv.slice(2);
const centers = centersArg.split(',').map(Number);
const GAP = Number(gapArg ?? 60);
const { data, info } = await sharp(inp).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const w = info.width, h = info.height, N = w * h;
const sat = (i) => { const a = i * 3; return Math.max(data[a], data[a + 1], data[a + 2]) - Math.min(data[a], data[a + 1], data[a + 2]); };
const diff = (i, j) => Math.hypot(data[i * 3] - data[j * 3], data[i * 3 + 1] - data[j * 3 + 1], data[i * 3 + 2] - data[j * 3 + 2]);
const bg = new Uint8Array(N), q = new Int32Array(N); let hd = 0, tl = 0;
const seed = (i) => { if (!bg[i] && sat(i) < 30) { bg[i] = 1; q[tl++] = i; } };
for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
while (hd < tl) {
  const i = q[hd++], x = i % w;
  for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
    if (j >= 0 && j < N && !bg[j] && sat(j) < 30 && diff(i, j) < 6) { bg[j] = 1; q[tl++] = j; }
  }
}
let mr = 0, mg = 0, mb = 0, mn = 0;
for (let i = 0; i < N; i += 31) if (bg[i]) { mr += data[i * 3]; mg += data[i * 3 + 1]; mb += data[i * 3 + 2]; mn++; }
const BG = [Math.round(mr / mn), Math.round(mg / mn), Math.round(mb / mn)];
// 덩어리 → 칸
const view = new Int8Array(N).fill(-1), st = new Int32Array(N);
for (let s0 = 0; s0 < N; s0++) {
  if (bg[s0] || view[s0] >= 0) continue;
  const mem = []; let sp = 0, sx = 0; st[sp++] = s0; view[s0] = 9;
  while (sp) { const i = st[--sp]; mem.push(i); sx += i % w; const x = i % w; for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < N && !bg[j] && view[j] < 0) { view[j] = 9; st[sp++] = j; } }
  if (mem.length < 30) { for (const i of mem) { view[i] = -1; bg[i] = 1; } continue; }
  const cx = sx / mem.length; let best = 0;
  for (let k = 1; k < centers.length; k++) if (Math.abs(centers[k] - cx) < Math.abs(centers[best] - cx)) best = k;
  for (const i of mem) view[i] = best;
}
// 칸마다 x 범위 → 새 자리
const lo = centers.map(() => w), hi = centers.map(() => -1);
for (let i = 0; i < N; i++) { const v = view[i]; if (v >= 0) { const x = i % w; if (x < lo[v]) lo[v] = x; if (x > hi[v]) hi[v] = x; } }
const shift = []; let cur = GAP;
for (let k = 0; k < centers.length; k++) { shift.push(cur - lo[k]); cur += hi[k] - lo[k] + 1 + GAP; }
const W = cur;
const o = Buffer.alloc(W * h * 3);
for (let i = 0; i < W * h; i++) { o[i * 3] = BG[0]; o[i * 3 + 1] = BG[1]; o[i * 3 + 2] = BG[2]; }
for (let i = 0; i < N; i++) {
  const v = view[i]; if (v < 0) continue;
  const x = i % w, y = (i / w) | 0, j = y * W + x + shift[v];
  o[j * 3] = data[i * 3]; o[j * 3 + 1] = data[i * 3 + 1]; o[j * 3 + 2] = data[i * 3 + 2];
}
await sharp(o, { raw: { width: W, height: h, channels: 3 } }).png().toFile(out);
console.log('views', centers.map((c, k) => `${lo[k]}-${hi[k]}`).join(' '), '→ width', W, 'bg', BG.join(','));
