// 기준 시트의 옆모습 칸만 오려 주인 카드(512 투명, 기존 주인 카드와 같은 약 392px 채움) + sm 을 만든다(2026-12-08 — 물고기 몸이 아닌 주인:
// 빙벽 밑의 대왕오징어 · 심연의 크라켄. V4 빌더를 안 타서 v4-refs/<key>-side.png 가 없다).
// 사용법: node design/aqua3d-review/boss-refs/sheet-side-card.mjs <시트> <boss key> <옆모습 칸의 오른쪽 끝 x>
//   배경은 가장자리에서 채운다(채도 30 미만 · 이웃 색 차이 6 미만) · 가운데 x 가 끝 x 보다 왼쪽인 덩어리만 남긴다 · 가장자리 1px 은 반투명.
import { createRequire } from 'module';
const sharp = createRequire(process.cwd() + '/package.json')('sharp');
const [inp, key, edgeArg] = process.argv.slice(2);
const EDGE = Number(edgeArg);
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
  for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < N && !bg[j] && sat(j) < 30 && diff(i, j) < 6) { bg[j] = 1; q[tl++] = j; }
}
// 팔 사이에 갇힌 배경(가장자리와 안 이어져 채우기가 못 닿는다 — 크라켄) — 배경 평균색에 가깝고 채도가 낮은 덩어리(200px 이상)도 배경
let mr = 0, mg = 0, mb = 0, mn = 0;
for (let i = 0; i < N; i += 31) if (bg[i]) { mr += data[i * 3]; mg += data[i * 3 + 1]; mb += data[i * 3 + 2]; mn++; }
mr /= mn; mg /= mn; mb /= mn;
const bgLike = (i) => !bg[i] && sat(i) < 30 && Math.hypot(data[i * 3] - mr, data[i * 3 + 1] - mg, data[i * 3 + 2] - mb) < 14;
{
  const lab = new Uint8Array(N), stk = new Int32Array(N);
  for (let s0 = 0; s0 < N; s0++) {
    if (lab[s0] || !bgLike(s0)) continue;
    const mem = []; let sp = 0; stk[sp++] = s0; lab[s0] = 1;
    while (sp) { const i = stk[--sp]; mem.push(i); const x = i % w; for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < N && !lab[j] && bgLike(j)) { lab[j] = 1; stk[sp++] = j; } }
    if (mem.length >= 200) for (const i of mem) bg[i] = 1;
  }
}
const keep = new Uint8Array(N), seen = new Uint8Array(N), st = new Int32Array(N);
for (let s0 = 0; s0 < N; s0++) {
  if (bg[s0] || seen[s0]) continue;
  const mem = []; let sp = 0, sx = 0; st[sp++] = s0; seen[s0] = 1;
  while (sp) { const i = st[--sp]; mem.push(i); sx += i % w; const x = i % w; for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < N && !bg[j] && !seen[j]) { seen[j] = 1; st[sp++] = j; } }
  if (mem.length >= 30 && sx / mem.length < EDGE) for (const i of mem) keep[i] = 1;
}
let x0 = w, y0 = h, x1 = -1, y1 = -1;
const rgba = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  if (!keep[i]) continue;
  const x = i % w, y = (i / w) | 0;
  const edge = !keep[i - 1] || !keep[i + 1] || !keep[i - w] || !keep[i + w];
  rgba[i * 4] = data[i * 3]; rgba[i * 4 + 1] = data[i * 3 + 1]; rgba[i * 4 + 2] = data[i * 3 + 2]; rgba[i * 4 + 3] = edge ? 140 : 255;
  if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
}
const fish = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
  .resize(392, 392, { fit: 'inside', kernel: 'lanczos3' }).png().toBuffer({ resolveWithObject: true });
const card = `public/aqua/fish/boss_${key}.webp`;
await sharp({ create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: fish.data, left: Math.floor((512 - fish.info.width) / 2), top: Math.floor((512 - fish.info.height) / 2) }])
  .webp({ quality: 90, alphaQuality: 95 }).toFile(card);
await sharp(card).resize(192, 192).webp({ quality: 88, alphaQuality: 92 }).toFile(`public/aqua/fish/sm/boss_${key}.webp`);
console.log(card, `${x1 - x0 + 1}x${y1 - y0 + 1}`, '→', `${fish.info.width}x${fish.info.height}`);
