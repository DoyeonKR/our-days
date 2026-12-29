// 가오리 기준 시트에서 윤곽과 색을 바로 잰다(2026-12-29) — 위 · 아래 칸은 원근이 거의 없어 그대로 자로 쓸 수 있다. rays-build.mjs 의 sheet 를 단 종만 부른다.
import sharp from 'sharp';
const cache = new Map();
/** o: {file, cx, nose, S(1 단위 = 몇 px), under:{cx, nose}, thr} → {edge(v, HW), top(x, z), under(x, z)}. x 는 코끝이 X1 */
export async function raySheet(o, X1) {
  const id = o.file; if (!cache.has(id)) { const {data, info} = await sharp(new URL(o.file, import.meta.url).pathname.replaceAll('%20', ' ')).removeAlpha().raw().toBuffer({resolveWithObject: true}); cache.set(id, {data, W: info.width, H: info.height}); }
  const {data, W, H} = cache.get(id), px = (x, y) => { const q = (Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))) * 3; return [data[q], data[q + 1], data[q + 2]]; };
  const bg = px(Math.round(o.cx), Math.max(2, Math.round(o.nose) - 40)), on = (x, y) => { const c = px(x, y); return Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]) > (o.thr ?? 34); };
  const bil = (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, p = px(x0, y0), q = px(x0 + 1, y0), r = px(x0, y0 + 1), s = px(x0 + 1, y0 + 1); return [0, 1, 2].map((k) => (p[k] * (1 - a) + q[k] * a) * (1 - b) + (r[k] * (1 - a) + s[k] * a) * b); };
  /** 폭 자리 z(단위)의 앞날 · 뒷날 x — 좌우 평균. 세 줄 이어지면 물고기 */
  const edge = (z) => { const r = [1, -1].map((s) => { const cx = Math.round(o.cx + s * z * o.S); let a = 0, b = 0; for (let y = Math.round(o.nose) - 12; y < o.nose + o.S * 1.5; y++) if (on(cx, y) && on(cx, y + 1) && on(cx, y + 2)) { a ||= y; b = y + 2; } return [a, b]; }); return [X1 - ((r[0][0] + r[1][0]) / 2 - o.nose) / o.S, X1 - ((r[0][1] + r[1][1]) / 2 - o.nose) / o.S]; };
  return {edge, top: (x, z) => bil(o.cx + z * o.S, o.nose + (X1 - x) * o.S), under: (x, z) => bil(o.under.cx + (o.under.side ?? 1) * Math.abs(z) * o.S * (o.under.k ?? 1), o.under.nose + (X1 - x) * o.S * (o.under.k ?? 1))};
}
