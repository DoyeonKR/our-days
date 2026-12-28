// 낚시터별 새 물고기 모음 그림(2026-12-28) — 게임 카드(public/aqua/fish — 모델을 찍은 것)로만 만든다. 참고 사진은 안 들어간다.
//   node design/aqua3d-review/spots170/sheet.mjs [낚시터 key…]  → design/aqua3d-review/spots170/review-<낚시터>.webp
import sharp from 'sharp';
import {SPOTS} from '../../../src/lib/fishing.ts';
import {GRADES} from '../../../src/lib/aquarium.ts';
import {SPOT_FAMILIES} from '../../../src/lib/spotfamilies.ts';
const pick = process.argv.slice(2), W = 1080, HEAD = 120, ROW = 236, CW = W / 2, font = `font-family="Apple SD Gothic Neo, Pretendard, sans-serif"`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const spot of SPOTS) {
  const F = SPOT_FAMILIES.filter((f) => f.spot === spot.key); if (!F.length || (pick.length && !pick.includes(spot.key))) continue;
  const rows = Math.ceil(F.length / 2), H = HEAD + rows * ROW + 24, comp = []; let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5b78"/><stop offset="1" stop-color="#0e2f45"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/><text x="32" y="62" ${font} font-size="44" font-weight="800" fill="#fff">${esc(spot.name)}</text><text x="32" y="98" ${font} font-size="24" fill="#b9dcea">새 물고기 ${F.length}종 · 큰 그림 = 다 큰 모습, 작은 그림 = 어린 물고기 · 치어</text>`;
  for (const [i, f] of F.entries()) { const x = (i % 2) * CW, y = HEAD + Math.floor(i / 2) * ROW, c = GRADES.find((g) => g.name === f.grade || g.key === f.grade)?.color ?? '#9fd3ff';
    svg += `<rect x="${x + 12}" y="${y}" width="${CW - 24}" height="${ROW - 14}" rx="18" fill="#ffffff" fill-opacity=".09"/><text x="${x + 30}" y="${y + 38}" ${font} font-size="27" font-weight="700" fill="#fff">${esc(f.name)}</text><rect x="${x + CW - 178}" y="${y + 13}" width="60" height="32" rx="16" fill="${c}"/><text x="${x + CW - 148}" y="${y + 36}" ${font} font-size="20" font-weight="700" fill="#fff" text-anchor="middle">${f.grade}</text><text x="${x + CW - 28}" y="${y + 37}" ${font} font-size="21" fill="#cfe8f2" text-anchor="end">${f.cm}cm</text>`;
    const art = async (k, w, h, l, t) => { const b = await sharp(await sharp(`public/aqua/fish/${k}.webp`).trim({threshold: 1}).png().toBuffer()).resize(w, h, {fit: 'inside'}).png().toBuffer(), m = await sharp(b).metadata(); comp.push({input: b, left: Math.round(l + (w - m.width) / 2), top: Math.round(t + (h - m.height) / 2)}); };
    await art(f.key, 320, 160, x + 26, y + 54); await art(`juv_${f.key}`, 132, 76, x + 368, y + 56); await art(`fry_${f.key}`, 92, 62, x + 388, y + 142); }
  await sharp(Buffer.from(svg + '</svg>')).composite(comp).webp({quality: 86}).toFile(`design/aqua3d-review/spots170/review-${spot.key}.webp`); console.log(spot.key, F.length);
}
